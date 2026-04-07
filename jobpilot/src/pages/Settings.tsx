import { useEffect, useState, useRef, useCallback } from 'react'
import type { AppSettings } from '../types'

type SettingsTab = 'ai' | 'search' | 'email' | 'profile'

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">{children}</h3>
}

function Input({
  label, value, onChange, type = 'text', placeholder, min, max, step,
}: {
  label: string
  value: string | number
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  min?: number
  max?: number
  step?: number
}) {
  return (
    <label className="block">
      <span className="text-sm text-slate-400">{label}</span>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
      />
    </label>
  )
}

function Toggle({ label, checked, onChange, description }: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  description?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-sm text-white">{label}</div>
        {description && <div className="text-xs text-slate-500 mt-0.5">{description}</div>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-slate-600'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-1 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}

interface TestDetail {
  success: boolean
  message: string
  provider?: string
  latencyMs?: number
  request?: Record<string, unknown>
  response?: Record<string, unknown>
}

export default function Settings() {
  const [tab, setTab] = useState<SettingsTab>('ai')
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [testResult, setTestResult] = useState<TestDetail | null>(null)
  const [testing, setTesting] = useState(false)
  const [testStep, setTestStep] = useState('')
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    window.api.getSettings().then(setSettings)
  }, [])

  const save = useCallback((key: string, value: unknown) => {
    if (saveTimers.current[key]) clearTimeout(saveTimers.current[key])
    saveTimers.current[key] = setTimeout(() => {
      window.api.setSetting(key, value)
    }, 500)
  }, [])

  const update = useCallback(<T,>(key: string, value: T) => {
    setSettings(prev => {
      if (!prev) return prev
      const keys = key.split('.')
      const next = JSON.parse(JSON.stringify(prev)) as AppSettings
      let obj: Record<string, unknown> = next as unknown as Record<string, unknown>
      for (let i = 0; i < keys.length - 1; i++) {
        obj = obj[keys[i]] as Record<string, unknown>
      }
      obj[keys[keys.length - 1]] = value
      return next
    })
    save(key, value)
  }, [save])

  const testLLM = async () => {
    setTesting(true)
    setTestResult(null)
    const provider = settings?.llm.provider ?? 'unknown'
    setTestStep(`Connecting to ${provider}...`)
    const result = await window.api.testLLM() as TestDetail
    setTestResult(result)
    setTestStep('')
    setTesting(false)
  }

  if (!settings) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="w-6 h-6 border-2 border-slate-600 border-t-blue-500 rounded-full animate-spin" />
        <span className="text-sm">Loading settings...</span>
      </div>
    )
  }

  const TABS: { id: SettingsTab; label: string; icon: string }[] = [
    { id: 'ai', label: 'AI Provider', icon: '🤖' },
    { id: 'search', label: 'Job Search', icon: '🔍' },
    { id: 'email', label: 'Email / Apply', icon: '📧' },
    { id: 'profile', label: 'Profile', icon: '👤' },
  ]

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto scrollbar-thin">
      <div className="mb-6 flex-shrink-0">
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-slate-400 text-sm mt-1">Changes save automatically</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-6 bg-slate-800 p-1 rounded-xl flex-shrink-0">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t.id ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {tab === 'ai' && (
          <div className="space-y-6 max-w-2xl">
            <SectionTitle>AI Provider</SectionTitle>

            <div className="grid grid-cols-2 gap-3">
              {(['ollama', 'claude', 'openai', 'gemini', 'deepseek'] as const).map(p => (
                <button
                  key={p}
                  onClick={() => update('llm.provider', p)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    settings.llm.provider === p
                      ? 'border-blue-500 bg-blue-500/10 text-white'
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  <div className="font-medium capitalize">
                    {p === 'ollama' ? '🦙 Ollama' : p === 'claude' ? '🤖 Claude' : p === 'openai' ? '🧠 OpenAI' : p === 'gemini' ? '💎 Gemini' : '🐋 DeepSeek'}
                  </div>
                  <div className="text-xs mt-1 text-slate-500">
                    {p === 'ollama' ? 'Local, free' : p === 'claude' ? 'Anthropic' : p === 'openai' ? 'OpenAI' : p === 'gemini' ? 'Google' : 'DeepSeek API'}
                  </div>
                </button>
              ))}
            </div>

            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              {settings.llm.provider === 'ollama' && (
                <>
                  <Input
                    label="Ollama Base URL"
                    value={settings.llm.ollama.baseUrl}
                    onChange={v => update('llm.ollama.baseUrl', v)}
                    placeholder="http://localhost:11434"
                  />
                  <Input
                    label="Model Name"
                    value={settings.llm.ollama.model}
                    onChange={v => update('llm.ollama.model', v)}
                    placeholder="llama3.2"
                  />
                </>
              )}

              {settings.llm.provider === 'claude' && (
                <>
                  <Input
                    label="Anthropic API Key"
                    value={settings.llm.claude.apiKey}
                    onChange={v => update('llm.claude.apiKey', v)}
                    type="password"
                    placeholder="sk-ant-..."
                  />
                  <label className="block">
                    <span className="text-sm text-slate-400">Model</span>
                    <select
                      value={settings.llm.claude.model}
                      onChange={e => update('llm.claude.model', e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    >
                      <option value="claude-sonnet-4-20250514">claude-sonnet-4-20250514</option>
                      <option value="claude-haiku-4-5-20251001">claude-haiku-4-5-20251001</option>
                      <option value="claude-opus-4-6">claude-opus-4-6</option>
                    </select>
                  </label>
                </>
              )}

              {settings.llm.provider === 'openai' && (
                <>
                  <Input
                    label="OpenAI API Key"
                    value={settings.llm.openai.apiKey}
                    onChange={v => update('llm.openai.apiKey', v)}
                    type="password"
                    placeholder="sk-..."
                  />
                  <label className="block">
                    <span className="text-sm text-slate-400">Model</span>
                    <select
                      value={settings.llm.openai.model}
                      onChange={e => update('llm.openai.model', e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    >
                      <option value="gpt-4o">gpt-4o</option>
                      <option value="gpt-4o-mini">gpt-4o-mini</option>
                      <option value="gpt-4-turbo">gpt-4-turbo</option>
                    </select>
                  </label>
                </>
              )}

              {settings.llm.provider === 'gemini' && (
                <>
                  <Input
                    label="Google API Key"
                    value={settings.llm.gemini.apiKey}
                    onChange={v => update('llm.gemini.apiKey', v)}
                    type="password"
                    placeholder="AIza..."
                  />
                  <label className="block">
                    <span className="text-sm text-slate-400">Model</span>
                    <select
                      value={settings.llm.gemini.model}
                      onChange={e => update('llm.gemini.model', e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    >
                      <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                      <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                    </select>
                  </label>
                </>
              )}

              {settings.llm.provider === 'deepseek' && (
                <>
                  <Input
                    label="DeepSeek API Key"
                    value={settings.llm.deepseek.apiKey}
                    onChange={v => update('llm.deepseek.apiKey', v)}
                    type="password"
                    placeholder="sk-..."
                  />
                  <label className="block">
                    <span className="text-sm text-slate-400">Model</span>
                    <select
                      value={settings.llm.deepseek.model}
                      onChange={e => update('llm.deepseek.model', e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    >
                      <option value="deepseek-chat">deepseek-chat (V3)</option>
                      <option value="deepseek-reasoner">deepseek-reasoner (R1)</option>
                    </select>
                  </label>
                  <p className="text-xs text-slate-500">Get your API key at platform.deepseek.com</p>
                </>
              )}
            </div>

            {/* Test button */}
            <div className="space-y-3">
              <button
                onClick={testLLM}
                disabled={testing}
                className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white rounded-lg text-sm transition-colors"
              >
                {testing ? (
                  <>
                    <span className="w-3.5 h-3.5 border border-slate-400 border-t-white rounded-full animate-spin" />
                    {testStep || 'Testing...'}
                  </>
                ) : '🔌 Test Connection'}
              </button>

              {testResult && (
                <div className={`rounded-xl border text-xs overflow-hidden ${
                  testResult.success
                    ? 'border-green-500/30 bg-green-500/5'
                    : 'border-red-500/30 bg-red-500/5'
                }`}>
                  {/* Status row */}
                  <div className={`flex items-center gap-2 px-4 py-2.5 border-b ${
                    testResult.success ? 'border-green-500/20' : 'border-red-500/20'
                  }`}>
                    <span className={testResult.success ? 'text-green-400' : 'text-red-400'}>
                      {testResult.success ? '✓' : '✗'}
                    </span>
                    <span className={`font-medium ${testResult.success ? 'text-green-300' : 'text-red-300'}`}>
                      {testResult.message}
                    </span>
                    {testResult.latencyMs != null && (
                      <span className="ml-auto text-slate-600">{testResult.latencyMs}ms</span>
                    )}
                  </div>

                  {/* Request block */}
                  {testResult.request && Object.keys(testResult.request).length > 0 && (
                    <div className="px-4 py-2.5 border-b border-slate-700/50">
                      <div className="text-slate-500 uppercase tracking-wider text-xs mb-1.5 font-semibold">Request</div>
                      <pre className="text-slate-300 font-mono text-xs whitespace-pre-wrap break-all">
                        {JSON.stringify(testResult.request, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Response block */}
                  {testResult.response && Object.keys(testResult.response).length > 0 && (
                    <div className="px-4 py-2.5">
                      <div className="text-slate-500 uppercase tracking-wider text-xs mb-1.5 font-semibold">Response</div>
                      <pre className="text-slate-300 font-mono text-xs whitespace-pre-wrap break-all">
                        {JSON.stringify(testResult.response, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'search' && (
          <div className="space-y-6 max-w-2xl">
            <SectionTitle>Search Criteria</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Input
                label="Job Title(s)"
                value={settings.search.titles}
                onChange={v => update('search.titles', v)}
                placeholder="Software Engineer, Frontend Developer"
              />
              <Input
                label="Location"
                value={settings.search.location}
                onChange={v => update('search.location', v)}
                placeholder="Kuala Lumpur, Remote"
              />
              <Input
                label="Min Salary (optional)"
                value={settings.search.minSalary}
                onChange={v => update('search.minSalary', Number(v))}
                type="number"
                min={0}
              />
            </div>

            <SectionTitle>Match Threshold</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-400">Min match score</span>
                <span className="text-white font-medium">{settings.search.minMatchScore}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.search.minMatchScore}
                onChange={e => update('search.minMatchScore', Number(e.target.value))}
                className="w-full accent-blue-500"
              />
              <div className="flex justify-between text-xs text-slate-600 mt-1">
                <span>0%</span><span>100%</span>
              </div>
            </div>

            <SectionTitle>Platforms</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-3">
              {(Object.entries(settings.search.platforms) as [string, boolean][]).map(([platform, enabled]) => (
                <Toggle
                  key={platform}
                  label={platform.charAt(0).toUpperCase() + platform.slice(1)}
                  checked={enabled}
                  onChange={v => update(`search.platforms.${platform}`, v)}
                />
              ))}
            </div>

            <SectionTitle>Scraping</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Input
                label="Results per platform"
                value={settings.search.resultsPerPlatform}
                onChange={v => update('search.resultsPerPlatform', Number(v))}
                type="number"
                min={5}
                max={100}
              />
              <Input
                label="Scrape every (hours)"
                value={settings.search.scrapeEveryHours}
                onChange={v => update('search.scrapeEveryHours', Number(v))}
                type="number"
                min={1}
                max={168}
              />
            </div>
          </div>
        )}

        {tab === 'email' && (
          <div className="space-y-6 max-w-2xl">
            <SectionTitle>Email Settings</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Toggle
                label="Enable email applications"
                checked={settings.email.enabled}
                onChange={v => update('email.enabled', v)}
              />
              <Input
                label="Your email address"
                value={settings.email.address}
                onChange={v => update('email.address', v)}
                type="email"
                placeholder="you@gmail.com"
              />
              <Input
                label="App password"
                value={settings.email.appPassword}
                onChange={v => update('email.appPassword', v)}
                type="password"
                placeholder="Gmail app password"
              />
              <Input
                label="SMTP host"
                value={settings.email.smtpHost}
                onChange={v => update('email.smtpHost', v)}
                placeholder="smtp.gmail.com"
              />
              <Input
                label="SMTP port"
                value={settings.email.smtpPort}
                onChange={v => update('email.smtpPort', Number(v))}
                type="number"
                min={1}
                max={65535}
              />
            </div>

            <SectionTitle>Automation</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Toggle
                label="Auto-apply mode"
                checked={settings.email.autoApply}
                onChange={v => update('email.autoApply', v)}
                description="If OFF, each job requires manual approval before submitting"
              />
              <Toggle
                label="Dry run mode"
                checked={settings.email.dryRun}
                onChange={v => update('email.dryRun', v)}
                description="Fills forms but never clicks Submit — safe for testing"
              />
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <div className="space-y-6 max-w-2xl">
            <SectionTitle>Personal Details</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Input
                label="Full name"
                value={settings.profile.name}
                onChange={v => update('profile.name', v)}
                placeholder="Jane Smith"
              />
              <Input
                label="Phone"
                value={settings.profile.phone}
                onChange={v => update('profile.phone', v)}
                placeholder="+60 12 345 6789"
                type="tel"
              />
              <Input
                label="Location"
                value={settings.profile.location}
                onChange={v => update('profile.location', v)}
                placeholder="Kuala Lumpur, Malaysia"
              />
            </div>

            <SectionTitle>Online Presence</SectionTitle>
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 space-y-4">
              <Input
                label="LinkedIn URL"
                value={settings.profile.linkedin}
                onChange={v => update('profile.linkedin', v)}
                placeholder="https://linkedin.com/in/yourname"
              />
              <Input
                label="GitHub URL"
                value={settings.profile.github}
                onChange={v => update('profile.github', v)}
                placeholder="https://github.com/yourname"
              />
              <Input
                label="Portfolio URL"
                value={settings.profile.portfolio}
                onChange={v => update('profile.portfolio', v)}
                placeholder="https://yoursite.com"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
