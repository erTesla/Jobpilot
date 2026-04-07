import Database from 'better-sqlite3'
import { app, ipcMain } from 'electron'
import path from 'path'
import log from 'electron-log'

let db: Database.Database

export async function initDatabase(): Promise<void> {
  const dbPath = path.join(app.getPath('userData'), 'jobpilot.db')
  log.info('Opening database at:', dbPath)

  db = new Database(dbPath)

  // Enable WAL mode for better performance
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT,
      platform TEXT,
      url TEXT UNIQUE,
      description TEXT,
      date_posted TEXT,
      date_scraped TEXT DEFAULT CURRENT_TIMESTAMP,
      match_score REAL,
      matched_skills TEXT,
      missing_skills TEXT,
      status TEXT DEFAULT 'scraped'
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER REFERENCES jobs(id),
      cover_letter TEXT,
      resume_snapshot TEXT,
      applied_at TEXT,
      success INTEGER DEFAULT 0,
      notes TEXT,
      screenshot_path TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_jobs_platform ON jobs(platform);
    CREATE INDEX IF NOT EXISTS idx_jobs_match_score ON jobs(match_score);
    CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
  `)
}

export function getDatabase(): Database.Database {
  return db
}

export function registerDBHandlers(): void {
  ipcMain.handle('db:getJobs', (_event, filters: {
    keyword?: string
    status?: string
    platform?: string
    minScore?: number
    maxScore?: number
  } = {}) => {
    let query = 'SELECT * FROM jobs WHERE 1=1'
    const params: unknown[] = []

    if (filters.keyword) {
      query += ' AND (title LIKE ? OR company LIKE ? OR description LIKE ?)'
      const kw = `%${filters.keyword}%`
      params.push(kw, kw, kw)
    }
    if (filters.status) {
      query += ' AND status = ?'
      params.push(filters.status)
    }
    if (filters.platform) {
      query += ' AND platform = ?'
      params.push(filters.platform)
    }
    if (filters.minScore !== undefined) {
      query += ' AND match_score >= ?'
      params.push(filters.minScore / 100)
    }
    if (filters.maxScore !== undefined) {
      query += ' AND match_score <= ?'
      params.push(filters.maxScore / 100)
    }

    query += ' ORDER BY date_scraped DESC'

    return db.prepare(query).all(...params)
  })

  ipcMain.handle('db:updateStatus', (_event, id: number, status: string) => {
    db.prepare('UPDATE jobs SET status = ? WHERE id = ?').run(status, id)
    return true
  })

  ipcMain.handle('db:getStats', () => {
    const total = (db.prepare('SELECT COUNT(*) as count FROM jobs').get() as { count: number }).count
    const matched = (db.prepare("SELECT COUNT(*) as count FROM jobs WHERE status NOT IN ('scraped')").get() as { count: number }).count
    const applied = (db.prepare("SELECT COUNT(*) as count FROM jobs WHERE status = 'applied'").get() as { count: number }).count
    const interviews = (db.prepare("SELECT COUNT(*) as count FROM jobs WHERE status = 'interview'").get() as { count: number }).count
    return { total, matched, applied, interviews }
  })

  ipcMain.handle('db:getRecentApplications', () => {
    return db.prepare(`
      SELECT j.title, j.company, j.match_score, j.status, a.applied_at
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      ORDER BY a.applied_at DESC
      LIMIT 10
    `).all()
  })
}
