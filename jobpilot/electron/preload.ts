import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key: string, value: unknown) => ipcRenderer.invoke('settings:set', key, value),
  testLLM: () => ipcRenderer.invoke('llm:test'),

  // Resume
  parseResumePDF: (filePath: string) => ipcRenderer.invoke('resume:parsePDF', filePath),
  saveResumeText: (text: string) => ipcRenderer.invoke('resume:saveText', text),
  getResumeText: () => ipcRenderer.invoke('resume:getText'),

  // Jobs DB
  scrapeJobs: () => ipcRenderer.invoke('scraper:run'),
  getAllJobs: (filters: unknown) => ipcRenderer.invoke('db:getJobs', filters),
  updateJobStatus: (id: number, status: string) => ipcRenderer.invoke('db:updateStatus', id, status),

  // Stats
  getStats: () => ipcRenderer.invoke('db:getStats'),
  getRecentApplications: () => ipcRenderer.invoke('db:getRecentApplications'),

  // Applier
  startApplying: (jobIds: number[]) => ipcRenderer.invoke('applier:start', jobIds),
  stopApplying: () => ipcRenderer.invoke('applier:stop'),
  submit2FA: (code: string) => ipcRenderer.invoke('applier:2fa', code),

  // Events: main → renderer (returns cleanup function)
  onLog: (cb: (msg: unknown) => void) => {
    const handler = (_: Electron.IpcRendererEvent, msg: unknown) => cb(msg)
    ipcRenderer.on('log', handler)
    return () => ipcRenderer.removeListener('log', handler)
  },

  on2FARequired: (cb: (platform: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, platform: string) => cb(platform)
    ipcRenderer.on('2fa:required', handler)
    return () => ipcRenderer.removeListener('2fa:required', handler)
  },

  onJobComplete: (cb: (result: unknown) => void) => {
    const handler = (_: Electron.IpcRendererEvent, result: unknown) => cb(result)
    ipcRenderer.on('job:complete', handler)
    return () => ipcRenderer.removeListener('job:complete', handler)
  },

  onJobStart: (cb: (evt: unknown) => void) => {
    const handler = (_: Electron.IpcRendererEvent, evt: unknown) => cb(evt)
    ipcRenderer.on('job:start', handler)
    return () => ipcRenderer.removeListener('job:start', handler)
  },
})
