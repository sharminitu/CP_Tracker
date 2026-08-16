// All plain, dependency-free browser JS. Talks to Node/Electron only through
// the small `window.api` bridge exposed in preload.js.

// ---------------------------------------------------------------------------
// Navigation between the three sections
// ---------------------------------------------------------------------------
const navButtons = document.querySelectorAll(".nav-btn");
const panels = document.querySelectorAll(".panel");

function switchSection(sectionId) {
  navButtons.forEach((b) => b.classList.toggle("active", b.dataset.section === sectionId));
  panels.forEach((p) => p.classList.toggle("active", p.id === sectionId));
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchSection(btn.dataset.section));
});

// ---------------------------------------------------------------------------
// Codeforces rating -> color, matching the site's own rank colors.
// Reused across the dashboard and the CP guideline for one visual language.
// ---------------------------------------------------------------------------
function ratingColor(rating) {
  if (rating === null || rating === undefined) return "var(--rank-gray)";
  if (rating < 1200) return "var(--rank-gray)";
  if (rating < 1400) return "var(--rank-green)";
  if (rating < 1600) return "var(--rank-cyan)";
  if (rating < 1900) return "var(--rank-blue)";
  if (rating < 2100) return "var(--rank-purple)";
  if (rating < 2400) return "var(--rank-orange)";
  return "var(--rank-red)";
}

function cssVarToHex(varExpr) {
  // Resolve a `var(--x)` string to its computed color for canvas use.
  const name = varExpr.replace("var(", "").replace(")", "").trim();
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ---------------------------------------------------------------------------
// Sync indicator (sidebar)
// ---------------------------------------------------------------------------
const syncIndicator = document.getElementById("sync-indicator");
function setSyncState(state, label) {
  syncIndicator.classList.remove("busy", "ok", "err");
  if (state) syncIndicator.classList.add(state);
  syncIndicator.innerHTML = `<span class="sync-dot"></span> ${label}`;
}

// ---------------------------------------------------------------------------
// SECTION 1 — Accounts
// ---------------------------------------------------------------------------
const cfInput = document.getElementById("cf-input");
const lcInput = document.getElementById("lc-input");
const cfStatus = document.getElementById("cf-status");
const lcStatus = document.getElementById("lc-status");
const trackBtn = document.getElementById("track-btn");
const accountsMsg = document.getElementById("accounts-msg");

let latestCfData = null;
let latestLcData = null;

async function init() {
  const saved = await window.api.loadAccounts();
  cfInput.value = saved.codeforces || "";
  lcInput.value = saved.leetcode || "";
  await renderGuideline();
  if (saved.codeforces || saved.leetcode) {
    await trackAll(true);
  }
}

trackBtn.addEventListener("click", () => trackAll(false));

async function trackAll(silent) {
  const codeforces = cfInput.value.trim();
  const leetcode = lcInput.value.trim();

  if (!codeforces && !leetcode) {
    accountsMsg.textContent = "Enter at least one handle before saving.";
    accountsMsg.className = "msg err";
    return;
  }

  trackBtn.disabled = true;
  setSyncState("busy", "syncing…");
  if (!silent) {
    accountsMsg.textContent = "";
    cfStatus.textContent = "";
    lcStatus.textContent = "";
  }

  await window.api.saveAccounts({ codeforces, leetcode });

  const jobs = [];

  if (codeforces) {
    cfStatus.textContent = "Fetching…";
    cfStatus.className = "status-line pending";
    jobs.push(
      window.api
        .fetchCodeforces(codeforces)
        .then((data) => {
          latestCfData = data;
          cfStatus.textContent = `✓ ${data.totalSolved} solved · rating ${data.rating ?? "unrated"}`;
          cfStatus.className = "status-line ok";
        })
        .catch((err) => {
          latestCfData = null;
          cfStatus.textContent = "✗ " + err.message;
          cfStatus.className = "status-line err";
        })
    );
  } else {
    latestCfData = null;
  }

  if (leetcode) {
    lcStatus.textContent = "Fetching…";
    lcStatus.className = "status-line pending";
    jobs.push(
      window.api
        .fetchLeetcode(leetcode)
        .then((data) => {
          latestLcData = data;
          lcStatus.textContent = `✓ ${data.totalSolved} solved (E ${data.easy} / M ${data.medium} / H ${data.hard})`;
          lcStatus.className = "status-line ok";
        })
        .catch((err) => {
          latestLcData = null;
          lcStatus.textContent = "✗ " + err.message;
          lcStatus.className = "status-line err";
        })
    );
  } else {
    latestLcData = null;
  }

  await Promise.all(jobs);
  trackBtn.disabled = false;

  if (latestCfData || latestLcData) {
    setSyncState("ok", "synced");
    renderDashboard();
    if (!silent) {
      accountsMsg.textContent = "Saved. Redirecting to your Dashboard →";
      accountsMsg.className = "msg ok";
      switchSection("dashboard");
    }
  } else {
    setSyncState("err", "sync failed");
    if (!silent) {
      accountsMsg.textContent = "Could not fetch data for the handle(s) provided.";
      accountsMsg.className = "msg err";
    }
  }
}

// ---------------------------------------------------------------------------
// SECTION 2 — Dashboard
// ---------------------------------------------------------------------------
const dashboardEmpty = document.getElementById("dashboard-empty");
const dashboardContent = document.getElementById("dashboard-content");
const platformCards = document.getElementById("platform-cards");

function isoDay(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return d.toISOString().slice(0, 10);
}

function mergeDailyCounts(...sources) {
  const merged = {};
  for (const src of sources) {
    if (!src) continue;
    for (const [day, count] of Object.entries(src)) {
      merged[day] = (merged[day] || 0) + count;
    }
  }
  return merged;
}

function renderDashboard() {
  if (!latestCfData && !latestLcData) {
    dashboardEmpty.style.display = "block";
    dashboardContent.style.display = "none";
    return;
  }
  dashboardEmpty.style.display = "none";
  dashboardContent.style.display = "block";

  const dailyCounts = mergeDailyCounts(
    latestCfData ? latestCfData.dailyCounts : null,
    latestLcData ? latestLcData.dailyCounts : null
  );

  const today = isoDay(0);
  const todayCount = dailyCounts[today] || 0;
  let weekCount = 0;
  for (let i = 0; i < 7; i++) weekCount += dailyCounts[isoDay(i)] || 0;

  const totalSolved = (latestCfData ? latestCfData.totalSolved : 0) + (latestLcData ? latestLcData.totalSolved : 0);

  document.getElementById("stat-today").textContent = todayCount;
  document.getElementById("stat-week").textContent = weekCount;
  document.getElementById("stat-total").textContent = totalSolved;

  const ratingEl = document.getElementById("stat-rating");
  if (latestCfData && latestCfData.rating !== null) {
    ratingEl.textContent = latestCfData.rating;
    ratingEl.style.color = cssVarToHex(ratingColor(latestCfData.rating));
  } else {
    ratingEl.textContent = "—";
    ratingEl.style.color = "";
  }

  drawProgressChart(dailyCounts);
  drawTopicPie();
  drawRatingBar();
  renderPlatformCards();
}

function renderPlatformCards() {
  platformCards.innerHTML = "";

  if (latestCfData) {
    const rColor = cssVarToHex(ratingColor(latestCfData.rating));
    platformCards.insertAdjacentHTML(
      "beforeend",
      `<div class="card platform-summary">
        <div class="card-head"><span class="dot cf-dot"></span><h3>Codeforces · ${latestCfData.handle}</h3></div>
        <div class="summary-row">Rank <b style="color:${rColor}">${latestCfData.rank}</b></div>
        <div class="summary-row">Rating <b style="color:${rColor}">${latestCfData.rating ?? "unrated"}</b></div>
        <div class="summary-row">Max rating <b>${latestCfData.maxRating ?? "—"}</b></div>
        <div class="summary-row">Total solved <b>${latestCfData.totalSolved}</b></div>
      </div>`
    );
  }

  if (latestLcData) {
    platformCards.insertAdjacentHTML(
      "beforeend",
      `<div class="card platform-summary">
        <div class="card-head"><span class="dot lc-dot"></span><h3>LeetCode · ${latestLcData.username}</h3></div>
        <div class="summary-row">Ranking <b>#${latestLcData.ranking ?? "—"}</b></div>
        <div class="summary-row">Easy <b>${latestLcData.easy}</b></div>
        <div class="summary-row">Medium <b>${latestLcData.medium}</b></div>
        <div class="summary-row">Hard <b>${latestLcData.hard}</b></div>
      </div>`
    );
  }
}

// ---------------------------------------------------------------------------
// Canvas chart: 30-day progress line
// ---------------------------------------------------------------------------
function drawProgressChart(dailyCounts) {
  const canvas = document.getElementById("progress-chart");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const days = [];
  for (let i = 29; i >= 0; i--) days.push(isoDay(i));
  const values = days.map((d) => dailyCounts[d] || 0);
  const max = Math.max(1, ...values);

  const padL = 34;
  const padB = 24;
  const padT = 12;
  const padR = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const accent = cssVarToHex("var(--accent)");
  const border = cssVarToHex("var(--border)");
  const textDim = cssVarToHex("var(--text-faint)");

  // gridlines + y labels
  ctx.strokeStyle = border;
  ctx.fillStyle = textDim;
  ctx.font = "10px monospace";
  ctx.lineWidth = 1;
  const gridSteps = 4;
  for (let i = 0; i <= gridSteps; i++) {
    const y = padT + (plotH * i) / gridSteps;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(W - padR, y);
    ctx.stroke();
    const label = Math.round(max - (max * i) / gridSteps);
    ctx.fillText(String(label), 4, y + 3);
  }

  const stepX = plotW / (values.length - 1 || 1);
  const points = values.map((v, i) => ({
    x: padL + i * stepX,
    y: padT + plotH - (v / max) * plotH,
  }));

  // filled area under the line
  ctx.beginPath();
  ctx.moveTo(points[0].x, padT + plotH);
  points.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(points[points.length - 1].x, padT + plotH);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  gradient.addColorStop(0, accent + "55");
  gradient.addColorStop(1, accent + "05");
  ctx.fillStyle = gradient;
  ctx.fill();

  // line
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // dots on the last point + every 5th
  ctx.fillStyle = accent;
  points.forEach((p, i) => {
    if (i % 5 === 0 || i === points.length - 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // x labels: every 5 days
  ctx.fillStyle = textDim;
  days.forEach((d, i) => {
    if (i % 5 === 0 || i === days.length - 1) {
      const label = d.slice(5); // MM-DD
      ctx.fillText(label, points[i].x - 12, H - 6);
    }
  });
}

// ---------------------------------------------------------------------------
// Canvas chart: topic pie (Codeforces tags, or LeetCode difficulty fallback)
// ---------------------------------------------------------------------------
const PIE_PALETTE = [
  "#39d98a", "#5b8cff", "#ffc01e", "#ff6b6b", "#a35bff",
  "#2fb3c2", "#ff8c1a", "#8bd3ff", "#ff9ecb", "#c9e264",
];

function drawTopicPie() {
  const canvas = document.getElementById("topic-pie");
  const ctx = canvas.getContext("2d");
  const legend = document.getElementById("topic-legend");
  const title = document.getElementById("pie-title");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  legend.innerHTML = "";

  let entries = [];
  if (latestCfData && Object.keys(latestCfData.tagCounts).length) {
    title.textContent = "Topics solved (Codeforces tags)";
    entries = Object.entries(latestCfData.tagCounts).sort((a, b) => b[1] - a[1]);
  } else if (latestLcData) {
    title.textContent = "Difficulty solved (LeetCode)";
    entries = [
      ["Easy", latestLcData.easy],
      ["Medium", latestLcData.medium],
      ["Hard", latestLcData.hard],
    ].filter(([, v]) => v > 0);
  }

  if (!entries.length) {
    ctx.fillStyle = cssVarToHex("var(--text-faint)");
    ctx.font = "12px sans-serif";
    ctx.fillText("No topic data yet", 20, canvas.height / 2);
    return;
  }

  // Keep the top 7 slices, group the rest into "Other"
  const top = entries.slice(0, 7);
  const rest = entries.slice(7);
  if (rest.length) {
    const otherTotal = rest.reduce((sum, [, v]) => sum + v, 0);
    top.push(["Other", otherTotal]);
  }

  const total = top.reduce((sum, [, v]) => sum + v, 0);
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const radius = Math.min(canvas.width, canvas.height) / 2 - 20;

  let startAngle = -Math.PI / 2;
  top.forEach(([label, value], i) => {
    const angle = (value / total) * Math.PI * 2;
    const color = PIE_PALETTE[i % PIE_PALETTE.length];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, startAngle + angle);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    startAngle += angle;

    legend.insertAdjacentHTML(
      "beforeend",
      `<span class="legend-item"><span class="legend-swatch" style="background:${color}"></span>${label} (${value})</span>`
    );
  });

  // donut hole for a cleaner look
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = cssVarToHex("var(--surface)");
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Canvas chart: rating-wise solve count bar chart
// ---------------------------------------------------------------------------
function drawRatingBar() {
  const canvas = document.getElementById("rating-bar");
  const ctx = canvas.getContext("2d");
  const title = document.getElementById("rating-title");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let buckets = [];
  if (latestCfData && Object.keys(latestCfData.ratingCounts).length) {
    title.textContent = "Rating-wise solve count (Codeforces)";
    buckets = Object.entries(latestCfData.ratingCounts)
      .sort((a, b) => {
        if (a[0] === "unrated") return -1;
        if (b[0] === "unrated") return 1;
        return Number(a[0]) - Number(b[0]);
      })
      .map(([bucket, count]) => ({
        label: bucket === "unrated" ? "unrated" : bucket,
        count,
        color: bucket === "unrated" ? cssVarToHex("var(--rank-gray)") : cssVarToHex(ratingColor(Number(bucket))),
      }));
  } else if (latestLcData) {
    title.textContent = "Difficulty-wise solve count (LeetCode)";
    buckets = [
      { label: "Easy", count: latestLcData.easy, color: cssVarToHex("var(--rank-green)") },
      { label: "Medium", count: latestLcData.medium, color: cssVarToHex("var(--rank-orange)") },
      { label: "Hard", count: latestLcData.hard, color: cssVarToHex("var(--rank-red)") },
    ];
  }

  if (!buckets.length) {
    ctx.fillStyle = cssVarToHex("var(--text-faint)");
    ctx.font = "12px sans-serif";
    ctx.fillText("No rating data yet", 20, canvas.height / 2);
    return;
  }

  const W = canvas.width;
  const H = canvas.height;
  const padL = 30;
  const padB = 34;
  const padT = 14;
  const padR = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const max = Math.max(1, ...buckets.map((b) => b.count));

  const barGap = 10;
  const barW = (plotW - barGap * (buckets.length - 1)) / buckets.length;

  ctx.strokeStyle = cssVarToHex("var(--border)");
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH);
  ctx.lineTo(W - padR, padT + plotH);
  ctx.stroke();

  ctx.font = "10px monospace";
  buckets.forEach((b, i) => {
    const barH = (b.count / max) * plotH;
    const x = padL + i * (barW + barGap);
    const y = padT + plotH - barH;

    ctx.fillStyle = b.color;
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = cssVarToHex("var(--text)");
    ctx.textAlign = "center";
    ctx.fillText(String(b.count), x + barW / 2, y - 4);

    ctx.fillStyle = cssVarToHex("var(--text-faint)");
    ctx.save();
    ctx.translate(x + barW / 2, padT + plotH + 14);
    ctx.rotate(buckets.length > 10 ? -Math.PI / 5 : 0);
    ctx.textAlign = buckets.length > 10 ? "right" : "center";
    ctx.fillText(b.label, 0, 0);
    ctx.restore();
  });
  ctx.textAlign = "left";
}

// ---------------------------------------------------------------------------
// SECTION 3 — CP Guideline checklist
// ---------------------------------------------------------------------------
const topicListEl = document.getElementById("topic-list");
const guidelineProgressEl = document.getElementById("guideline-progress");

const LEVEL_COLORS = {
  Beginner: "var(--rank-gray)",
  Intermediate: "var(--rank-cyan)",
  Advanced: "var(--rank-blue)",
  Expert: "var(--rank-red)",
};

async function renderGuideline() {
  const [levels, progress] = await Promise.all([window.api.getTopicList(), window.api.loadTopicProgress()]);
  renderResources();

  topicListEl.innerHTML = "";
  guidelineProgressEl.innerHTML = `<div class="guideline-progress-fill" id="guideline-fill"></div>`;

  let totalTopics = 0;
  let checkedTopics = 0;

  levels.forEach((level) => {
    const color = LEVEL_COLORS[level.level] || "var(--accent)";
    const wrapper = document.createElement("div");
    wrapper.className = "topic-level";
    wrapper.innerHTML = `
      <div class="topic-level-head">
        <span class="level-badge" style="background:${cssVarToHex(color)}">${level.level}</span>
      </div>
      <p class="level-blurb">${level.blurb}</p>
      <div class="topic-grid"></div>
    `;
    const grid = wrapper.querySelector(".topic-grid");

    level.topics.forEach((topic) => {
      totalTopics++;
      const id = `${level.level}::${topic}`;
      const isChecked = !!progress[id];
      if (isChecked) checkedTopics++;

      const label = document.createElement("label");
      label.className = "topic-item" + (isChecked ? " checked" : "");
      label.innerHTML = `<input type="checkbox" ${isChecked ? "checked" : ""} /><span>${topic}</span>`;

      const checkbox = label.querySelector("input");
      checkbox.addEventListener("change", async () => {
        progress[id] = checkbox.checked;
        label.classList.toggle("checked", checkbox.checked);
        await window.api.saveTopicProgress(progress);
        updateGuidelineProgress(levels, progress);
      });

      grid.appendChild(label);
    });

    topicListEl.appendChild(wrapper);
  });

  updateGuidelineProgress(levels, progress, totalTopics, checkedTopics);
}

function updateGuidelineProgress(levels, progress, totalTopics, checkedTopics) {
  if (totalTopics === undefined) {
    totalTopics = 0;
    checkedTopics = 0;
    levels.forEach((level) => {
      level.topics.forEach((topic) => {
        totalTopics++;
        if (progress[`${level.level}::${topic}`]) checkedTopics++;
      });
    });
  }
  const pct = totalTopics ? Math.round((checkedTopics / totalTopics) * 100) : 0;
  const fill = document.getElementById("guideline-fill");
  if (fill) fill.style.width = pct + "%";
}

async function renderResources() {
  const resourceListEl = document.getElementById("resource-list");
  if (!resourceListEl || resourceListEl.childElementCount) return; // render once

  const groups = await window.api.getResourceGroups();
  groups.forEach((group) => {
    const wrapper = document.createElement("div");
    wrapper.className = "resource-group";
    wrapper.innerHTML = `<h3>${group.group}</h3><div class="resource-grid"></div>`;
    const grid = wrapper.querySelector(".resource-grid");

    group.items.forEach((item) => {
      const btn = document.createElement("button");
      btn.className = "resource-item";
      btn.innerHTML = `
        <div class="resource-item-head">
          <span class="resource-name">${item.name}</span>
          <span class="resource-arrow">↗</span>
        </div>
        <div class="resource-note">${item.note}</div>
      `;
      btn.addEventListener("click", () => window.api.openExternal(item.url));
      grid.appendChild(btn);
    });

    resourceListEl.appendChild(wrapper);
  });
}

// ---------------------------------------------------------------------------
init();
