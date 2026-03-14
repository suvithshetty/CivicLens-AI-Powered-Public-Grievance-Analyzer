import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { AREAS } from '../constants/areas.js'

function LoginSignup({ onClose }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('citizen') // citizen | worker
  const [area, setArea] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, signup } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (mode === 'signup' && role === 'worker' && !area.trim()) {
      setError('Please select your work area.')
      return
    }
    setLoading(true)
    try {
      if (mode === 'login') {
        const data = await login(email, password)
        onClose?.()
        const userRole = data?.user?.role
        navigate(userRole === 'worker' ? '/worker' : '/community', { replace: true })
      } else {
        const data = await signup(name.trim(), email, password, role === 'worker' ? role : 'citizen', role === 'worker' ? area.trim() : undefined)
        onClose?.()
        const userRole = data?.user?.role
        navigate(userRole === 'worker' ? '/worker' : '/community', { replace: true })
      }
    } catch (err) {
      setError(err.message || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm transition-opacity">
      <div className="w-full max-w-sm scale-100 rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-6 shadow-2xl transition-transform duration-200 ease-out">
        <h2 className="mb-1 text-xl font-semibold text-slate-900 dark:text-white">
          {mode === 'login' ? 'Welcome back' : 'Create account'}
        </h2>
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
          {mode === 'login' ? 'Log in as User or Worker with your email.' : 'Choose your role: report issues (User) or resolve issues in your area (Worker).'}
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">I am a</label>
                <div className="flex gap-2 rounded-lg border border-slate-200 dark:border-slate-600 p-1 bg-slate-50 dark:bg-slate-700/50">
                  <button
                    type="button"
                    onClick={() => { setRole('citizen'); setArea('') }}
                    className={`flex-1 rounded-md py-2 text-sm font-medium ${role === 'citizen' ? 'bg-white dark:bg-slate-600 shadow text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    User
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('worker')}
                    className={`flex-1 rounded-md py-2 text-sm font-medium ${role === 'worker' ? 'bg-white dark:bg-slate-600 shadow text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    Worker
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">User: report complaints. Worker: resolve issues in assigned area.</p>
              </div>
              <input
                type="text"
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                required
              />
              {role === 'worker' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Work area <span className="text-red-500">*</span></label>
                  <select value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" required>
                    <option value="">Select area</option>
                    {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              )}
            </>
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            required
            minLength={6}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md disabled:translate-y-0 disabled:opacity-50"
          >
            {loading ? '…' : mode === 'login' ? 'Log in' : 'Sign up'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
          className="mt-3 text-sm text-blue-600 hover:underline"
        >
          {mode === 'login' ? 'Create an account' : 'Already have an account? Log in'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 text-sm text-slate-500 hover:underline"
        >
          Close
        </button>
      </div>
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const [showAuth, setShowAuth] = useState(false)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/90 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3 lg:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-sky-500 text-sm font-semibold text-white shadow-sm">
              CL
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">CivicLens</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">Report issues. Rally support. Track resolution.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <nav className="hidden items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400 sm:flex">
              <span className="hover:text-slate-900 dark:hover:text-white">How it works</span>
              <span className="hover:text-slate-900 dark:hover:text-white">Community</span>
            </nav>
            {!user && (
              <button
                onClick={() => setShowAuth(true)}
                className="rounded-full border border-slate-200 bg-slate-900 px-4 py-1.5 text-xs font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-md"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/2 h-72 w-[46rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-200/70 via-sky-200/60 to-indigo-200/70 blur-3xl" />
        </div>

        <div className="mx-auto max-w-6xl px-6 py-10 sm:py-14 lg:py-20">
          <div className="grid items-start gap-10 lg:grid-cols-[1.2fr,1fr]">
            <section className="space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white shadow-sm">
                Civic reporting, made simple
              </span>
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl">
                A clearer way to report civic issues—and get them resolved.
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                Submit issues with location and optional photo evidence. Let the community support urgent reports, while admins
                track progress from pending to resolved.
              </p>

              {!user && (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    onClick={() => setShowAuth(true)}
                    className="rounded-full bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md"
                  >
                    Sign in to get started
                  </button>
                  <button
                    onClick={() => setShowAuth(true)}
                    className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-100 hover:shadow-md"
                  >
                    Browse community feed
                  </button>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Evidence-first</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Add a photo and location so issues are actionable.</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Community support</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Upvote to highlight urgent reports.</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Clear statuses</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Track progress from pending to resolved.</p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm backdrop-blur-sm lg:p-7">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">How it works</h3>
              <ol className="mt-4 space-y-4">
                <li className="flex gap-3">
                  <div className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
                    1
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Report an issue</p>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">Title, description, category, location, and optional photo.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <div className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
                    2
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Get community support</p>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">People can find your post and support urgent cases.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <div className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
                    3
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Track resolution</p>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">Admins update status so you can follow progress.</p>
                  </div>
                </li>
              </ol>

              <div className="mt-6 rounded-2xl bg-slate-50 dark:bg-slate-700/50 p-4 ring-1 ring-slate-200 dark:ring-slate-600">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Privacy-conscious auth</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Sign-in uses secure cookies (JWT) and role-based access.</p>
              </div>
            </section>
          </div>
        </div>
      </main>

      {showAuth && <LoginSignup onClose={() => setShowAuth(false)} />}
    </div>
  )
}
