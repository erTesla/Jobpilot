import { chromium, Browser, Page } from 'playwright'
import { getStore } from './store'
import { getDatabase } from './db'
import { generateCoverLetter } from './llm'
import { broadcast } from './broadcast'

let isApplying = false
let stopRequested = false
let twoFAResolver: ((code: string) => void) | null = null

function sendLog(level: string, message: string): void {
  broadcast('log', { level, message, timestamp: new Date().toISOString() })
  if (level === 'error') console.error(message)
  else if (level === 'warn') console.warn(message)
  else console.log(message)
}

function wait2FA(platform: string): Promise<string> {
  return new Promise((resolve) => {
    twoFAResolver = resolve
    broadcast('2fa:required', { platform })
    sendLog('warn', `2FA required on ${platform} — waiting for user input`)
  })
}

export function submitTwoFA(code: string): boolean {
  if (twoFAResolver) {
    twoFAResolver(code)
    twoFAResolver = null
    return true
  }
  return false
}

export function requestStop(): void {
  stopRequested = true
}

export function isRunning(): boolean {
  return isApplying
}

async function detectAndHandle2FA(page: Page, platform: string): Promise<boolean> {
  const otpSelectors = [
    'input[type="tel"]',
    'input[autocomplete="one-time-code"]',
    'input[aria-label*="code" i]',
    'input[aria-label*="otp" i]',
    'input[aria-label*="verification" i]',
    'input[name*="otp"]',
    'input[name*="verif"]',
    'input[placeholder*="code" i]',
    'input[placeholder*="verification" i]',
    'input[data-testid*="otp"]',
  ]

  for (const selector of otpSelectors) {
    const el = await page.$(selector)
    if (el) {
      const code = await wait2FA(platform)
      await el.click()
      await el.fill(code)
      await page.waitForTimeout(500)

      const submitBtn = await page.$(
        'button[type="submit"], button:has-text("Verify"), button:has-text("Submit"), button:has-text("Continue"), button:has-text("Confirm")'
      )
      if (submitBtn) {
        await submitBtn.click()
      } else {
        await el.press('Enter')
      }

      await page.waitForTimeout(2000)
      return true
    }
  }

  return false
}

async function detectCaptcha(page: Page): Promise<boolean> {
  const indicators = [
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    '.g-recaptcha',
    '#captcha',
    '[class*="captcha"]',
    '[data-testid*="captcha"]',
  ]

  for (const sel of indicators) {
    const el = await page.$(sel)
    if (el) return true
  }

  const bodyText = await page.textContent('body').catch(() => '')
  return bodyText?.toLowerCase().includes('captcha') === true
}

async function tryFillField(
  page: Page,
  identifiers: string[],
  value: string,
  logLabel: string
): Promise<boolean> {
  for (const id of identifiers) {
    for (const attr of ['name', 'id', 'placeholder', 'aria-label']) {
      const selector = `input[${attr}*="${id}" i]:not([type="hidden"]):not([type="file"]), textarea[${attr}*="${id}" i]`
      const el = await page.$(selector)
      if (el) {
        const visible = await el.isVisible().catch(() => false)
        if (visible) {
          await el.fill(value)
          sendLog('action', `Filled field: ${logLabel}`)
          return true
        }
      }
    }
  }
  return false
}

interface JobRow {
  id: number
  title: string
  company: string
  location: string | null
  platform: string | null
  url: string | null
  description: string | null
  status: string
}

async function applyToJob(
  job: JobRow,
  profile: Record<string, string>,
  emailAddress: string,
  resumeText: string,
  dryRun: boolean,
  browser: Browser
): Promise<{ success: boolean; notes: string }> {
  const page = await browser.newPage()

  try {
    if (!job.url) return { success: false, notes: 'No URL for this job' }

    sendLog('info', `Opening job page: ${job.url}`)
    const t0 = Date.now()
    await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(2000)
    sendLog('info', `Page loaded in ${((Date.now() - t0) / 1000).toFixed(1)}s — searching for apply button`)

    const applySelectors = [
      'button:has-text("Easy Apply")',
      'button:has-text("Apply Now")',
      'button:has-text("Apply")',
      'a:has-text("Apply Now")',
      'a:has-text("Apply")',
      '[data-testid="applyButton"]',
      '[aria-label*="apply" i]',
    ]

    let applyClicked = false
    for (const sel of applySelectors) {
      const btn = await page.$(sel)
      if (btn) {
        const btnLabel = await btn.innerText().catch(() => 'Apply')
        await btn.click()
        applyClicked = true
        sendLog('action', `Clicked "${btnLabel.trim()}" — waiting for application form`)
        await page.waitForTimeout(2000)
        break
      }
    }

    if (!applyClicked) {
      sendLog('warn', 'No apply button found on this page — skipping')
      return { success: false, notes: 'Could not find apply button' }
    }

    let coverLetter = ''
    try {
      sendLog('info', 'Generating cover letter via LLM...')
      coverLetter = await generateCoverLetter(
        resumeText,
        job.title,
        job.company,
        job.description || ''
      )
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      sendLog('warn', `Cover letter generation failed: ${message}`)
    }

    const nameParts = profile.name?.split(' ') || []
    const firstName = nameParts[0] || ''
    const lastName = nameParts.slice(1).join(' ') || ''

    for (let pageNum = 0; pageNum < 6; pageNum++) {
      if (stopRequested) return { success: false, notes: 'Stopped by user' }

      sendLog('info', `Form page ${pageNum + 1} — scanning fields`)

      if (await detectCaptcha(page)) {
        sendLog('warn', 'CAPTCHA detected — cannot proceed, skipping this job')
        return { success: false, notes: 'CAPTCHA detected' }
      }

      await detectAndHandle2FA(page, job.platform || 'site')

      if (stopRequested) return { success: false, notes: 'Stopped by user' }

      await tryFillField(page, ['firstName', 'first_name', 'first-name', 'fname'], firstName, 'First Name')
      await tryFillField(page, ['lastName', 'last_name', 'last-name', 'lname'], lastName, 'Last Name')
      await tryFillField(page, ['fullName', 'full_name', 'name'], profile.name || '', 'Full Name')
      await tryFillField(page, ['email', 'emailAddress', 'email_address'], emailAddress, 'Email')
      await tryFillField(page, ['phone', 'phoneNumber', 'phone_number', 'mobile'], profile.phone || '', 'Phone')
      await tryFillField(page, ['location', 'city', 'address'], profile.location || '', 'Location')
      await tryFillField(page, ['linkedin', 'linkedinUrl'], profile.linkedin || '', 'LinkedIn')
      await tryFillField(page, ['github', 'githubUrl'], profile.github || '', 'GitHub')
      await tryFillField(page, ['portfolio', 'website', 'portfolioUrl'], profile.portfolio || '', 'Portfolio')

      if (coverLetter) {
        await tryFillField(page, ['coverLetter', 'cover_letter', 'cover-letter', 'message', 'letter'], coverLetter, 'Cover Letter')
      }

      const submitSelectors = [
        'button:has-text("Submit Application")',
        'button:has-text("Submit")',
        'button[type="submit"]',
      ]
      const nextSelectors = [
        'button:has-text("Next")',
        'button:has-text("Continue")',
        'button:has-text("Review")',
      ]

      for (const sel of submitSelectors) {
        const btn = await page.$(sel)
        if (btn && await btn.isVisible()) {
          if (dryRun) {
            sendLog('warn', 'DRY RUN: Would submit — skipping final click')
            return { success: true, notes: 'Dry run — form filled but not submitted' }
          }
          sendLog('action', 'Clicking Submit — waiting for confirmation...')
          await btn.click()
          await page.waitForTimeout(3000)

          const pageText = await page.textContent('body').catch(() => '')
          const succeeded = ['application submitted', 'thank you', 'thanks for applying', 'application received', 'successfully applied']
            .some(s => pageText?.toLowerCase().includes(s))

          if (succeeded) {
            sendLog('success', `✓ Successfully applied to ${job.title} at ${job.company}`)
            return { success: true, notes: 'Application submitted' }
          }
          sendLog('warn', 'Submitted but could not confirm — page did not show success message')
          return { success: true, notes: 'Submitted — confirmation unclear' }
        }
      }

      let advanced = false
      for (const sel of nextSelectors) {
        const btn = await page.$(sel)
        if (btn && await btn.isVisible()) {
          const label = await btn.innerText()
          sendLog('action', `Moving to next step: "${label.trim()}"`)
          await btn.click()
          await page.waitForTimeout(2000)
          advanced = true
          break
        }
      }

      if (!advanced) {
        sendLog('warn', 'No next/submit button found — form may be complete or layout unrecognised')
        break
      }
    }

    return { success: false, notes: 'Application flow did not complete' }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    sendLog('error', `Error on ${job.title}: ${message}`)
    return { success: false, notes: message }
  } finally {
    await page.close().catch(() => {})
  }
}

export async function startApplying(jobIds: number[]): Promise<{ success: boolean; error?: string }> {
  if (isApplying) return { success: false, error: 'Already applying' }

  const store = getStore()
  const db = getDatabase()

  isApplying = true
  stopRequested = false

  const profile = store.get('profile') as Record<string, string>
  const emailAddress = store.get('email.address') as string
  const resumeText = store.get('resume.text') as string
  const dryRun = store.get('email.dryRun') as boolean

  sendLog('info', `Starting application run for ${jobIds.length} jobs (dry run: ${dryRun})`)

  // Server-side automation runs headless
  const browser = await chromium.launch({ headless: true })

  try {
    for (let i = 0; i < jobIds.length; i++) {
      if (stopRequested) {
        sendLog('warn', 'Application run stopped by user')
        break
      }

      const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobIds[i]) as JobRow | undefined
      if (!job) continue

      broadcast('job:start', {
        jobId: job.id,
        title: job.title,
        company: job.company,
        platform: job.platform,
        index: i + 1,
        total: jobIds.length,
      })
      sendLog('status', `━━━ Job ${i + 1}/${jobIds.length}: ${job.title} @ ${job.company} ━━━`)

      db.prepare("UPDATE jobs SET status = 'pending' WHERE id = ?").run(job.id)

      const result = await applyToJob(job, profile, emailAddress, resumeText, dryRun, browser)

      const newStatus = result.success ? 'applied' : 'scraped'
      db.prepare('UPDATE jobs SET status = ? WHERE id = ?').run(newStatus, job.id)

      db.prepare(`
        INSERT INTO applications (job_id, resume_snapshot, applied_at, success, notes)
        VALUES (?, ?, datetime('now'), ?, ?)
      `).run(job.id, resumeText, result.success ? 1 : 0, result.notes)

      broadcast('job:complete', {
        jobId: job.id,
        success: result.success,
        title: job.title,
        company: job.company,
      })
    }
  } finally {
    await browser.close().catch(() => {})
    isApplying = false
    sendLog('info', 'Application session ended')
    broadcast('apply:complete', {})
  }

  return { success: true }
}
