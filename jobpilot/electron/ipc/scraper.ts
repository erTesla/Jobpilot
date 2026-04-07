import { ipcMain, BrowserWindow } from 'electron'
import { chromium } from 'playwright'
import { getStore } from './settings'
import { getDatabase } from './db'
import { scoreJobMatch } from './llm'
import log from 'electron-log'

interface ScrapedJob {
  title: string
  company: string
  location: string
  url: string
  description: string
  platform: string
  date_posted: string
  match_score: number | null
  matched_skills: string
  missing_skills: string
  status: string
}

function sendLog(win: BrowserWindow | null, level: string, message: string): void {
  if (win) {
    win.webContents.send('log', { level, message, timestamp: new Date().toISOString() })
  }
  if (level === 'error') log.error(message)
  else if (level === 'warn') log.warn(message)
  else log.info(message)
}

async function scrapeLinkedIn(
  titles: string[],
  location: string,
  maxResults: number,
  win: BrowserWindow | null
): Promise<ScrapedJob[]> {
  const jobs: ScrapedJob[] = []

  try {
    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    })
    const page = await context.newPage()

    for (const title of titles) {
      sendLog(win, 'info', `LinkedIn: searching "${title}" in "${location || 'any location'}"`)

      const searchUrl = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(title)}&location=${encodeURIComponent(location)}&sortBy=DD`

      try {
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await page.waitForTimeout(3000)

        // Scroll to load more results
        for (let i = 0; i < 3; i++) {
          await page.evaluate(() => window.scrollBy(0, 600))
          await page.waitForTimeout(1000)
        }

        const jobCards = await page.$$('.base-card, .job-search-card')
        sendLog(win, 'info', `LinkedIn: found ${jobCards.length} job cards`)

        for (const card of jobCards.slice(0, maxResults)) {
          try {
            const titleEl = await card.$('.base-search-card__title')
            const companyEl = await card.$('.base-search-card__subtitle')
            const locationEl = await card.$('.job-search-card__location')
            const linkEl = await card.$('a.base-card__full-link, a[href*="/jobs/view/"]')

            const jobTitle = (await titleEl?.innerText())?.trim()
            const company = (await companyEl?.innerText())?.trim()
            const jobLocation = (await locationEl?.innerText())?.trim()
            const href = await linkEl?.getAttribute('href')

            if (jobTitle && company && href) {
              const cleanUrl = href.split('?')[0]
              jobs.push({
                title: jobTitle,
                company,
                location: jobLocation || location,
                url: cleanUrl,
                description: `${jobTitle} at ${company}. Location: ${jobLocation || location}`,
                platform: 'linkedin',
                date_posted: '',
                match_score: null,
                matched_skills: '[]',
                missing_skills: '[]',
                status: 'scraped',
              })
            }
          } catch {
            // skip card
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        sendLog(win, 'warn', `LinkedIn search failed for "${title}": ${message}`)
      }
    }

    await browser.close()
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    sendLog(win, 'error', `LinkedIn scraper error: ${message}`)
  }

  return jobs
}

async function scrapeIndeed(
  titles: string[],
  location: string,
  maxResults: number,
  win: BrowserWindow | null
): Promise<ScrapedJob[]> {
  const jobs: ScrapedJob[] = []

  try {
    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    })
    const page = await context.newPage()

    for (const title of titles) {
      sendLog(win, 'info', `Indeed: searching "${title}"`)

      const searchUrl = `https://www.indeed.com/jobs?q=${encodeURIComponent(title)}&l=${encodeURIComponent(location)}&sort=date`

      try {
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await page.waitForTimeout(2000)

        const jobCards = await page.$$('[data-testid="slider_item"], .job_seen_beacon, .resultWithShelf')
        sendLog(win, 'info', `Indeed: found ${jobCards.length} job cards`)

        for (const card of jobCards.slice(0, maxResults)) {
          try {
            const titleEl = await card.$('[data-testid="jobTitle"] a, h2 a.jcs-JobTitle')
            const companyEl = await card.$('[data-testid="company-name"], .companyName')
            const locationEl = await card.$('[data-testid="text-location"], .companyLocation')
            const dateEl = await card.$('[data-testid="myJobsStateDate"], .date')

            const jobTitle = (await titleEl?.innerText())?.trim()
            const company = (await companyEl?.innerText())?.trim()
            const jobLocation = (await locationEl?.innerText())?.trim()
            const datePosted = (await dateEl?.innerText())?.trim() || ''
            const href = await titleEl?.getAttribute('href')

            if (jobTitle && company && href) {
              const url = href.startsWith('http') ? href : `https://www.indeed.com${href}`
              jobs.push({
                title: jobTitle,
                company,
                location: jobLocation || location,
                url,
                description: `${jobTitle} at ${company}. Location: ${jobLocation || location}`,
                platform: 'indeed',
                date_posted: datePosted,
                match_score: null,
                matched_skills: '[]',
                missing_skills: '[]',
                status: 'scraped',
              })
            }
          } catch {
            // skip card
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        sendLog(win, 'warn', `Indeed search failed for "${title}": ${message}`)
      }
    }

    await browser.close()
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    sendLog(win, 'error', `Indeed scraper error: ${message}`)
  }

  return jobs
}

export function registerScraperHandlers(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('scraper:run', async () => {
    const win = getWindow()
    const store = getStore()
    const db = getDatabase()

    const titlesStr = store.get('search.titles') as string
    const titles = titlesStr.split(',').map(t => t.trim()).filter(Boolean)
    const location = store.get('search.location') as string
    const platforms = store.get('search.platforms') as Record<string, boolean>
    const maxResults = store.get('search.resultsPerPlatform') as number
    const minMatchScore = (store.get('search.minMatchScore') as number) / 100
    const resumeText = store.get('resume.text') as string

    sendLog(win, 'info', `Starting scrape for: ${titles.join(', ')}`)

    let allJobs: ScrapedJob[] = []

    if (platforms.linkedin) {
      sendLog(win, 'info', 'Scraping LinkedIn...')
      const jobs = await scrapeLinkedIn(titles, location, maxResults, win)
      allJobs = [...allJobs, ...jobs]
    }

    if (platforms.indeed) {
      sendLog(win, 'info', 'Scraping Indeed...')
      const jobs = await scrapeIndeed(titles, location, maxResults, win)
      allJobs = [...allJobs, ...jobs]
    }

    sendLog(win, 'info', `Found ${allJobs.length} total jobs. Scoring matches...`)

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO jobs (title, company, location, platform, url, description, date_posted, match_score, matched_skills, missing_skills, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    let newCount = 0

    for (const job of allJobs) {
      if (resumeText) {
        try {
          sendLog(win, 'info', `Scoring: ${job.title} @ ${job.company}`)
          const match = await scoreJobMatch(resumeText, job.description)
          job.match_score = match.score
          job.matched_skills = JSON.stringify(match.matched_skills)
          job.missing_skills = JSON.stringify(match.missing_skills)
          job.status = match.score >= minMatchScore ? 'matched' : 'scraped'
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err)
          sendLog(win, 'warn', `Score failed for ${job.title}: ${message}`)
        }
      }

      const result = insertStmt.run(
        job.title, job.company, job.location, job.platform, job.url,
        job.description, job.date_posted, job.match_score,
        job.matched_skills, job.missing_skills, job.status
      )

      if (result.changes > 0) newCount++
    }

    sendLog(win, 'success', `Scrape complete. Added ${newCount} new jobs out of ${allJobs.length}.`)
    return { total: allJobs.length, new: newCount }
  })
}
