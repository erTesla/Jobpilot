import fs from 'fs'
import path from 'path'
import os from 'os'

const CONFIG_DIR = path.join(os.homedir(), '.jobpilot')
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json')

const DEFAULTS: Record<string, unknown> = {
  llm: {
    provider: 'ollama',
    ollama: { baseUrl: 'http://localhost:11434', model: 'llama3.2' },
    claude: { apiKey: '', model: 'claude-sonnet-4-20250514' },
    openai: { apiKey: '', model: 'gpt-4o' },
    gemini: { apiKey: '', model: 'gemini-2.0-flash' },
    deepseek: { apiKey: '', model: 'deepseek-chat' },
  },
  search: {
    titles: '',
    location: '',
    minSalary: 0,
    minMatchScore: 65,
    platforms: {
      linkedin: true,
      indeed: true,
      glassdoor: false,
      seek: false,
      jobstreet: false,
    },
    resultsPerPlatform: 25,
    scrapeEveryHours: 24,
  },
  email: {
    enabled: false,
    address: '',
    appPassword: '',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    autoApply: false,
    dryRun: true,
  },
  profile: {
    name: '',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    portfolio: '',
  },
  resume: {
    text: '',
  },
  app: {
    setupComplete: false,
  },
}

function deepMerge(defaults: Record<string, unknown>, overrides: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...defaults }
  for (const key of Object.keys(overrides)) {
    const d = defaults[key]
    const o = overrides[key]
    if (
      typeof d === 'object' && d !== null && !Array.isArray(d) &&
      typeof o === 'object' && o !== null && !Array.isArray(o)
    ) {
      result[key] = deepMerge(d as Record<string, unknown>, o as Record<string, unknown>)
    } else {
      result[key] = o
    }
  }
  return result
}

class JsonStore {
  private data: Record<string, unknown>

  constructor() {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true })
    }
    if (!fs.existsSync(CONFIG_FILE)) {
      this.data = JSON.parse(JSON.stringify(DEFAULTS)) as Record<string, unknown>
      this.flush()
    } else {
      try {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf-8')
        const parsed = JSON.parse(raw) as Record<string, unknown>
        this.data = deepMerge(JSON.parse(JSON.stringify(DEFAULTS)) as Record<string, unknown>, parsed)
      } catch {
        this.data = JSON.parse(JSON.stringify(DEFAULTS)) as Record<string, unknown>
      }
    }
  }

  get(key: string): unknown {
    const parts = key.split('.')
    let cur: unknown = this.data
    for (const part of parts) {
      if (cur === null || typeof cur !== 'object') return undefined
      cur = (cur as Record<string, unknown>)[part]
    }
    return cur
  }

  set(key: string, value: unknown): void {
    const parts = key.split('.')
    let cur: Record<string, unknown> = this.data
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) {
        cur[parts[i]] = {}
      }
      cur = cur[parts[i]] as Record<string, unknown>
    }
    cur[parts[parts.length - 1]] = value
    this.flush()
  }

  getAll(): Record<string, unknown> {
    return JSON.parse(JSON.stringify(this.data)) as Record<string, unknown>
  }

  private flush(): void {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.data, null, 2), 'utf-8')
  }
}

let instance: JsonStore | null = null

export function getStore(): JsonStore {
  if (!instance) instance = new JsonStore()
  return instance
}
