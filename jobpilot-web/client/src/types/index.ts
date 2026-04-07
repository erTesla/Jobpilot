export interface Job {
  id: number
  title: string
  company: string
  location: string | null
  platform: string | null
  url: string | null
  description: string | null
  date_posted: string | null
  date_scraped: string
  match_score: number | null
  matched_skills: string | null   // JSON array string
  missing_skills: string | null   // JSON array string
  status: JobStatus
}

export type JobStatus =
  | 'scraped'
  | 'matched'
  | 'pending'
  | 'applied'
  | 'rejected'
  | 'interview'
  | 'offer'

export interface Application {
  id: number
  job_id: number
  cover_letter: string | null
  resume_snapshot: string | null
  applied_at: string | null
  success: number
  notes: string | null
  screenshot_path: string | null
  updated_at: string
}

export interface RecentApplication {
  title: string
  company: string
  match_score: number | null
  status: JobStatus
  applied_at: string | null
}

export interface LogMessage {
  level: 'info' | 'action' | 'success' | 'error' | 'warn' | 'status'
  message: string
  timestamp: string
}

export interface Stats {
  total: number
  matched: number
  applied: number
  interviews: number
}

export interface LLMSettings {
  provider: 'ollama' | 'claude' | 'openai' | 'gemini' | 'deepseek'
  ollama: { baseUrl: string; model: string }
  claude: { apiKey: string; model: string }
  openai: { apiKey: string; model: string }
  gemini: { apiKey: string; model: string }
  deepseek: { apiKey: string; model: string }
}

export interface SearchSettings {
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

export interface EmailSettings {
  enabled: boolean
  address: string
  appPassword: string
  smtpHost: string
  smtpPort: number
  autoApply: boolean
  dryRun: boolean
}

export interface ProfileSettings {
  name: string
  phone: string
  location: string
  linkedin: string
  github: string
  portfolio: string
}

export interface AppSettings {
  llm: LLMSettings
  search: SearchSettings
  email: EmailSettings
  profile: ProfileSettings
  resume: { text: string }
  app: { setupComplete: boolean }
}

export interface JobFilters {
  keyword?: string
  status?: JobStatus | ''
  platform?: string
  minScore?: number
  maxScore?: number
}

export interface ScrapeResult {
  total: number
  new: number
}

export interface ApplyResult {
  success: boolean
  error?: string
}

export interface JobCompleteEvent {
  jobId: number
  success: boolean
  title: string
  company: string
}

export interface JobStartEvent {
  jobId: number
  title: string
  company: string
  platform: string | null
  index: number
  total: number
}
