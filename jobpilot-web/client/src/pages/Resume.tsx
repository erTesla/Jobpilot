import { useState, useEffect, useCallback, useRef } from 'react'
import { api } from '../api'

export default function Resume() {
  const [tab, setTab] = useState<'paste' | 'upload'>('paste')
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saveTimer, setSaveTimer] = useState<ReturnType<typeof setTimeout> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api.getResumeText().then((t: string) => {
      if (t) { setText(t); setSaved(true) }
    })
  }, [])

  const save = useCallback((val: string) => {
    api.saveResumeText(val).then(() => setSaved(true))
  }, [])

  const handleTextChange = (val: string) => {
    setText(val)
    setSaved(false)
    if (saveTimer) clearTimeout(saveTimer)
    setSaveTimer(setTimeout(() => save(val), 800))
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('Please select a PDF file')
      return
    }
    setUploading(true)
    const result = await api.uploadResumePDF(file)
    setUploading(false)
    if (result.success && result.text) {
      setText(result.text)
      setSaved(true)
    } else {
      alert(`Failed to parse PDF: ${result.error}`)
    }
    // Reset input so the same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0

  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex items-center justify-between mb-6 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white">Resume</h1>
          <p className="text-slate-400 text-sm mt-1">Your resume is used for job matching and cover letter generation</p>
        </div>
        {saved && text && (
          <span className="px-3 py-1 bg-green-500/10 text-green-400 text-sm rounded-full border border-green-500/20">
            ✓ Resume saved
          </span>
        )}
      </div>

      <div className="flex gap-2 mb-4 flex-shrink-0">
        {(['paste', 'upload'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700'
            }`}
          >
            {t === 'paste' ? '✏️ Paste Text' : '📁 Upload PDF'}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        {tab === 'paste' && (
          <textarea
            value={text}
            onChange={e => handleTextChange(e.target.value)}
            placeholder="Paste your resume text here... Include your name, contact info, work experience, skills, and education."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl p-4 text-slate-200 text-sm font-mono leading-relaxed resize-none focus:outline-none focus:border-blue-500 scrollbar-thin"
          />
        )}

        {tab === 'upload' && (
          <div className="flex flex-col gap-4 flex-1 min-h-0">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-600 rounded-xl flex flex-col items-center justify-center min-h-[200px] flex-shrink-0 transition-all hover:border-blue-500 hover:bg-blue-500/5 cursor-pointer text-slate-500 hover:text-slate-300"
            >
              {uploading ? (
                <div className="animate-pulse text-blue-400">Parsing PDF...</div>
              ) : (
                <>
                  <div className="text-5xl mb-3">📄</div>
                  <div className="font-medium">Click to select your resume PDF</div>
                  <div className="text-sm mt-1 text-slate-600">PDF files only</div>
                </>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {text && (
              <div className="flex-1 bg-slate-800 border border-slate-700 rounded-xl p-4 overflow-y-auto scrollbar-thin min-h-0">
                <div className="text-xs text-slate-500 mb-2">Preview (extracted text):</div>
                <pre className="text-slate-300 text-xs whitespace-pre-wrap leading-relaxed font-mono">{text}</pre>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-4 mt-3 flex-shrink-0 text-xs text-slate-600">
          <span>{wordCount.toLocaleString()} words</span>
          <span>{text.length.toLocaleString()} characters</span>
          {!saved && text && <span className="text-yellow-600">Saving...</span>}
        </div>
      </div>
    </div>
  )
}
