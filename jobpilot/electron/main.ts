import { app, BrowserWindow } from 'electron'
import path from 'path'
import { initDatabase, registerDBHandlers } from './ipc/db'
import { registerSettingsHandlers } from './ipc/settings'
import { registerLLMHandlers } from './ipc/llm'
import { registerScraperHandlers } from './ipc/scraper'
import { registerApplierHandlers } from './ipc/applier'
import { registerResumeHandlers } from './ipc/resume'
import log from 'electron-log'

// NOTE: This is CommonJS compiled output, use __dirname directly
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

let mainWindow: BrowserWindow | null = null

function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    title: 'JobPilot',
    show: false,
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    if (isDev) {
      mainWindow?.webContents.openDevTools()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  log.initialize()
  log.info('JobPilot starting...')

  try {
    await initDatabase()
    log.info('Database initialized')
  } catch (err) {
    log.error('Database initialization failed:', err)
  }

  registerSettingsHandlers()
  registerDBHandlers()
  registerLLMHandlers(getMainWindow)
  registerScraperHandlers(getMainWindow)
  registerApplierHandlers(getMainWindow)
  registerResumeHandlers()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

process.on('uncaughtException', (err) => {
  log.error('Uncaught exception:', err)
})

export { getMainWindow }
