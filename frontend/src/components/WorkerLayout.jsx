/**
 * Worker-only layout. No Report, Community, My complaints, Profile, Help.
 * Renders: Worker header (Worker + Log out) + children (the Worker page content).
 */
import { useAuth } from '../context/AuthContext.jsx'

export default function WorkerLayout({ children }) {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white">
              W
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Worker</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {children}
      </main>
    </div>
  )
}
