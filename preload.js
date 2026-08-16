const { contextBridge, ipcRenderer } = require("electron");

// Everything the UI (renderer.js) is allowed to touch. contextIsolation is
// on and nodeIntegration is off, so this is the *only* bridge to Node/Electron.
contextBridge.exposeInMainWorld("api", {
  loadAccounts: () => ipcRenderer.invoke("accounts:load"),
  saveAccounts: (accounts) => ipcRenderer.invoke("accounts:save", accounts),

  fetchCodeforces: (handle) => ipcRenderer.invoke("cf:fetch", handle),
  fetchLeetcode: (username) => ipcRenderer.invoke("lc:fetch", username),

  getTopicList: () => ipcRenderer.invoke("topics:list"),
  loadTopicProgress: () => ipcRenderer.invoke("topics:loadProgress"),
  saveTopicProgress: (progress) => ipcRenderer.invoke("topics:saveProgress", progress),

  getResourceGroups: () => ipcRenderer.invoke("resources:list"),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
});
