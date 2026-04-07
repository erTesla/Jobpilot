import { ipcMain } from 'electron'
import { getStore } from './settings'
import fs from 'fs'
import log from 'electron-log'

export function registerResumeHandlers(): void {
  ipcMain.handle('resume:parsePDF', async (_event, filePath: string) => {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, error: 'File not found' }
      }

      const buffer = fs.readFileSync(filePath)
      // Dynamic import to avoid issues with pdf-parse in CommonJS context
      const pdfParse = require('pdf-parse')
      const data = await pdfParse(buffer)

      return { success: true, text: data.text as string }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      log.error('PDF parse error:', message)
      return { success: false, error: message }
    }
  })

  ipcMain.handle('resume:saveText', (_event, text: string) => {
    const store = getStore()
    store.set('resume.text', text)
    return true
  })

  ipcMain.handle('resume:getText', () => {
    const store = getStore()
    return (store.get('resume.text') as string) || ''
  })
}
