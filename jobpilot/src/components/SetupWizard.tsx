import { useState, useCallback } from 'react'

interface Props {
  onComplete: () => void
}

type Provider = 'ollama' | 'claude' | 'openai' | 'gemini' | 'deepseek'

export default function SetupWizard({ onComplete }: Props) {
  const [step, setStep] = useState(1)
  const [provider, setProvider] = useState<Provider>('ollama')
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
  const [ollamaModel, setOllamaModel] = useState('llama3.2')
  const [apiKey, setApiKey] = useState('')
  const [claudeModel, setClaudeModel] = useState('claude-sonnet-4-20250514')
  const [openaiModel, setOpenaiModel] = useState('gpt-4o')
  const [geminiModel, setGeminiModel] = useState('gemini-2.0-flash')
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [resumeText, setResumeText] = useState('')
  const [resumeTab, setResumeTab] = useState<'upload' | 'paste'>('paste')
  const [jobTitles, setJobTitles] = useState('Software Engineer')
  const [location, setLocation] = useState('')
  const [linkedin, setLinkedin] = useState(true)
  const [indeed, setIndeed] = useState(true)

  const saveStep1 = async () => {
    await window.api.setSetting('llm.provider', provider)
    if (provider === 'ollama') {
      await window.api.setSetting('llm.ollama.baseUrl', ollamaUrl)
      await window.api.setSetting('llm.ollama.model', ollamaModel)
    } else if (provider === 'claude') {
      await window.api.setSetting('llm.claude.apiKey', apiKey)
      await window.api.setSetting('llm.claude.model', claudeModel)
    } else if (provider === 'openai') {
      await window.api.setSetting('llm.openai.apiKey', apiKey)
      await window.api.setSetting('llm.openai.model', openaiModel)
    } else if (provider === 'gemini') {
      await window.api.setSetting('llm.gemini.apiKey', apiKey)
      await window.api.setSetting('llm.gemini.model', geminiModel)
    } else if (provider === 'deepseek') {
      await window.api.setSetting('llm.deepseek.apiKey', apiKey)
      await window.api.setSetting('llm.deepseek.model', 'deepseek-chat')
    }
  }

  const testConnection = async () => {
    setTesting(true)
    setTestResult(null)
    await saveStep1()
    const result = await window.api.testLLM()
    setTestResult(result)
    setTesting(false)
  }

  const handleFinish = async () => {
    await window.api.setSetting('search.titles', jobTitles)
    await window.api.setSetting('search.location', location)
    await window.api.setSetting('search.platforms', { linkedin, indeed, glassdoor: false, seek: false, jobstreet: false })
    if (resumeText) await window.api.saveResumeText(resumeText)
    onComplete()
  }

  const handlePDFDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file || !file.name.endsWith('.pdf')) return
    const result = await window.api.parseResumePDF((file as any).path)
    if (result.success && result.text) setResumeText(result.text)
  }

  return (
    <div className="h-screen bg-slate-950 flex items-center justify-center p-8">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🎯</div>
          <h1 className="text-3xl font-bold text-white">Welcome to JobPilot</h1>
          <p className="text-slate-400 mt-2">Let's set up your job hunting agent in 3 steps</p>
        </div>

        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {[1, 2, 3].map(n => (
            <div
              key={n}
              className={`flex-1 h-2 rounded-full transition-colors ${
                n <= step ? 'bg-blue-600' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Card */}
        <div className="bg-slate-800 rounded-2xl p-8 border border-slate-700">
          {step === 1 && (
            <div>
              <h2 className="text-xl font-semibold mb-6">Step 1 — Choose AI Provider</h2>

              {/* Provider selector */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                {(['ollama', 'claude', 'openai', 'gemini', 'deepseek'] as Provider[]).map(p => (
                  <button
                    key={p}
                    onClick={() => { setProvider(p); setApiKey(''); setTestResult(null) }}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      provider === p
                        ? 'border-blue-500 bg-blue-500/10 text-white'
                        : 'border-slate-600 bg-slate-700/50 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-medium capitalize">
                      {p === 'ollama' ? '🦙 Ollama (Local)' : p === 'claude' ? '🤖 Claude' : p === 'openai' ? '🧠 OpenAI' : p === 'gemini' ? '💎 Gemini' : '🐋 DeepSeek'}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {p === 'ollama' ? 'Free, runs locally' : p === 'claude' ? 'Anthropic API' : p === 'openai' ? 'OpenAI API' : p === 'gemini' ? 'Google AI API' : 'DeepSeek API'}
                    </div>
                  </button>
                ))}
              </div>

              {/* Provider config */}
              {provider === 'ollama' && (
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-sm text-slate-400">Ollama Base URL</span>
                    <input
                      type="text"
                      value={ollamaUrl}
                      onChange={e => setOllamaUrl(e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-slate-400">Model Name</span>
                    <input
                      type="text"
                      value={ollamaModel}
                      onChange={e => setOllamaModel(e.target.value)}
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                    />
                  </label>
                </div>
              )}

              {(provider === 'claude' || provider === 'openai' || provider === 'gemini' || provider === 'deepseek') && (
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-sm text-slate-400">API Key</span>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      placeholder="Enter your API key..."
                      className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                    />
                  </label>
                  {provider === 'claude' && (
                    <label className="block">
                      <span className="text-sm text-slate-400">Model</span>
                      <select
                        value={claudeModel}
                        onChange={e => setClaudeModel(e.target.value)}
                        className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="claude-sonnet-4-20250514">claude-sonnet-4-20250514</option>
                        <option value="claude-haiku-4-5-20251001">claude-haiku-4-5-20251001</option>
                        <option value="claude-opus-4-6">claude-opus-4-6</option>
                      </select>
                    </label>
                  )}
                  {provider === 'openai' && (
                    <label className="block">
                      <span className="text-sm text-slate-400">Model</span>
                      <select
                        value={openaiModel}
                        onChange={e => setOpenaiModel(e.target.value)}
                        className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="gpt-4o">gpt-4o</option>
                        <option value="gpt-4o-mini">gpt-4o-mini</option>
                        <option value="gpt-4-turbo">gpt-4-turbo</option>
                      </select>
                    </label>
                  )}
                  {provider === 'gemini' && (
                    <label className="block">
                      <span className="text-sm text-slate-400">Model</span>
                      <select
                        value={geminiModel}
                        onChange={e => setGeminiModel(e.target.value)}
                        className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                        <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                      </select>
                    </label>
                  )}
                </div>
              )}

              {/* Test connection */}
              <button
                onClick={testConnection}
                disabled={testing}
                className="mt-4 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm disabled:opacity-50 transition-colors"
              >
                {testing ? 'Testing...' : 'Test Connection'}
              </button>

              {testResult && (
                <div className={`mt-3 text-sm px-3 py-2 rounded-lg ${testResult.success ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  {testResult.success ? '✓ ' : '✗ '}{testResult.message}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-xl font-semibold mb-6">Step 2 — Add Your Resume</h2>

              <div className="flex gap-2 mb-4">
                {(['paste', 'upload'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setResumeTab(tab)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      resumeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab === 'paste' ? '✏️ Paste Text' : '📁 Upload PDF'}
                  </button>
                ))}
              </div>

              {resumeTab === 'paste' && (
                <textarea
                  value={resumeText}
                  onChange={e => setResumeText(e.target.value)}
                  placeholder="Paste your resume text here..."
                  className="w-full h-64 bg-slate-700 border border-slate-600 rounded-xl p-4 text-white text-sm font-mono resize-none focus:outline-none focus:border-blue-500"
                />
              )}

              {resumeTab === 'upload' && (
                <div
                  onDrop={handlePDFDrop}
                  onDragOver={e => e.preventDefault()}
                  className="h-48 border-2 border-dashed border-slate-600 rounded-xl flex flex-col items-center justify-center text-slate-400 hover:border-blue-500 hover:text-slate-300 transition-colors cursor-pointer"
                >
                  <div className="text-4xl mb-2">📄</div>
                  <div>Drop PDF here</div>
                  {resumeText && <div className="mt-2 text-green-400 text-sm">✓ Resume loaded ({resumeText.length} chars)</div>}
                </div>
              )}

              {resumeText && (
                <div className="mt-2 text-xs text-slate-500">{resumeText.split(/\s+/).length} words · {resumeText.length} characters</div>
              )}
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-xl font-semibold mb-6">Step 3 — Job Search Preferences</h2>

              <div className="space-y-4">
                <label className="block">
                  <span className="text-sm text-slate-400">Job Title(s) <span className="text-slate-600">(comma separated)</span></span>
                  <input
                    type="text"
                    value={jobTitles}
                    onChange={e => setJobTitles(e.target.value)}
                    placeholder="Software Engineer, Frontend Developer"
                    className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block">
                  <span className="text-sm text-slate-400">Location</span>
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder="Kuala Lumpur, Remote"
                    className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </label>

                <div>
                  <span className="text-sm text-slate-400">Platforms to search</span>
                  <div className="mt-2 flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={linkedin} onChange={e => setLinkedin(e.target.checked)} className="accent-blue-500" />
                      <span className="text-sm text-slate-300">LinkedIn</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={indeed} onChange={e => setIndeed(e.target.checked)} className="accent-blue-500" />
                      <span className="text-sm text-slate-300">Indeed</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation buttons */}
        <div className="flex justify-between mt-6">
          <button
            onClick={() => setStep(s => s - 1)}
            disabled={step === 1}
            className="px-6 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl disabled:opacity-30 transition-colors"
          >
            Back
          </button>

          {step < 3 ? (
            <button
              onClick={async () => {
                if (step === 1) await saveStep1()
                if (step === 2 && resumeText) await window.api.saveResumeText(resumeText)
                setStep(s => s + 1)
              }}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-colors"
            >
              Next →
            </button>
          ) : (
            <button
              onClick={handleFinish}
              className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white rounded-xl font-medium transition-colors"
            >
              🚀 Launch JobPilot
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
