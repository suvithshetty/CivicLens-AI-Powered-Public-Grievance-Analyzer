import { Component } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import AppShell from './components/AppShell.jsx'
import { RequireAdmin, RequireAuth, RequireWorker, RequireCitizenOrAdmin } from './components/RequireAuth.jsx'
import Landing from './pages/Landing.jsx'
import Community from './pages/Community.jsx'
import MyComplaints from './pages/MyComplaints.jsx'
import Profile from './pages/Profile.jsx'
import Report from './pages/Report.jsx'
import Admin from './pages/Admin.jsx'
import Worker from './pages/Worker.jsx'
import WorkerPage from './pages/WorkerPage.jsx'
import IssueDetail from './pages/IssueDetail.jsx'
import Help from './pages/Help.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }
  componentDidCatch(error, errorInfo) {
    console.error('React Error:', error, errorInfo)
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 p-4">
          <div className="max-w-md rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-6">
            <h2 className="text-lg font-semibold text-red-900 dark:text-red-200">Something went wrong</h2>
            <p className="mt-2 text-sm text-red-700 dark:text-red-300">{this.state.error?.message || 'Unknown error'}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
            >
              Reload page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Profile and Admin/Report pages will be added next.
function Placeholder({ title, subtitle }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>
  )
}

function RootRoute() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-300 dark:border-slate-600 border-t-blue-600" />
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Loading…</p>
        </div>
      </div>
    )
  }
  if (user) return <Navigate to={user.role === 'worker' ? '/worker' : '/community'} replace />
  return <Landing />
}

function DefaultRedirect() {
  const { user } = useAuth()
  return <Navigate to={user?.role === 'worker' ? '/worker' : '/community'} replace />
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRoute />} />

            <Route element={<RequireAuth />}>
              {/* Worker: one route, no nested Outlet — WorkerPage = WorkerLayout + Worker (only Pending work & Work done) */}
              <Route path="/worker" element={<RequireWorker><WorkerPage /></RequireWorker>} />

              {/* Citizen / Admin: Report, Community, Profile, etc. Workers are redirected above. */}
              <Route path="/*" element={<RequireCitizenOrAdmin />}>
                <Route element={<AppShell />}>
                  <Route path="report" element={<Report />} />
                  <Route path="community" element={<Community />} />
                  <Route path="issue/:id" element={<IssueDetail />} />
                  <Route path="help" element={<Help />} />
                  <Route path="my-complaints" element={<MyComplaints />} />
                  <Route path="profile" element={<Profile />} />

                  <Route element={<RequireAdmin />}>
                    <Route path="admin" element={<Admin />} />
                  </Route>

                  <Route path="*" element={<DefaultRedirect />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
