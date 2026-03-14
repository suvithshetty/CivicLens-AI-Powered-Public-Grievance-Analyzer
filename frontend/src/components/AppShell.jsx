import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import ChatBot from './ChatBot.jsx'

const API_BASE = '/api'

function Item({ to, children, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive
            ? 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white'
            : 'text-black hover:bg-slate-100 hover:text-black dark:text-white dark:hover:bg-slate-700 dark:hover:text-white'
        }`
      }
    >
      {children}
    </NavLink>
  )
}

export default function AppShell() {
  const { user, logout, fetchWithCreds } = useAuth()
  const { dark, toggle: toggleTheme } = useTheme()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)

  const loadNotifications = async () => {
    try {
      const res = await fetchWithCreds(`${API_BASE}/notifications?limit=20`)
      const data = await res.json()
      if (res.ok) {
        setNotifications(data.notifications || [])
        setUnreadCount(data.unreadCount || 0)
      }
    } catch {}
  }

  useEffect(() => {
    loadNotifications()
    const t = setInterval(loadNotifications, 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    function close(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    if (notifOpen) document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [notifOpen])

  const markRead = async (id) => {
    try {
      await fetchWithCreds(`${API_BASE}/notifications/${id}/read`, { method: 'PATCH' })
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)))
      setUnreadCount((c) => Math.max(0, c - 1))
    } catch {}
  }

  const markAllRead = async () => {
    try {
      await fetchWithCreds(`${API_BASE}/notifications/read-all`, { method: 'PATCH' })
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch {}
  }

  return (
    <div className="min-h-screen bg-slate-50 text-black dark:bg-slate-900 dark:text-white">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              CL
            </div>
            <div>
              <p className="text-sm font-semibold text-black dark:text-white">Civic Grievance Portal</p>
              <p className="text-xs text-black/70 dark:text-white/80 truncate max-w-[180px]">{user?.email}</p>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            <Item to="/report">Report</Item>
            <Item to="/community">Community</Item>
            <Item to="/my-complaints">My complaints</Item>
            <Item to="/profile">Profile</Item>
            <Item to="/help">Help</Item>
            {user?.role === 'admin' && <Item to="/admin">Admin</Item>}
          </nav>

          <div className="flex items-center gap-3">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => { setNotifOpen((o) => !o); if (!notifOpen) loadNotifications(); }}
                className="relative rounded-lg p-2 text-black hover:bg-slate-100 dark:text-white dark:hover:bg-slate-700"
                title="Notifications"
              >
                <span className="inline-block w-5 h-5 text-lg">🔔</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-1 w-80 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:bg-slate-800 dark:border-slate-700">
                  <div className="flex items-center justify-between p-2 border-b dark:border-slate-700">
                    <span className="text-sm font-semibold text-black dark:text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <button type="button" onClick={markAllRead} className="text-xs text-blue-600">Mark all read</button>
                    )}
                  </div>
                  {notifications.length === 0 && <p className="p-3 text-xs text-black/70 dark:text-white/80">No notifications</p>}
                  {notifications.slice(0, 15).map((n) => (
                    <div
                      key={n._id}
                      className={`p-3 border-b dark:border-slate-700 ${n.read ? 'bg-slate-50/50 dark:bg-slate-800/50' : 'bg-blue-50/50 dark:bg-blue-900/20'}`}
                    >
                      {n.issue?._id ? (
                        <Link to={`/issue/${n.issue._id}`} onClick={() => { markRead(n._id); setNotifOpen(false); }} className="block">
                          <p className="text-xs font-medium text-black dark:text-white">{n.title}</p>
                          <p className="text-[11px] text-black/80 dark:text-white/80 line-clamp-2">{n.body}</p>
                        </Link>
                      ) : (
                        <div onClick={() => markRead(n._id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && markRead(n._id)}>
                          <p className="text-xs font-medium text-black dark:text-white">{n.title}</p>
                          <p className="text-[11px] text-black/80 dark:text-white/80">{n.body}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-black hover:bg-slate-100 dark:text-white dark:hover:bg-slate-700"
              title={dark ? 'Light mode' : 'Dark mode'}
            >
              {dark ? '☀️' : '🌙'}
            </button>
            {user?.role === 'admin' ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                Admin
              </span>
            ) : user?.role === 'worker' ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                Worker
              </span>
            ) : (
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                Citizen
              </span>
            )}
            <button
              onClick={logout}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-black hover:bg-slate-100 dark:border-slate-600 dark:text-white dark:hover:bg-slate-700"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 text-black dark:text-white">
        <Outlet />
      </main>
      <ChatBot />
    </div>
  )
}
