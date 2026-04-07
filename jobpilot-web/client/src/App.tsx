import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import Dashboard from './pages/Dashboard'
import Jobs from './pages/Jobs'
import Apply from './pages/Apply'
import Resume from './pages/Resume'
import Settings from './pages/Settings'
import SetupWizard from './components/SetupWizard'
import { api } from './api'
import type { AppSettings } from './types'

const NAV_ITEMS = [
  { path: '/', icon: '🏠', label: 'Dashboard' },
  { path: '/jobs', icon: '💼', label: 'Jobs' },
  { path: '/apply', icon: '▶️', label: 'Apply' },
  { path: '/resume', icon: '📄', label: 'Resume' },
  { path: '/settings', icon: '⚙️', label: 'Settings' },
]

function Sidebar() {
  return (
    <aside className="w-14 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-4 gap-1 flex-shrink-0">
      <div className="mb-4 text-blue-500 text-2xl" title="JobPilot">🎯</div>
      {NAV_ITEMS.map(item => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/'}
          title={item.label}
          className={({ isActive }) =>
            `w-10 h-10 rounded-lg flex items-center justify-center text-xl transition-colors ${
              isActive
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`
          }
        >
          {item.icon}
        </NavLink>
      ))}
    </aside>
  )
}

export default function App() {
  const [showWizard, setShowWizard] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getSettings().then((settings: AppSettings) => {
      if (!settings.app.setupComplete) {
        setShowWizard(true)
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900">
        <div className="text-slate-400 animate-pulse">Loading JobPilot...</div>
      </div>
    )
  }

  if (showWizard) {
    return (
      <SetupWizard onComplete={() => {
        api.setSetting('app.setupComplete', true)
        setShowWizard(false)
      }} />
    )
  }

  return (
    <BrowserRouter>
      <div className="h-screen flex bg-slate-900 text-slate-100 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/apply" element={<Apply />} />
            <Route path="/resume" element={<Resume />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
