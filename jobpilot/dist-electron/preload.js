"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("api", {
  // Settings
  getSettings: () => electron.ipcRenderer.invoke("settings:get"),
  setSetting: (key, value) => electron.ipcRenderer.invoke("settings:set", key, value),
  testLLM: () => electron.ipcRenderer.invoke("llm:test"),
  // Resume
  parseResumePDF: (filePath) => electron.ipcRenderer.invoke("resume:parsePDF", filePath),
  saveResumeText: (text) => electron.ipcRenderer.invoke("resume:saveText", text),
  getResumeText: () => electron.ipcRenderer.invoke("resume:getText"),
  // Jobs DB
  scrapeJobs: () => electron.ipcRenderer.invoke("scraper:run"),
  getAllJobs: (filters) => electron.ipcRenderer.invoke("db:getJobs", filters),
  updateJobStatus: (id, status) => electron.ipcRenderer.invoke("db:updateStatus", id, status),
  // Stats
  getStats: () => electron.ipcRenderer.invoke("db:getStats"),
  getRecentApplications: () => electron.ipcRenderer.invoke("db:getRecentApplications"),
  // Applier
  startApplying: (jobIds) => electron.ipcRenderer.invoke("applier:start", jobIds),
  stopApplying: () => electron.ipcRenderer.invoke("applier:stop"),
  submit2FA: (code) => electron.ipcRenderer.invoke("applier:2fa", code),
  // Events: main → renderer (returns cleanup function)
  onLog: (cb) => {
    const handler = (_, msg) => cb(msg);
    electron.ipcRenderer.on("log", handler);
    return () => electron.ipcRenderer.removeListener("log", handler);
  },
  on2FARequired: (cb) => {
    const handler = (_, platform) => cb(platform);
    electron.ipcRenderer.on("2fa:required", handler);
    return () => electron.ipcRenderer.removeListener("2fa:required", handler);
  },
  onJobComplete: (cb) => {
    const handler = (_, result) => cb(result);
    electron.ipcRenderer.on("job:complete", handler);
    return () => electron.ipcRenderer.removeListener("job:complete", handler);
  },
  onJobStart: (cb) => {
    const handler = (_, evt) => cb(evt);
    electron.ipcRenderer.on("job:start", handler);
    return () => electron.ipcRenderer.removeListener("job:start", handler);
  }
});
