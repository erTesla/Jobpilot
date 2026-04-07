import { useState, useEffect, useRef } from 'react'

interface Props {
  platform: string
  onSubmit: (code: string) => void
  onCancel: () => void
}

export default function TwoFAModal({ platform, onSubmit, onCancel }: Props) {
  const [code, setCode] = useState('')
  const [timeLeft, setTimeLeft] = useState(60)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (timeLeft <= 0) return
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000)
    return () => clearInterval(timer)
  }, [timeLeft])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(val)
    if (val.length === 6) {
      onSubmit(val)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 w-full max-w-sm shadow-2xl">
        <div className="text-center">
          <div className="text-4xl mb-4">🔐</div>
          <h2 className="text-xl font-bold text-white">2FA Required</h2>
          <p className="text-slate-400 text-sm mt-1 capitalize">{platform}</p>
        </div>

        <p className="text-slate-300 text-sm text-center mt-4 leading-relaxed">
          A two-factor authentication code has been requested. Check your authenticator app or SMS and enter the code below.
        </p>

        <div className="mt-6">
          <input
            ref={inputRef}
            type="tel"
            value={code}
            onChange={handleChange}
            maxLength={6}
            placeholder="000000"
            className="w-full text-center text-4xl font-mono tracking-widest bg-slate-700 border-2 border-slate-600 focus:border-blue-500 rounded-xl px-4 py-4 text-white focus:outline-none transition-colors"
          />
        </div>

        <div className="mt-4 text-center">
          <span className={`text-2xl font-mono font-bold ${timeLeft <= 10 ? 'text-red-400' : 'text-slate-400'}`}>
            {timeLeft}s
          </span>
          <div className="text-xs text-slate-500 mt-1">remaining</div>
        </div>

        {timeLeft > 0 ? (
          <div className="mt-6 h-1 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-1000"
              style={{ width: `${(timeLeft / 60) * 100}%` }}
            />
          </div>
        ) : (
          <div className="mt-4 text-center text-red-400 text-sm">Code expired</div>
        )}

        <div className="mt-6 text-center">
          <button
            onClick={onCancel}
            className="text-slate-500 hover:text-slate-300 text-sm underline transition-colors"
          >
            Cancel this job
          </button>
        </div>
      </div>
    </div>
  )
}
