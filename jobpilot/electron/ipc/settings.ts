import { ipcMain } from 'electron'
import Store from 'electron-store'

interface StoreSchema {
  llm: {
    provider: string
    ollama: { baseUrl: string; model: string }
    claude: { apiKey: string; model: string }
    openai: { apiKey: string; model: string }
    gemini: { apiKey: string; model: string }
    deepseek: { apiKey: string; model: string }
  }
  search: {
    titles: string
    location: string
    minSalary: number
    minMatchScore: number
    platforms: {
      linkedin: boolean
      indeed: boolean
      glassdoor: boolean
      seek: boolean
      jobstreet: boolean
    }
    resultsPerPlatform: number
    scrapeEveryHours: number
  }
  email: {
    enabled: boolean
    address: string
    appPassword: string
    smtpHost: string
    smtpPort: number
    autoApply: boolean
    dryRun: boolean
  }
  profile: {
    name: string
    phone: string
    location: string
    linkedin: string
    github: string
    portfolio: string
  }
  resume: { text: string }
  app: { setupComplete: boolean }
}

const store = new Store<StoreSchema>({
  encryptionKey: 'jobpilot-secure-storage-key-v1',
  defaults: {
    llm: {
      provider: 'ollama',
      ollama: {
        baseUrl: 'http://localhost:11434',
        model: 'llama3.2',
      },
      claude: {
        apiKey: '',
        model: 'claude-sonnet-4-20250514',
      },
      openai: {
        apiKey: '',
        model: 'gpt-4o',
      },
      gemini: {
        apiKey: '',
        model: 'gemini-2.0-flash',
      },
      deepseek: {
        apiKey: '',
        model: 'deepseek-chat',
      },
    },
    search: {
      titles: 'Software Engineer',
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
      scrapeEveryHours: 6,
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
  },
})

export function getStore() {
  return store
}

export function registerSettingsHandlers(): void {
  ipcMain.handle('settings:get', () => {
    return store.store
  })

  ipcMain.handle('settings:set', (_event, key: string, value: unknown) => {
    store.set(key as keyof StoreSchema, value as any)
    return true
  })
}
