const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");
const { URL } = require("url");
const { TOPIC_LIST } = require("./topics");
const { RESOURCE_GROUPS } = require("./resources");

const dataDir = path.join(__dirname, "data");
const configPath = path.join(dataDir, "config.json");
const progressPath = path.join(dataDir, "progress.json");

// ---------------------------------------------------------------------------
// Small filesystem helpers (core Node "fs" module only — no dependencies)
// ---------------------------------------------------------------------------
function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function readJSON(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch (err) {
    console.error("Failed to read", filePath, err);
    return fallback;
  }
}

function writeJSON(filePath, data) {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

// ---------------------------------------------------------------------------
// Small HTTPS helpers (core Node "https" module only — no axios/fetch libs)
// ---------------------------------------------------------------------------
function httpsGetJSON(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "cp-tracker-electron-app" } }, (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error("Could not parse response from " + url));
          }
        });
      })
      .on("error", reject);
  });
}

function httpsPostJSON(urlString, payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const target = new URL(urlString);
    const options = {
      hostname: target.hostname,
      path: target.pathname + target.search,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data),
        "User-Agent": "cp-tracker-electron-app",
        Referer: "https://leetcode.com",
      },
    };
    const req = https.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error("Could not parse response from " + urlString));
        }
      });
    });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Window setup
// ---------------------------------------------------------------------------
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1000,
    minHeight: 660,
    backgroundColor: "#0d1117",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile("index.html");
}

app.whenReady().then(() => {
  ensureDataDir();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ---------------------------------------------------------------------------
// IPC — accounts (saved as plain JSON on disk)
// ---------------------------------------------------------------------------
ipcMain.handle("accounts:load", () => {
  return readJSON(configPath, { codeforces: "", leetcode: "" });
});

ipcMain.handle("accounts:save", (event, accounts) => {
  writeJSON(configPath, accounts);
  return { ok: true };
});

// ---------------------------------------------------------------------------
// IPC — CP guideline topic checklist
// ---------------------------------------------------------------------------
ipcMain.handle("topics:list", () => TOPIC_LIST);
ipcMain.handle("resources:list", () => RESOURCE_GROUPS);

// Links in the CP Guideline resources list open in the user's real browser,
// never inside the app window.
ipcMain.handle("shell:openExternal", (event, url) => {
  if (typeof url === "string" && /^https?:\/\//.test(url)) {
    shell.openExternal(url);
  }
});

ipcMain.handle("topics:loadProgress", () => readJSON(progressPath, {}));

ipcMain.handle("topics:saveProgress", (event, progress) => {
  writeJSON(progressPath, progress);
  return { ok: true };
});

// ---------------------------------------------------------------------------
// IPC — Codeforces (official public API: codeforces.com/api/*)
// ---------------------------------------------------------------------------
ipcMain.handle("cf:fetch", async (event, rawHandle) => {
  const handle = (rawHandle || "").trim();
  if (!handle) throw new Error("Codeforces handle is empty.");
  const encoded = encodeURIComponent(handle);

  const infoRes = await httpsGetJSON(`https://codeforces.com/api/user.info?handles=${encoded}`);
  if (infoRes.status !== "OK") throw new Error(infoRes.comment || "Codeforces user not found.");

  const statusRes = await httpsGetJSON(`https://codeforces.com/api/user.status?handle=${encoded}`);
  if (statusRes.status !== "OK") throw new Error(statusRes.comment || "Could not load Codeforces submissions.");

  const submissions = statusRes.result;
  const solvedKeys = new Set();
  const dailyCounts = {};
  const tagCounts = {};
  const ratingCounts = {};

  for (const sub of submissions) {
    if (sub.verdict !== "OK") continue;
    const problem = sub.problem;
    const key = `${problem.contestId ?? "na"}-${problem.index}-${problem.name}`;
    if (solvedKeys.has(key)) continue; // count each problem once
    solvedKeys.add(key);

    const dayKey = new Date(sub.creationTimeSeconds * 1000).toISOString().slice(0, 10);
    dailyCounts[dayKey] = (dailyCounts[dayKey] || 0) + 1;

    const tags = problem.tags && problem.tags.length ? problem.tags : ["unspecified"];
    for (const tag of tags) tagCounts[tag] = (tagCounts[tag] || 0) + 1;

    const bucket = problem.rating ? String(Math.floor(problem.rating / 100) * 100) : "unrated";
    ratingCounts[bucket] = (ratingCounts[bucket] || 0) + 1;
  }

  return {
    platform: "codeforces",
    handle: infoRes.result[0].handle,
    rating: infoRes.result[0].rating ?? null,
    maxRating: infoRes.result[0].maxRating ?? null,
    rank: infoRes.result[0].rank ?? "unrated",
    totalSolved: solvedKeys.size,
    dailyCounts,
    tagCounts,
    ratingCounts,
  };
});

// ---------------------------------------------------------------------------
// IPC — LeetCode (unofficial public GraphQL endpoint, best-effort)
// ---------------------------------------------------------------------------
ipcMain.handle("lc:fetch", async (event, rawUsername) => {
  const username = (rawUsername || "").trim();
  if (!username) throw new Error("LeetCode username is empty.");

  const statsQuery = {
    query: `
      query userProfile($username: String!) {
        matchedUser(username: $username) {
          username
          profile { ranking }
          submitStatsGlobal { acSubmissionNum { difficulty count } }
        }
      }
    `,
    variables: { username },
  };

  const statsRes = await httpsPostJSON("https://leetcode.com/graphql", statsQuery);
  if (!statsRes.data || !statsRes.data.matchedUser) {
    throw new Error("LeetCode user not found.");
  }
  const user = statsRes.data.matchedUser;
  const byDifficulty = {};
  for (const entry of user.submitStatsGlobal.acSubmissionNum) {
    byDifficulty[entry.difficulty] = entry.count;
  }

  // LeetCode's public API does not expose full submission history, only the
  // most recent accepted submissions — so daily/weekly trend is best-effort.
  const recentQuery = {
    query: `
      query recentAc($username: String!) {
        recentAcSubmissionList(username: $username, limit: 20) { timestamp }
      }
    `,
    variables: { username },
  };

  let dailyCounts = {};
  try {
    const recentRes = await httpsPostJSON("https://leetcode.com/graphql", recentQuery);
    const recent = (recentRes.data && recentRes.data.recentAcSubmissionList) || [];
    for (const sub of recent) {
      const dayKey = new Date(Number(sub.timestamp) * 1000).toISOString().slice(0, 10);
      dailyCounts[dayKey] = (dailyCounts[dayKey] || 0) + 1;
    }
  } catch (err) {
    dailyCounts = {};
  }

  return {
    platform: "leetcode",
    username: user.username,
    ranking: user.profile.ranking,
    totalSolved: byDifficulty.All || 0,
    easy: byDifficulty.Easy || 0,
    medium: byDifficulty.Medium || 0,
    hard: byDifficulty.Hard || 0,
    dailyCounts,
    limitedHistory: true,
  };
});
