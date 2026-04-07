import { useEffect, useState, useCallback, Fragment } from 'react'
import { api } from '../api'
import type { Job, JobStatus, JobFilters } from '../types'

const STATUS_OPTIONS: JobStatus[] = ['scraped', 'matched', 'pending', 'applied', 'rejected', 'interview', 'offer']
const PLATFORM_OPTIONS = ['linkedin', 'indeed', 'glassdoor', 'seek', 'jobstreet']

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    scraped: 'bg-slate-700 text-slate-300',
    matched: 'bg-blue-500/20 text-blue-400',
    pending: 'bg-yellow-500/20 text-yellow-400',
    applied: 'bg-green-500/20 text-green-400',
    rejected: 'bg-red-500/20 text-red-400',
    interview: 'bg-purple-500/20 text-purple-400',
    offer: 'bg-emerald-500/20 text-emerald-400',
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${colors[status] || colors.scraped}`}>
      {status}
    </span>
  )
}

export default function Jobs() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [scraping, setScraping] = useState(false)
  const [scrapeStatus, setScrapeStatus] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<JobStatus | ''>('')
  const [platform, setPlatform] = useState('')
  const [minScore, setMinScore] = useState(0)

  const loadJobs = useCallback(async () => {
    setLoading(true)
    const f: JobFilters = {}
    if (keyword) f.keyword = keyword
    if (status) f.status = status as JobStatus
    if (platform) f.platform = platform
    if (minScore > 0) f.minScore = minScore
    const data = await api.getAllJobs(f)
    setJobs(data)
    setLoading(false)
  }, [keyword, status, platform, minScore])

  useEffect(() => { loadJobs() }, [loadJobs])

  // Listen for real-time scrape status updates
  useEffect(() => {
    const off = api.onScrapeStatus((msg: string) => {
      setScrapeStatus(msg)
      if (msg.startsWith('Done') || msg.startsWith('Error')) {
        setScraping(false)
        loadJobs()
        setTimeout(() => setScrapeStatus(''), 4000)
      }
    })
    return off
  }, [loadJobs])

  const handleScrape = async () => {
    setScraping(true)
    setScrapeStatus('Launching scraper...')
    await api.scrapeJobs()
    // Status updates come via WebSocket; scraping runs server-side
  }

  const handleStatusUpdate = async (id: number, newStatus: JobStatus) => {
    await api.updateJobStatus(id, newStatus)
    setJobs(prev => prev.map(j => j.id === id ? { ...j, status: newStatus } : j))
  }

  return (
    <div className="h-full flex flex-col p-6 overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white">Jobs</h1>
          <p className="text-slate-400 text-sm">
            {scrapeStatus
              ? <span className={scrapeStatus.startsWith('Done') ? 'text-green-400' : 'text-blue-400'}>{scrapeStatus}</span>
              : `${jobs.length} jobs in database`
            }
          </p>
        </div>
        <button
          onClick={handleScrape}
          disabled={scraping}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
        >
          {scraping
            ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Scraping...</>
            : '🔍 Scrape Jobs'
          }
        </button>
      </div>

      <div className="flex gap-3 mb-4 flex-shrink-0">
        <input
          type="text"
          placeholder="Search keyword..."
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
        />
        <select
          value={status}
          onChange={e => setStatus(e.target.value as JobStatus | '')}
          className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={platform}
          onChange={e => setPlatform(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
        >
          <option value="">All platforms</option>
          {PLATFORM_OPTIONS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-400 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
          <span>Min score:</span>
          <input
            type="number"
            min={0}
            max={100}
            value={minScore}
            onChange={e => setMinScore(Number(e.target.value))}
            className="w-12 bg-transparent text-white focus:outline-none"
          />
          <span>%</span>
        </label>
      </div>

      <div className="flex-1 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden min-h-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-500">
            <div className="w-5 h-5 border-2 border-slate-600 border-t-blue-500 rounded-full animate-spin" />
            <span className="text-sm">Loading jobs...</span>
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <div className="text-4xl mb-2">🔍</div>
            <div>No jobs found</div>
            <button onClick={handleScrape} className="mt-3 text-blue-400 hover:text-blue-300 text-sm underline">
              Scrape jobs now →
            </button>
          </div>
        ) : (
          <div className="overflow-y-auto h-full scrollbar-thin">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-800/95 backdrop-blur-sm z-10">
                <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700">
                  <th className="px-4 py-3 text-left">Title</th>
                  <th className="px-4 py-3 text-left">Company</th>
                  <th className="px-4 py-3 text-left">Location</th>
                  <th className="px-4 py-3 text-left">Platform</th>
                  <th className="px-4 py-3 text-left">Match</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Scraped</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(job => (
                  <Fragment key={job.id}>
                    <tr
                      className="border-t border-slate-700/50 hover:bg-slate-700/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-white truncate max-w-[160px]" title={job.title}>
                          {job.title}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300 truncate max-w-[120px]">{job.company}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs truncate max-w-[100px]">{job.location || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="capitalize text-xs text-slate-400">{job.platform || '—'}</span>
                      </td>
                      <td className="px-4 py-3">
                        {job.match_score != null ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-12 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-500 rounded-full"
                                style={{ width: `${Math.round(job.match_score * 100)}%` }}
                              />
                            </div>
                            <span className="text-xs text-slate-300">{Math.round(job.match_score * 100)}%</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={job.status} /></td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(job.date_scraped).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button
                            onClick={() => setExpandedId(expandedId === job.id ? null : job.id)}
                            className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded transition-colors"
                          >
                            {expandedId === job.id ? 'Hide' : 'JD'}
                          </button>
                          <button
                            onClick={() => handleStatusUpdate(job.id, 'applied')}
                            className="px-2 py-1 text-xs bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded transition-colors"
                          >
                            Apply
                          </button>
                          <button
                            onClick={() => handleStatusUpdate(job.id, 'rejected')}
                            className="px-2 py-1 text-xs bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded transition-colors"
                          >
                            Skip
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedId === job.id && (
                      <tr key={`${job.id}-expand`} className="bg-slate-700/20">
                        <td colSpan={8} className="px-6 py-4">
                          <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto scrollbar-thin">
                            {job.description || 'No description available.'}
                          </div>
                          {job.matched_skills && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {(JSON.parse(job.matched_skills) as string[]).map(skill => (
                                <span key={skill} className="px-2 py-0.5 bg-green-500/10 text-green-400 text-xs rounded-full">✓ {skill}</span>
                              ))}
                              {(JSON.parse(job.missing_skills || '[]') as string[]).map(skill => (
                                <span key={skill} className="px-2 py-0.5 bg-red-500/10 text-red-400 text-xs rounded-full">✗ {skill}</span>
                              ))}
                            </div>
                          )}
                          {job.url && (
                            <a
                              href={job.url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-3 inline-block text-blue-400 hover:text-blue-300 text-xs underline"
                            >
                              Open job posting ↗
                            </a>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
