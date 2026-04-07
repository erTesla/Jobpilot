import fs from 'fs'
import os from 'os'
import path from 'path'

export async function parsePDF(buffer: Buffer): Promise<{ success: boolean; text?: string; error?: string }> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>
    const data = await pdfParse(buffer)
    return { success: true, text: data.text }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return { success: false, error: message }
  }
}

export function getTempDir(): string {
  const dir = path.join(os.tmpdir(), 'jobpilot-uploads')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return dir
}
