# JobPilot

An AI-powered desktop job hunting agent that scrapes job listings, scores them against your resume, and automatically fills out applications — all running locally on your PC. No cloud, no subscriptions.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [First Launch](#first-launch)
- [Pages](#pages)
  - [Dashboard](#dashboard)
  - [Jobs](#jobs)
  - [Apply](#apply)
  - [Resume](#resume)
  - [Settings](#settings)
- [AI Providers](#ai-providers)
- [Ollama on Another Device](#ollama-on-another-device)
- [Building for Distribution](#building-for-distribution)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| npm | 9+ | Comes with Node.js |
| Windows Build Tools | — | Required for `better-sqlite3` native build |
| An AI provider | — | Ollama (free/local) or API key for Claude / OpenAI / Gemini / DeepSeek |

**Install Windows Build Tools** (run once in an admin terminal):
```powershell
npm install -g windows-build-tools
```

---

## Installation

```bash
# 1. Clone or download the project
cd "C:/Users/anees.nassar/Claude/Job Hunter/jobpilot"

# 2. Install dependencies (skip native build — will rebuild for Electron next)
npm install --ignore-scripts

# 3. Rebuild better-sqlite3 for Electron's Node ABI
npm run rebuild

# 4. Start the app
npm run dev
```

> `npm run dev` opens both the Vite dev server and the Electron window automatically.

---

## First Launch

On first launch, a **3-step Setup Wizard** appears:

**Step 1 — AI Provider**
Choose which AI backend to use and enter credentials. Hit **Test Connection** to verify before continuing.

**Step 2 — Resume**
Paste your resume text or drag-and-drop a PDF. This is used for job matching and cover letter generation.

**Step 3 — Job Search Preferences**
Enter the job titles you're looking for (comma-separated), your location, and which platforms to search.

Click **Launch JobPilot** when done. You can change all these settings later in the Settings page.

---

## Pages

### Dashboard

The home screen. Shows:

| Card | What it counts |
|---|---|
| Total Scraped | All jobs pulled from job sites |
| Matched | Jobs that scored above your match threshold |
| Applied | Jobs the agent submitted an application to |
| Interviews | Jobs you manually marked as interview stage |

The table below shows your 10 most recent applications with status and match score.

**Run Agent Now** button navigates directly to the Apply page.

---

### Jobs

A searchable, filterable table of all scraped jobs.

**Filter bar:**
- **Keyword** — searches job title, company, and description
- **Status** — filter by: scraped, matched, pending, applied, rejected, interview, offer
- **Platform** — filter by site (LinkedIn, Indeed, etc.)
- **Min Score** — only show jobs above a match percentage

**Actions per row:**
- **JD** — expands the job description inline, with matched/missing skills shown as green/red badges
- **Apply** — manually marks the job as applied
- **Skip** — marks as rejected and removes from the apply queue

**Scrape Jobs** button launches the browser, searches all enabled platforms for your job titles, and scores each result against your resume using AI. This can take several minutes depending on how many platforms and results you've configured.

Status updates shown in the header: `Launching browser... → Scraping job listings... → Scoring matches with AI... → Done — 12 new jobs added`

---

### Apply

The agent runner — the most important page.

**Left panel (Job Queue)**
- Lists all jobs with status `matched` that are ready to apply to
- Check/uncheck jobs to include in this run
- During a run, each card updates live:
  - `○` Waiting in queue
  - `●` Currently being processed (blue pulse)
  - `✓` Application submitted
  - `✗` Failed (CAPTCHA, no apply button, etc.)

**Right panel (Live Activity)**
- **Progress bar** at the top shows `X applied / Y failed / Z remaining`
- **"Now Processing" card** shows which job is actively being worked on
- **Log stream** shows every step the agent takes, colour-coded:
  - Gray `·` — info (navigating, loading page)
  - Blue `→` — action (clicked button, filled field)
  - Green `✓` — success (application submitted)
  - Red `✗` — error (button not found, exception)
  - Yellow `⚠` — warning (CAPTCHA detected, 2FA required)
  - Purple `━` — job separator (start of each new job)

A **browser window** also opens so you can watch the agent work in real time.

**Starting a run:**
1. Select the jobs you want to apply to (or click **Select all**)
2. Click **Start Applying**
3. Watch the logs and browser window

**Stopping:** Click **Stop Agent** — the current job finishes before halting.

**2FA Modal**

If the agent encounters a two-factor authentication prompt (login code via SMS or authenticator app):
- The browser pauses automatically
- A dialog appears in JobPilot with a large OTP input and a 60-second countdown
- Enter your code — the agent types it in and continues
- Click **Cancel this job** to skip and move to the next one

---

### Resume

Two tabs:

**Paste Text** — paste your resume directly. Auto-saves after 0.8 seconds of inactivity. Word count and character count shown below.

**Upload PDF** — drag and drop a PDF file onto the drop zone. The text is extracted and shown in a preview. You can then edit it if needed.

The resume text is stored encrypted on your PC and is never sent anywhere except to your chosen AI provider when scoring jobs or generating cover letters.

---

### Settings

All settings auto-save 0.5 seconds after you stop typing — no Save button needed.

#### Tab 1 — AI Provider

Select your provider and configure it. Use **Test Connection** to verify — it shows the exact request sent and the response received, including latency.

| Provider | What you need | Notes |
|---|---|---|
| Ollama | Ollama running locally or on network | Free, private, no API key |
| Claude | Anthropic API key | Best quality, paid |
| OpenAI | OpenAI API key | GPT-4o, paid |
| Gemini | Google AI API key | Gemini 2.0, paid |
| DeepSeek | DeepSeek API key | Cheap, strong reasoning (R1) |

#### Tab 2 — Job Search

- **Job Title(s)** — comma-separated list (e.g. `Software Engineer, Backend Developer`)
- **Location** — city or `Remote`
- **Min Salary** — optional filter (passed to search query where supported)
- **Min Match Score** — slider 0–100%. Jobs scoring below this are saved as `scraped` rather than `matched`. Default: 65%
- **Platforms** — toggle LinkedIn and Indeed on/off
- **Results per platform** — how many job cards to pull per search per title (default: 25)
- **Scrape every X hours** — interval for automatic background scraping (not yet automated — use the Scrape Jobs button manually for now)

#### Tab 3 — Email / Apply

- **Email address** — your email, used to fill application forms
- **App password** — Gmail app password (not your regular password). Generate at myaccount.google.com → Security → App passwords
- **SMTP host / port** — defaults to Gmail (`smtp.gmail.com:587`)
- **Auto-apply mode** — if OFF, you must manually trigger each application (not yet enforced — all selected jobs run automatically)
- **Dry run mode** ⚠️ — **highly recommended when starting out**. The agent fills every form field but never clicks the final Submit button. Use this to test the agent without actually submitting applications.

#### Tab 4 — Profile

Personal details used to auto-fill application forms:
- Full name, phone number, location
- LinkedIn URL, GitHub URL, portfolio URL

---

## AI Providers

### Ollama (Recommended for Privacy)

Ollama runs AI models entirely on your machine. No data leaves your PC.

1. Download Ollama from [ollama.com](https://ollama.com)
2. Pull a model: `ollama pull llama3.2` (or `mistral`, `gemma2`, etc.)
3. In JobPilot Settings, select Ollama and set the base URL to `http://localhost:11434`
4. Test the connection — it will show which models are available

**Recommended models:**
- `llama3.2` — fast, good for job matching
- `mistral` — good balance of speed and quality
- `llama3.1:8b` — stronger reasoning, slower

### Claude (Best Quality)

1. Get an API key at [console.anthropic.com](https://console.anthropic.com)
2. Select Claude in Settings and paste your key
3. Recommended model: `claude-sonnet-4-20250514` for best quality/cost ratio

### DeepSeek (Best Value)

1. Get an API key at [platform.deepseek.com](https://platform.deepseek.com)
2. Select DeepSeek in Settings and paste your key
3. Use `deepseek-chat` (V3) for speed or `deepseek-reasoner` (R1) for complex reasoning

---

## Ollama on Another Device

If Ollama is running on a different PC on the same network:

**On the Ollama device**, allow network connections:

```powershell
# Windows — set environment variable then restart Ollama
$env:OLLAMA_HOST = "0.0.0.0"
ollama serve
```

Or set `OLLAMA_HOST=0.0.0.0` permanently in System → Environment Variables, then restart Ollama.

**In JobPilot Settings**, set the Ollama Base URL to the other device's local IP:
```
http://192.168.1.42:11434
```

Replace `192.168.1.42` with the actual IP of that device (find it with `ipconfig` on Windows).

---

## Building for Distribution

```bash
npm run build
```

Output goes to `release/`. On Windows this produces an NSIS installer (`JobPilot Setup.exe`).

The installer includes all dependencies. The recipient does not need Node.js installed.

---

## Troubleshooting

### `npm install` fails with a native build error

Run with `--ignore-scripts` to skip the system Node build, then rebuild for Electron:

```bash
npm install --ignore-scripts
npm run rebuild
```

### Ollama says "model not found"

The model name in Settings must exactly match what Ollama has. Check with:
```bash
ollama list
```

### Agent can't find the Apply button

Some job sites use JavaScript-heavy forms that load slowly. The agent looks for common button text ("Apply Now", "Easy Apply", "Apply"). If the site uses unusual labels or a heavy SPA, the agent will log a warning and skip that job.

Enabling **Dry Run mode** first lets you see exactly what the agent finds on each page without submitting anything.

### 2FA dialog appears every time

This means the job site requires you to log in each session. The agent doesn't save session cookies between runs (yet). Enter the code when prompted — the agent continues automatically after you submit it.

### Jobs show 0% match or no score

The AI provider may not be configured or reachable. Go to Settings → AI Provider → Test Connection. If the test fails, fix the connection before scraping.

If you have no resume set, matching is skipped and all jobs are saved as `scraped`. Add your resume in the Resume page.

---

## Data & Privacy

All data is stored locally:

| Data | Location |
|---|---|
| Database (jobs, applications) | `%APPDATA%/jobpilot/jobpilot.db` |
| Settings & API keys | `%APPDATA%/jobpilot/config.json` (encrypted) |
| Electron logs | `%APPDATA%/jobpilot/logs/` |

API keys are encrypted at rest using `electron-store`'s built-in encryption. They are only sent to the respective AI provider's API when making requests.
