import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Stats, RecentApplication } from '../types'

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

function StatCard({ icon, value, label, color }: { icon: string; value: number; label: string; color: string }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-3xl font-bold text-white">{value.toLocaleString()}</div>
          <div className="text-slate-400 text-sm mt-1">{label}</div>
        </div>
        <div className={`text-3xl ${color}`}>{icon}</div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<Stats>({ total: 0, matched: 0, applied: 0, interviews: 0 })
  const [recent, setRecent] = useState<RecentApplication[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const [s, r] = await Promise.all([
      window.api.getStats(),
      window.api.getRecentApplications(),
    ])
    setStats(s)
    setRecent(r)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  return (
    <div className="h-full flex flex-col p-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">Your job hunting overview</p>
        </div>
        <button
          onClick={() => navigate('/apply')}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
        >
          ▶ Run Agent Now
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4 flex-shrink-0 mb-6">
        <StatCard icon="🔍" value={stats.total} label="Total Scraped" color="text-slate-400" />
        <StatCard icon="⭐" value={stats.matched} label="Matched" color="text-blue-400" />
        <StatCard icon="📬" value={stats.applied} label="Applied" color="text-green-400" />
        <StatCard icon="🎯" value={stats.interviews} label="Interviews" color="text-purple-400" />
      </div>

      {/* Recent applications */}
      <div className="flex-1 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden min-h-0">
        <div className="px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-white">Recent Applications</h2>
        </div>
        {loading ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3 text-slate-500">
            <div className="w-5 h-5 border-2 border-slate-600 border-t-blue-500 rounded-full animate-spin" />
            <span className="text-sm">Loading recent applications...</span>
          </div>
        ) : recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-500">
            <div className="text-4xl mb-2">📭</div>
            <div>No applications yet</div>
            <button onClick={() => navigate('/apply')} className="mt-3 text-blue-400 hover:text-blue-300 text-sm underline">
              Start applying →
            </button>
          </div>
        ) : (
          <div className="overflow-y-auto h-full scrollbar-thin">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-800/90 backdrop-blur-sm">
                <tr className="text-slate-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-3 text-left">Company</th>
                  <th className="px-6 py-3 text-left">Role</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Match %</th>
                  <th className="px-6 py-3 text-left">Applied</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((app, i) => (
                  <tr key={i} className="border-t border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-3 font-medium text-white">{app.company}</td>
                    <td className="px-6 py-3 text-slate-300">{app.title}</td>
                    <td className="px-6 py-3"><StatusBadge status={app.status} /></td>
                    <td className="px-6 py-3 text-slate-300">
                      {app.match_score != null ? `${Math.round(app.match_score * 100)}%` : '—'}
                    </td>
                    <td className="px-6 py-3 text-slate-500">
                      {app.applied_at ? new Date(app.applied_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
