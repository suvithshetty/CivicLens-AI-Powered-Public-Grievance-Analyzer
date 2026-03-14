import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const API_BASE = '/api'
const CATEGORIES = ['Sanitation', 'Roads', 'Infrastructure', 'Streetlight', 'Normal', 'Other']
const STATUSES = ['New', 'Assigned', 'In Progress', 'Pending', 'Completed', 'Resolved']
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']

function StatusPill({ status }) {
  const cls = status === 'Completed' || status === 'Resolved' ? 'bg-green-100 text-green-800' : status === 'In Progress' || status === 'Assigned' ? 'bg-amber-100 text-amber-800' : status === 'New' ? 'bg-sky-100 text-sky-800' : 'bg-blue-100 text-blue-800'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{status}</span>
}

function PriorityPill({ priority }) {
  const cls =
    priority === 'Urgent'
      ? 'bg-red-100 text-red-800'
      : priority === 'High'
        ? 'bg-orange-100 text-orange-800'
        : priority === 'Medium'
          ? 'bg-amber-100 text-amber-800'
          : 'bg-slate-100 text-slate-700'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{priority || 'Medium'}</span>
}

export default function Community() {
  const { fetchWithCreds } = useAuth()
  const [issues, setIssues] = useState([])
  const [filterStatus, setFilterStatus] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (filterStatus) params.set('status', filterStatus)
      if (filterCategory) params.set('category', filterCategory)
      if (filterPriority) params.set('priority', filterPriority)
      if (filterLocation) params.set('location', filterLocation)
      if (searchQ.trim()) params.set('q', searchQ.trim())
      params.set('page', String(page))
      params.set('limit', '12')
      const res = await fetchWithCreds(`${API_BASE}/community/issues?${params}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load community feed')
      setIssues(data.issues || [])
      setTotalPages(data.totalPages || 1)
    } catch (e) {
      setError(e.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setPage(1)
  }, [filterStatus, filterCategory, filterPriority, filterLocation, searchQ])

  useEffect(() => {
    load()
  }, [filterStatus, filterCategory, filterPriority, filterLocation, searchQ, page])

  const selectCls = 'rounded-lg border border-slate-300 bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 px-3 py-2 text-sm text-slate-900'
  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Community</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Browse all reported issues and support urgent cases.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-5">
        <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search title, description, location…" className={`md:col-span-2 ${selectCls}`} />
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={selectCls}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className={selectCls}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={selectCls}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} placeholder="Filter by location…" className={selectCls} />
      </div>

      {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {loading && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading…</p>}

      {!loading && (
        <div className="mt-4 flex flex-col gap-4">
          {issues.map((issue) => (
            <Link key={issue._id} to={`/issue/${issue._id}`}>
            <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm hover:border-blue-300 dark:hover:border-blue-500 transition-colors flex flex-row gap-0 min-h-0">
              {issue.imageUrl && <img src={issue.imageUrl} alt="Issue" className="w-48 sm:w-56 shrink-0 h-36 object-contain bg-slate-50 dark:bg-slate-800" loading="lazy" />}
              <div className="p-4 flex-1 min-w-0 flex flex-col justify-center">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{issue.title}</p>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <PriorityPill priority={issue.priority} />
                    <StatusPill status={issue.status} />
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{issue.description}</p>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {issue.category} · {issue.location || 'No location'} · {issue.reportedBy?.name || 'Anonymous'}
                </p>
                {(issue.locationArea || issue.locationLandmark || issue.locationPincode) && (
                  <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                    {[issue.locationArea, issue.locationLandmark, issue.locationPincode, issue.locationDistrict].filter(Boolean).join(' · ')}
                  </p>
                )}
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                  Support: <span className="font-semibold">{issue.supportCount}</span>
                </p>
              </div>
            </article>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50 hover:bg-slate-100">
            Prev
          </button>
          <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50 hover:bg-slate-100">
            Next
          </button>
        </div>
      )}
    </div>
  )
}

