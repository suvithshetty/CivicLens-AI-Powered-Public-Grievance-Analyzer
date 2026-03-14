import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const API_BASE = '/api'

function StatusBadge({ status }) {
  const cls =
    status === 'Resolved'
      ? 'bg-green-100 text-green-800'
      : status === 'In Progress'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-blue-100 text-blue-800'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{status}</span>
}

function PriorityPill({ priority }) {
  const p = priority || 'Medium'
  const cls =
    p === 'Urgent' ? 'bg-red-100 text-red-800'
    : p === 'High' ? 'bg-orange-100 text-orange-800'
    : p === 'Medium' ? 'bg-amber-100 text-amber-800'
    : 'bg-slate-100 text-slate-700'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{p}</span>
}

export default function MyComplaints() {
  const { fetchWithCreds } = useAuth()
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues?page=1&limit=50`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load complaints')
      setIssues(data.issues || [])
    } catch (e) {
      setError(e.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 shadow-sm p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">My complaints</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Track your reports across Pending → In Progress → Resolved.</p>
        </div>
        <button onClick={load} className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">
          Refresh
        </button>
      </div>

      {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {loading && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading…</p>}

      {!loading && issues.length === 0 && (
        <p className="mt-4 text-sm text-slate-500">No complaints yet. Submit one from “Report issue”.</p>
      )}

      <div className="mt-4 space-y-3">
        {issues.map((i) => (
          <div key={i._id} className="rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white truncate">{i.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{i.description}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">{i.category} · {i.location || 'No location'}</p>
                {(i.locationArea || i.locationLandmark || i.locationPincode) && (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    {[i.locationArea, i.locationLandmark, i.locationPincode, i.locationDistrict].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <span className="flex items-center gap-1.5 shrink-0">
                <PriorityPill priority={i.priority} />
                <StatusBadge status={i.status} />
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
              <div className={`rounded-lg border px-2 py-1 ${i.status === 'Pending' ? 'border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200' : 'border-slate-200 bg-white dark:bg-slate-600 dark:border-slate-500 text-slate-500 dark:text-slate-400'}`}>Pending</div>
              <div className={`rounded-lg border px-2 py-1 ${i.status === 'In Progress' ? 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200' : 'border-slate-200 bg-white dark:bg-slate-600 dark:border-slate-500 text-slate-500 dark:text-slate-400'}`}>In Progress</div>
              <div className={`rounded-lg border px-2 py-1 ${i.status === 'Resolved' ? 'border-green-300 bg-green-50 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'border-slate-200 bg-white dark:bg-slate-600 dark:border-slate-500 text-slate-500 dark:text-slate-400'}`}>Resolved</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

