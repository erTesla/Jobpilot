# JobPilot Web

A self-hosted, browser-based version of JobPilot — the AI-powered job hunting agent. Run it on any Linux server and access it from any browser. The agent scrapes job listings, scores them against your resume, and auto-fills applications, all running on your own infrastructure.

---

## Table of Contents

- [How It Works](#how-it-works)
- [Prerequisites](#prerequisites)
- [Quick Start with Docker](#quick-start-with-docker)
- [Development Setup](#development-setup)
- [Pages](#pages)
  - [Dashboard](#dashboard)
  - [Jobs](#jobs)
  - [Apply](#apply)
  - [Resume](#resume)
  - [Settings](#settings)
- [AI Providers](#ai-providers)
- [Connecting Your Local Ollama](#connecting-your-local-ollama)
- [Data & Persistence](#data--persistence)
- [Troubleshooting](#troubleshooting)

---

## How It Works

```
Your Browser ──── HTTP/WebSocket ────► Fastify Server (port 3000)
                                              │
                                    ┌─────────┴──────────┐
                                    │                    │
                              SQLite DB            Playwright
                           (~/.jobpilot)       (headless Chromium)
                                    │
                              AI Provider
                         (Ollama / Claude / etc.)
```

- **Server**: Node.js + Fastify serves the React UI as static files and exposes a REST API
- **WebSocket**: Real-time log streaming, job progress, and 2FA prompts flow from server to browser
- **Playwright**: Runs headless Chromium on the server to scrape job sites and fill application forms
- **Settings & database**: Stored in `~/.jobpilot/` on the server, persisted via Docker volume

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Docker + Docker Compose | Recommended — includes everything (Node, Chromium, Playwright) |
| An AI provider | Ollama (free/local) or an API key for Claude / OpenAI / Gemini / DeepSeek |

No Node.js installation required on your machine if you use Docker.

---

## Quick Start with Docker

```bash
# 1. Clone or copy the jobpilot-web folder to your server
cd jobpilot-web

# 2. Build and start
docker-compose up --build -d

# 3. Open in your browser
# http://your-server-ip:3000
```

The first time you open the app, the **Setup Wizard** walks you through:
1. Choosing your AI provider and entering credentials
2. Adding your resume (paste text or upload PDF)
3. Setting job titles, location, and which platforms to search

Click **Launch JobPilot** and you're ready.

> **Tip:** To run on a different port, edit `docker-compose.yml`:
> ```yaml
> ports:
>   - "8080:3000"   # Change 8080 to any port you want
> ```

### Stopping and restarting

```bash
docker-compose down      # Stop (data is preserved in the volume)
docker-compose up -d     # Restart
docker-compose up --build -d  # Rebuild after code changes
```

---

## Development Setup

Run the server and client separately for a faster dev cycle with hot reload.

### Requirements

- Node.js 18+
- npm 9+

### Steps

```bash
# Terminal 1 — Server
cd jobpilot-web/server
npm install
npm run dev          # Starts on http://localhost:3000

# Terminal 2 — Client
cd jobpilot-web/client
npm install
npm run dev          # Starts on http://localhost:5173
```

Open `http://localhost:5173`. The Vite dev server proxies all `/api` requests and WebSocket connections to the server on port 3000.

> **Note:** In dev mode, Playwright opens a real Chromium window for scraping (if you have a display). On headless Linux servers, use Docker instead.

---

## Pages

### Dashboard

The home screen showing your overall stats:

| Card | What it counts |
|---|---|
| Total Scraped | All jobs ever pulled from job sites |
| Matched | Jobs that scored above your minimum match threshold |
| Applied | Jobs the agent submitted an application to |
| Interviews | Jobs you manually marked as interview stage |

Below the cards, a table of your 10 most recent applications with status and match score.

**Run Agent Now** navigates directly to the Apply page.

---

### Jobs

A searchable, filterable table of all scraped jobs.

**Filter bar:**
- **Keyword** — searches job title, company, and description
- **Status** — filter by: scraped, matched, pending, applied, rejected, interview, offer
- **Platform** — filter by site (LinkedIn, Indeed, etc.)
- **Min Score** — only show jobs above a match percentage

**Actions per row:**
- **JD** — expand the full job description inline, with matched/missing skills shown as green/red badges
- **Apply** — manually mark the job as applied
- **Skip** — mark as rejected and remove from the apply queue

**Scrape Jobs** button starts the browser on the server, searches all enabled platforms for your job titles, and scores each result against your resume using AI. Updates arrive in real time in the header — `Scraping LinkedIn... → Scoring 18 jobs with AI... → Done — 12 new jobs added`.

---

### Apply

The agent runner — the most important page.

**Left panel (Job Queue)**
- Lists all jobs with status `matched` ready to apply to
- Check/uncheck jobs to include in this run
- During a run, each card updates live:
  - `○` — waiting in queue
  - Blue pulse — currently being processed
  - `✓` — application submitted
  - `✗` — failed (CAPTCHA, no apply button, etc.)

**Right panel (Live Activity)**
- Progress bar showing `X applied / Y failed / Z remaining`
- "Now Processing" card showing which job is actively being worked on
- Log stream showing every step the agent takes, colour-coded:
  - Gray `·` — info (navigating, loading page)
  - Blue `→` — action (clicked button, filled field)
  - Green `✓` — success (application submitted)
  - Red `✗` — error (button not found, exception)
  - Yellow `⚠` — warning (CAPTCHA detected, 2FA required)
  - Purple `━` — job separator (start of each new job)

**Starting a run:**
1. Select the jobs you want to apply to (or click **Select all**)
2. Click **Start Applying**
3. Watch the live log stream — the agent is running on the server

**Stopping:** Click **Stop Agent** — the current job finishes before halting.

**2FA Modal**

If the agent encounters a two-factor authentication prompt:
- The browser pauses automatically
- A dialog appears in your browser with a large OTP input and 60-second countdown
- Enter your code — the agent types it in and continues
- Click **Cancel this job** to skip and move to the next one

---

### Resume

Two tabs:

**Paste Text** — paste your resume directly. Auto-saves after 0.8 seconds of inactivity. Word count and character count shown below.

**Upload PDF** — click the upload zone and select a PDF file. The text is extracted server-side and shown in a preview. You can switch to Paste Text to edit it if needed.

The resume text is stored in `~/.jobpilot/config.json` on the server and is only sent to your chosen AI provider when scoring jobs or generating cover letters.

---

### Settings

All settings auto-save 0.5 seconds after you stop typing — no Save button needed.

#### Tab 1 — AI Provider

Select your provider and configure it. Use **Test Connection** to verify — it shows the exact request sent and the response received, including latency in milliseconds.

| Provider | What you need | Notes |
|---|---|---|
| Ollama | Ollama running locally or on network | Free, private, no API key |
| Claude | Anthropic API key | Best quality |
| OpenAI | OpenAI API key | GPT-4o |
| Gemini | Google AI API key | Gemini 2.0 Flash |
| DeepSeek | DeepSeek API key | Cheap, strong reasoning (R1) |

#### Tab 2 — Job Search

- **Job Title(s)** — comma-separated list (e.g. `Software Engineer, Backend Developer`)
- **Location** — city or `Remote`
- **Min Salary** — optional (passed to search query where supported)
- **Min Match Score** — slider 0–100%. Jobs scoring below this are saved as `scraped` rather than `matched`. Default: 65%
- **Platforms** — toggle LinkedIn and Indeed on/off
- **Results per platform** — how many job cards to pull per title (default: 25)

#### Tab 3 — Email / Apply

- **Email address** — used to fill application forms
- **App password** — Gmail app password (generate at myaccount.google.com → Security → App passwords)
- **SMTP host / port** — defaults to Gmail (`smtp.gmail.com:587`)
- **Dry run mode** ⚠️ — **highly recommended when starting out**. The agent fills every form field but never clicks the final Submit button. Use this to test the agent safely.

#### Tab 4 — Profile

Personal details used to auto-fill application forms:
- Full name, phone number, location
- LinkedIn URL, GitHub URL, portfolio URL

---

## AI Providers

### Ollama (Recommended for Privacy)

Ollama runs AI models entirely on your machine. No data leaves your server.

**If Ollama is running on the same machine as JobPilot:**
```
Settings → AI Provider → Ollama
Base URL: http://localhost:11434
```

**If Ollama is running on a different machine on the same network:**
```
Base URL: http://192.168.1.42:11434
```
Replace `192.168.1.42` with the actual LAN IP of the Ollama machine.

On the Ollama machine, you must allow network connections first:
```bash
# Linux / macOS
OLLAMA_HOST=0.0.0.0 ollama serve

# Or set permanently
export OLLAMA_HOST=0.0.0.0
```

**Recommended models:**
```bash
ollama pull llama3.2        # Fast, good for job matching
ollama pull mistral         # Good balance of speed and quality
ollama pull llama3.1:8b     # Stronger reasoning, slower
```

### Ollama from Your Local Machine (Server is Remote)

If JobPilot is hosted on a VPS but you want to use Ollama running on your laptop:

**Option A — ngrok tunnel (easiest):**
```bash
# On your laptop where Ollama is running
ngrok http 11434

# In JobPilot Settings, set base URL to your ngrok URL
# e.g. https://abc123.ngrok.io
```

**Option B — Tailscale:**
Install Tailscale on both your laptop and the server. Use the Tailscale IP of your laptop as the Ollama base URL.

**Option C — Use a cloud AI provider instead** (Claude, OpenAI, Gemini, DeepSeek) — they work from any network without tunneling.

### Claude (Best Quality)

1. Get an API key at console.anthropic.com
2. Select Claude in Settings → AI Provider
3. Paste your key and pick a model — `claude-sonnet-4-20250514` is recommended for best quality/cost ratio

### DeepSeek (Best Value)

1. Get an API key at platform.deepseek.com
2. Select DeepSeek in Settings → AI Provider
3. Use `deepseek-chat` (V3) for speed or `deepseek-reasoner` (R1) for complex reasoning

---

## Data & Persistence

All data lives in `~/.jobpilot/` on the server:

| File | Contents |
|---|---|
| `~/.jobpilot/config.json` | All settings including AI keys, profile, resume text |
| `~/.jobpilot/jobpilot.db` | SQLite database — all jobs and applications |

With Docker, these are stored in the `jobpilot_data` named volume:
```bash
# See where Docker stores the volume
docker volume inspect jobpilot-web_jobpilot_data

# Backup your data
docker run --rm -v jobpilot-web_jobpilot_data:/data -v $(pwd):/backup alpine \
  tar czf /backup/jobpilot-backup.tar.gz /data
```

> API keys in `config.json` are stored in plain JSON (no encryption, unlike the Electron app which uses electron-store encryption). **Do not expose this file publicly** — keep your server access restricted.

---

## Troubleshooting

### Cannot connect to the app

- Check that port 3000 is open in your server's firewall
- Run `docker-compose logs` to see server errors
- Verify the container is running: `docker ps`

### Ollama says "model not found"

The model name in Settings must exactly match what Ollama has. Check with:
```bash
ollama list
```

### Jobs show 0% match or no score

Go to **Settings → AI Provider → Test Connection**. If the test fails, fix the connection before scraping.

If you have no resume set, matching is skipped and all jobs are saved as `scraped`. Add your resume in the Resume page.

### Agent can't find the Apply button

Some job sites use JavaScript-heavy forms that load slowly. The agent looks for common button text ("Apply Now", "Easy Apply", "Apply"). If the site uses unusual labels, the agent will log a warning and skip that job.

Enable **Dry Run mode** first to see exactly what the agent finds on each page without submitting anything.

### 2FA dialog appears every time

The agent doesn't persist login session cookies between runs. Enter the code when prompted — the agent continues automatically after you submit it.

### Scraping is blocked (no jobs found)

Job sites sometimes block automated scrapers. Signs include 0 job cards found or error messages in the log. Try:
- Reducing **Results per platform** to 10–15
- Waiting a few hours before scraping again
- Switching platforms (if LinkedIn is blocked, try Indeed)

### WebSocket not connecting (logs don't appear)

- In production, make sure your reverse proxy (nginx, Caddy, etc.) is configured to forward WebSocket connections. Example nginx config:
  ```nginx
  location / {
      proxy_pass http://localhost:3000;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host $host;
  }
  ```
- In development, the Vite proxy handles this automatically.

### PDF upload fails

- Only PDF files are supported
- Maximum file size is 20 MB
- Some PDFs with heavy formatting or scanned images may not extract text well — paste the text manually as a fallback

---

## Deploying Behind a Reverse Proxy

If you want to serve JobPilot at a domain with HTTPS:

**Caddy (simplest):**
```
jobpilot.yourdomain.com {
    reverse_proxy localhost:3000
}
```
Caddy handles HTTPS automatically via Let's Encrypt.

**nginx + Certbot:**
```nginx
server {
    server_name jobpilot.yourdomain.com;
    listen 443 ssl;
    # ... certbot SSL config ...

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

The app automatically uses `wss://` (secure WebSocket) when served over HTTPS.
