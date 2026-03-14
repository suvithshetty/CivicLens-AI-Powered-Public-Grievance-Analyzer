import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const API_BASE = '/api'

export default function Profile() {
  const { user, fetchWithCreds, refreshMe } = useAuth()

  const [label, setLabel] = useState(user?.profileLocation?.label || '')
  const [lat, setLat] = useState(user?.profileLocation?.lat ?? '')
  const [lng, setLng] = useState(user?.profileLocation?.lng ?? '')
  const [emailNotifications, setEmailNotifications] = useState(user?.emailNotifications !== false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [stats, setStats] = useState(null)

  const [nearby, setNearby] = useState([])
  const [loadingNearby, setLoadingNearby] = useState(false)
  const [nearbyError, setNearbyError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchWithCreds(`${API_BASE}/users/me/stats`)
      .then((res) => res.json())
      .then((data) => { if (!cancelled) setStats(data); })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const save = async () => {
    setSaving(true)
    setMessage('')
    try {
      const payload = {
        profileLocation: {
          label: label.trim(),
          lat: lat === '' ? undefined : Number(lat),
          lng: lng === '' ? undefined : Number(lng),
        },
        emailNotifications,
      }
      const res = await fetchWithCreds(`${API_BASE}/users/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save profile')
      await refreshMe()
      setMessage('Saved.')
    } catch (e) {
      setMessage(e.message || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const loadNearby = async () => {
    setNearbyError('')
    if (!label.trim()) {
      setNearby([])
      return
    }
    setLoadingNearby(true)
    try {
      const params = new URLSearchParams({ location: label.trim(), page: '1', limit: '6' })
      const res = await fetchWithCreds(`${API_BASE}/community/issues?${params}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load nearby issues')
      setNearby(data.issues || [])
    } catch (e) {
      setNearbyError(e.message || 'Failed')
    } finally {
      setLoadingNearby(false)
    }
  }

  useEffect(() => {
    setLabel(user?.profileLocation?.label || '')
    setLat(user?.profileLocation?.lat ?? '')
    setLng(user?.profileLocation?.lng ?? '')
    setEmailNotifications(user?.emailNotifications !== false)
  }, [user?.profileLocation?.label, user?.profileLocation?.lat, user?.profileLocation?.lng, user?.emailNotifications])

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Profile header */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 px-6 py-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-slate-300 dark:bg-slate-600 flex items-center justify-center text-2xl font-bold text-slate-600 dark:text-slate-300 shrink-0">
              {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-slate-900 dark:text-white truncate">{user?.name || 'User'}</h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 truncate">{user?.email}</p>
            </div>
          </div>
        </div>
      </div>

      {stats != null && (
        <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Your activity</h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-700/50 p-4 text-center">
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.reportedCount}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">Reports</p>
            </div>
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/20 p-4 text-center">
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{stats.resolvedCount}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">Resolved</p>
            </div>
            <div className="rounded-xl bg-sky-50 dark:bg-sky-900/20 p-4 text-center">
              <p className="text-2xl font-bold text-sky-700 dark:text-sky-300 tabular-nums">{stats.resolutionRate}%</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">Resolution</p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Settings</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Location and notification preferences.</p>

        <div className="mt-5 flex items-center gap-3 rounded-lg bg-slate-50 dark:bg-slate-700/40 px-4 py-3">
          <input
            type="checkbox"
            id="emailNotif"
            checked={emailNotifications}
            onChange={(e) => setEmailNotifications(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <label htmlFor="emailNotif" className="text-sm text-slate-700 dark:text-slate-300">
            Email me when my reports are assigned or completed
          </label>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Location</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Sector 62, Noida"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 dark:text-slate-100 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Latitude (optional)</label>
              <input
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="28.6"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 dark:text-slate-100 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Longitude (optional)</label>
              <input
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="77.3"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 dark:text-slate-100 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              disabled={saving}
              onClick={save}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              onClick={loadNearby}
              type="button"
              className="rounded-lg border border-slate-300 dark:border-slate-600 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 dark:focus:ring-offset-slate-800"
            >
              Find nearby issues
            </button>
          </div>
        </div>

        {message && (
          <p className={`mt-4 text-sm ${message === 'Saved.' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
            {message}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Issues near your location</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Matched by location text. Use &quot;Find nearby issues&quot; above after setting location.</p>

        {nearbyError && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{nearbyError}</p>}
        {loadingNearby && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading…</p>}
        {!loadingNearby && nearby.length === 0 && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No nearby issues yet. Set a location and click Find nearby issues.</p>
        )}

        <div className="mt-4 flex flex-col gap-3">
          {nearby.map((issue) => (
            <article key={issue._id} className="flex overflow-hidden rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/40">
              {issue.imageUrl && <img src={issue.imageUrl} alt="" className="w-28 h-24 shrink-0 object-cover" />}
              <div className="p-3 min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{issue.title}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{issue.description}</p>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{issue.category} · {issue.location || 'No location'}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

