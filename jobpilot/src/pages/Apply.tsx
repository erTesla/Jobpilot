import { useEffect, useState, useRef, useCallback } from 'react'
import type { Job, LogMessage, JobCompleteEvent, JobStartEvent } from '../types'
import TwoFAModal from '../components/TwoFAModal'

const LOG_CONFIG: Record<string, { icon: string; className: string }> = {
  info:    { icon: '·',  className: 'text-slate-400' },
  action:  { icon: '→',  className: 'text-blue-400' },
  success: { icon: '✓',  className: 'text-green-400' },
  error:   { icon: '✗',  className: 'text-red-400' },
  warn:    { icon: '⚠',  className: 'text-yellow-400' },
  status:  { icon: '━',  className: 'text-purple-300 font-semibold' },
}

function LogLine({ msg }: { msg: LogMessage }) {
  const cfg = LOG_CONFIG[msg.level] ?? LOG_CONFIG.info
  return (
    <div className={`flex gap-2 items-baseline text-xs leading-relaxed ${cfg.className}`}>
      <span className="text-slate-600 flex-shrink-0 tabular-nums font-mono">
        {new Date(msg.timestamp).toLocaleTimeString('en-US', { hour12: false })}
      </span>
      <span className="flex-shrink-0 font-mono w-3 text-center">{cfg.icon}</span>
      <span className="font-mono">{msg.message}</span>
    </div>
  )
}

type QueueItemStatus = 'idle' | 'waiting' | 'active' | 'done' | 'failed'

function QueueStatusIcon({ status }: { status: QueueItemStatus }) {
  if (status === 'active')   return <span className="w-3 h-3 rounded-full bg-blue-400 animate-pulse block" />
  if (status === 'done')     return <span className="text-green-400 text-xs">✓</span>
  if (status === 'failed')   return <span className="text-red-400 text-xs">✗</span>
  if (status === 'waiting')  return <span className="text-slate-600 text-xs">○</span>
  return null
}

export default function Apply() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [logs, setLogs] = useState<LogMessage[]>([])
  const [applying, setApplying] = useState(false)
  const [twoFAPlatform, setTwoFAPlatform] = useState<string | null>(null)
  const [currentJob, setCurrentJob] = useState<JobStartEvent | null>(null)
  const [progress, setProgress] = useState({ done: 0, failed: 0, total: 0 })
  const [queueStatus, setQueueStatus] = useState<Record<number, QueueItemStatus>>({})
  const logEndRef = useRef<HTMLDivElement>(null)
  const autoScroll = useRef(true)

  const addLog = useCallback((msg: LogMessage) => {
    setLogs(prev => [...prev.slice(-2000), msg])
  }, [])

  useEffect(() => {
    window.api.getAllJobs({ status: 'matched' }).then(setJobs)

    const offLog = window.api.onLog(addLog)

    const off2FA = window.api.on2FARequired((platform: string) => {
      setTwoFAPlatform(platform)
      addLog({ level: 'warn', message: `⚠ 2FA required on ${platform} — check the dialog`, timestamp: new Date().toISOString() })
    })

    const offStart = window.api.onJobStart((evt: JobStartEvent) => {
      setCurrentJob(evt)
      setQueueStatus(prev => ({ ...prev, [evt.jobId]: 'active' }))
    })

    const offComplete = window.api.onJobComplete((result: JobCompleteEvent) => {
      setCurrentJob(null)
      setProgress(prev => result.success
        ? { ...prev, done: prev.done + 1 }
        : { ...prev, failed: prev.failed + 1 }
      )
      setQueueStatus(prev => ({ ...prev, [result.jobId]: result.success ? 'done' : 'failed' }))
    })

    return () => { offLog(); off2FA(); offStart(); offComplete() }
  }, [addLog])

  // Auto-scroll log to bottom
  useEffect(() => {
    if (autoScroll.current) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs])

  const handleStart = async () => {
    if (selected.size === 0) return
    const ids = Array.from(selected)
    setApplying(true)
    setLogs([])
    setCurrentJob(null)
    setProgress({ done: 0, failed: 0, total: ids.length })
    const init: Record<number, QueueItemStatus> = {}
    for (const id of ids) init[id] = 'waiting'
    setQueueStatus(init)
    autoScroll.current = true
    await window.api.startApplying(ids)
    setApplying(false)
    setCurrentJob(null)
    const updated = await window.api.getAllJobs({ status: 'matched' })
    setJobs(updated)
  }

  const handleStop = async () => {
    await window.api.stopApplying()
    addLog({ level: 'warn', message: 'Stop requested — finishing current job then halting', timestamp: new Date().toISOString() })
  }

  const handleSubmit2FA = async (code: string) => {
    await window.api.submit2FA(code)
    setTwoFAPlatform(null)
    addLog({ level: 'action', message: '2FA code submitted — resuming', timestamp: new Date().toISOString() })
  }

  const handleCancel2FA = async () => {
    await window.api.submit2FA('CANCEL')
    setTwoFAPlatform(null)
    addLog({ level: 'warn', message: '2FA cancelled — skipping this job', timestamp: new Date().toISOString() })
  }

  const toggleSelect = (id: number) => {
    if (applying) return
    setSelected(prev => {
      const s = new Set(prev)
      if (s.has(id)) s.delete(id); else s.add(id)
      return s
    })
  }

  const progressPct = progress.total > 0
    ? Math.round(((progress.done + progress.failed) / progress.total) * 100)
    : 0

  const sessionDone = !applying && logs.length > 0

  return (
    <div className="h-screen flex overflow-hidden">

      {/* ── Left panel: job queue ── */}
      <div className="w-72 flex-shrink-0 border-r border-slate-800 flex flex-col bg-slate-900">

        <div className="px-4 pt-4 pb-3 border-b border-slate-800 flex-shrink-0">
          <h2 className="font-semibold text-white text-sm">Job Queue</h2>
          <p className="text-slate-500 text-xs mt-0.5">{jobs.length} matched jobs ready</p>
          {!applying && (
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setSelected(new Set(jobs.map(j => j.id)))}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                Select all
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
              >
                Clear
              </button>
              <span className="text-xs text-slate-600 ml-auto">{selected.size} selected</span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
          {jobs.length === 0 ? (
            <div className="text-slate-600 text-xs text-center mt-12 px-4 leading-relaxed">
              No matched jobs yet.<br />
              Go to <span className="text-blue-400">Jobs</span> → Scrape Jobs first.
            </div>
          ) : (
            jobs.map(job => {
              const qs: QueueItemStatus = queueStatus[job.id] ?? 'idle'
              const isSelected = selected.has(job.id)
              return (
                <label
                  key={job.id}
                  className={`flex items-start gap-2.5 p-3 rounded-lg mb-1 transition-all ${
                    applying ? 'cursor-default' : 'cursor-pointer'
                  } ${
                    qs === 'active'  ? 'bg-blue-600/15 border border-blue-500/40' :
                    qs === 'done'    ? 'bg-green-600/10 border border-green-600/20 opacity-50' :
                    qs === 'failed'  ? 'bg-red-600/10 border border-red-600/20 opacity-50' :
                    qs === 'waiting' ? 'bg-slate-800/60 border border-slate-700/50' :
                    isSelected       ? 'bg-slate-800 border border-slate-700' :
                                       'hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  {/* Checkbox or runtime status icon */}
                  <div className="mt-0.5 flex-shrink-0 w-4 h-4 flex items-center justify-center">
                    {qs !== 'idle'
                      ? <QueueStatusIcon status={qs} />
                      : <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(job.id)}
                          className="accent-blue-500"
                          disabled={applying}
                        />
                    }
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-xs text-white truncate leading-snug">{job.title}</div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">{job.company}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="capitalize text-slate-600 text-xs">{job.platform ?? '—'}</span>
                      {job.match_score != null && (
                        <span className="text-blue-400 text-xs">{Math.round(job.match_score * 100)}% match</span>
                      )}
                    </div>
                  </div>
                </label>
              )
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-800 flex-shrink-0 space-y-2">
          {!applying ? (
            <button
              onClick={handleStart}
              disabled={selected.size === 0}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-medium text-sm transition-colors"
            >
              ▶ Start Applying ({selected.size})
            </button>
          ) : (
            <button
              onClick={handleStop}
              className="w-full py-2.5 bg-red-600/80 hover:bg-red-600 text-white rounded-xl font-medium text-sm transition-colors"
            >
              ⏹ Stop Agent
            </button>
          )}
        </div>
      </div>

      {/* ── Right panel: live activity ── */}
      <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden min-w-0">

        {/* Progress / status header */}
        <div className="flex-shrink-0 border-b border-slate-800 bg-slate-900/80">
          {applying && progress.total > 0 ? (
            <div className="px-5 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
                  <span className="text-sm font-medium text-white">Agent Running</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-green-400 font-medium">{progress.done} applied</span>
                  {progress.failed > 0 && <span className="text-red-400 font-medium">{progress.failed} failed</span>}
                  <span className="text-slate-500">{progress.total - progress.done - progress.failed} remaining</span>
                  <span className="text-slate-600">{progressPct}%</span>
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          ) : sessionDone ? (
            <div className="px-5 py-3 flex items-center gap-4">
              <span className="text-slate-400 text-sm">Session complete</span>
              <span className="text-green-400 text-sm font-medium">{progress.done} applied</span>
              {progress.failed > 0 && <span className="text-red-400 text-sm font-medium">{progress.failed} failed</span>}
            </div>
          ) : (
            <div className="px-5 py-3 text-slate-600 text-sm">
              Select jobs on the left, then click Start Applying
            </div>
          )}
        </div>

        {/* Currently processing card */}
        {currentJob && (
          <div className="flex-shrink-0 mx-4 mt-4">
            <div className="bg-blue-950/60 border border-blue-500/30 rounded-xl px-4 py-3 flex items-center gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-600/20 flex items-center justify-center">
                <span className="text-blue-400 text-base animate-pulse">▶</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-blue-400 text-xs font-semibold uppercase tracking-wider">
                  Processing {currentJob.index} / {currentJob.total}
                </div>
                <div className="text-white font-semibold text-sm truncate mt-0.5">{currentJob.title}</div>
                <div className="text-slate-400 text-xs mt-0.5">
                  {currentJob.company}
                  {currentJob.platform && <span className="ml-2 capitalize text-slate-600">· {currentJob.platform}</span>}
                </div>
              </div>
              {/* Mini step dots — purely decorative animation */}
              <div className="flex gap-1 flex-shrink-0">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Log output */}
        <div
          className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-px"
          onScroll={e => {
            const el = e.currentTarget
            const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40
            autoScroll.current = atBottom
          }}
        >
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="text-4xl mb-3 opacity-20">📋</div>
              <div className="text-slate-700 text-sm">Live agent logs will appear here</div>
              <div className="text-slate-800 text-xs mt-1">A browser window will also open so you can watch the agent work</div>
            </div>
          ) : (
            logs.map((msg, i) => <LogLine key={i} msg={msg} />)
          )}
          <div ref={logEndRef} />
        </div>
      </div>

      {twoFAPlatform && (
        <TwoFAModal
          platform={twoFAPlatform}
          onSubmit={handleSubmit2FA}
          onCancel={handleCancel2FA}
        />
      )}
    </div>
  )
}
