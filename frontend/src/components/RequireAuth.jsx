import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="text-center">
      <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-blue-600" />
      <p className="mt-3 text-sm text-slate-600">Loading…</p>
    </div>
  </div>
)

export function RequireAuth() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireAdmin() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/" replace />
  if (user.role !== 'admin') return <Navigate to="/community" replace />
  return <Outlet />
}

export function RequireWorker({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/" replace />
  if (user.role !== 'worker') return <Navigate to="/community" replace />
  return children || <Outlet />
}

/** Redirects workers to /worker; citizens/admins see the app (Report, Community, etc.) */
export function RequireCitizenOrAdmin() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/" replace />
  if (user.role === 'worker') return <Navigate to="/worker" replace />
  return <Outlet />
}

