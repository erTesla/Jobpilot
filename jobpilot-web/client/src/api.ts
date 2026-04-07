import type { AppSettings, Job, JobFilters, JobStatus, LogMessage, JobStartEvent, JobCompleteEvent, Stats, RecentApplication } from './types'

// ─── WebSocket ────────────────────────────────────────────────────────────────

const WS_URL = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`
let ws: WebSocket | null = null
const listeners = new Map<string, Set<(data: unknown) => void>>()

function getWS(): WebSocket {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return ws
  }
  ws = new WebSocket(WS_URL)
  ws.addEventListener('message', (evt) => {
    try {
      const { event, data } = JSON.parse(evt.data as string) as { event: string; data: unknown }
      const handlers = listeners.get(event)
      if (handlers) {
        for (const h of handlers) h(data)
      }
    } catch {
      // ignore malformed messages
    }
  })
  ws.addEventListener('close', () => {
    // Reconnect after 2 seconds
    setTimeout(() => { ws = null; getWS() }, 2000)
  })
  return ws
}

// Initialise connection eagerly
getWS()

function wsListen<T>(event: string, cb: (data: T) => void): () => void {
  if (!listeners.has(event)) listeners.set(event, new Set())
  const handler = (data: unknown) => cb(data as T)
  listeners.get(event)!.add(handler)
  return () => listeners.get(event)?.delete(handler)
}

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

const JSON_HEADERS = { 'Content-Type': 'application/json' }

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url)
  return r.json() as Promise<T>
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: body !== undefined ? JSON_HEADERS : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  return r.json() as Promise<T>
}

async function patch<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  })
  return r.json() as Promise<T>
}

// ─── Public API ───────────────────────────────────────────────────────────────

export const api = {
  // Settings
  getSettings: () => get<AppSettings>('/api/settings'),
  setSetting: (key: string, value: unknown) => post<{ ok: boolean }>('/api/settings', { key, value }),

  // Resume
  getResumeText: async () => {
    const { text } = await get<{ text: string }>('/api/resume')
    return text
  },
  saveResumeText: (text: string) => post<{ ok: boolean }>('/api/resume', { text }),
  uploadResumePDF: async (file: File): Promise<{ success: boolean; text?: string; error?: string }> => {
    const fd = new FormData()
    fd.append('file', file)
    const r = await fetch('/api/resume/upload', { method: 'POST', body: fd })
    return r.json()
  },

  // Jobs
  getAllJobs: (filters?: JobFilters) => {
    const params = new URLSearchParams()
    if (filters?.keyword) params.set('keyword', filters.keyword)
    if (filters?.status) params.set('status', filters.status)
    if (filters?.platform) params.set('platform', filters.platform)
    if (filters?.minScore != null) params.set('minScore', String(filters.minScore))
    const qs = params.toString()
    return get<Job[]>(`/api/jobs${qs ? `?${qs}` : ''}`)
  },
  updateJobStatus: (id: number, status: JobStatus) =>
    patch<{ ok: boolean }>(`/api/jobs/${id}/status`, { status }),

  // Stats
  getStats: () => get<Stats>('/api/stats'),
  getRecentApplications: () => get<RecentApplication[]>('/api/stats/recent'),

  // Apply
  startApplying: (jobIds: number[]) => post<{ success: boolean; error?: string }>('/api/apply/start', { jobIds }),
  stopApplying: () => post<{ ok: boolean }>('/api/apply/stop'),
  submit2FA: (code: string) => post<{ ok: boolean }>('/api/apply/2fa', { code }),

  // LLM
  testLLM: () => post<{
    success: boolean
    message: string
    provider: string
    latencyMs: number
    request: Record<string, unknown>
    response: Record<string, unknown>
  }>('/api/llm/test'),

  // Scrape (fire-and-forget — status comes via WebSocket)
  scrapeJobs: () => post<{ started: boolean }>('/api/jobs/scrape'),

  // WebSocket event listeners (return cleanup fn)
  onLog: (cb: (msg: LogMessage) => void) => wsListen<LogMessage>('log', cb),
  onJobStart: (cb: (evt: JobStartEvent) => void) => wsListen<JobStartEvent>('job:start', cb),
  onJobComplete: (cb: (evt: JobCompleteEvent) => void) => wsListen<JobCompleteEvent>('job:complete', cb),
  on2FARequired: (cb: (platform: string) => void) =>
    wsListen<{ platform: string }>('2fa:required', (d) => cb(d.platform)),
  onScrapeStatus: (cb: (msg: string) => void) =>
    wsListen<{ message: string }>('scrape:status', (d) => cb(d.message)),
  onApplyComplete: (cb: () => void) => wsListen<unknown>('apply:complete', () => cb()),
}
