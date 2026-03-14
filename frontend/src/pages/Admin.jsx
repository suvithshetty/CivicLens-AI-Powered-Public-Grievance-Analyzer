import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const API_BASE = '/api'
const STATUSES = ['New', 'Assigned', 'In Progress', 'Pending', 'Completed', 'Resolved']
const CATEGORIES = ['Sanitation', 'Roads', 'Infrastructure', 'Streetlight', 'Normal', 'Other']
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']
const SKILL_TYPES = ['Roads', 'Electrical', 'Sanitation', 'Streetlight', 'Infrastructure', 'General']

function StatusPill({ status }) {
  const cls =
    status === 'Completed' || status === 'Resolved'
      ? 'bg-green-100 text-green-800'
      : status === 'In Progress' || status === 'Assigned'
        ? 'bg-amber-100 text-amber-800'
        : status === 'New'
          ? 'bg-sky-100 text-sky-800'
          : 'bg-blue-100 text-blue-800'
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
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{priority}</span>
}

export default function Admin() {
  const { fetchWithCreds, user: currentUser } = useAuth()
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState(null)

  const [filterStatus, setFilterStatus] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [updatingPriorityId, setUpdatingPriorityId] = useState(null)
  const [assignModalIssue, setAssignModalIssue] = useState(null)
  const [suggestedWorkers, setSuggestedWorkers] = useState({ suggested: [], rest: [] })
  const [assignWorkerId, setAssignWorkerId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [loadingSuggest, setLoadingSuggest] = useState(false)

  // Workers tab
  const [adminTab, setAdminTab] = useState('issues') // 'issues' | 'workers' | 'analytics'
  const [workers, setWorkers] = useState([])
  const [workersLoading, setWorkersLoading] = useState(false)
  const [editWorker, setEditWorker] = useState(null)
  const [editAreas, setEditAreas] = useState('')
  const [editSkillType, setEditSkillType] = useState('General')
  const [savingWorker, setSavingWorker] = useState(false)

  // Analytics tab
  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)

  // Users tab
  const [adminUsers, setAdminUsers] = useState([])
  const [adminUsersLoading, setAdminUsersLoading] = useState(false)

  // Bulk actions (Issues tab)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [bulkStatus, setBulkStatus] = useState('')
  const [bulkWorkerId, setBulkWorkerId] = useState('')
  const [bulking, setBulking] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (filterStatus) params.set('status', filterStatus)
      if (filterCategory) params.set('category', filterCategory)
      if (filterPriority) params.set('priority', filterPriority)
      if (filterLocation) params.set('location', filterLocation)
      params.set('page', String(page))
      params.set('limit', '15')
      const res = await fetchWithCreds(`${API_BASE}/community/issues?${params}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load issues')
      setIssues(data.issues || [])
      setTotalPages(data.totalPages || 1)
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setPage(1)
  }, [filterStatus, filterCategory, filterPriority, filterLocation])

  useEffect(() => {
    load()
  }, [filterStatus, filterCategory, filterPriority, filterLocation, page])

  const updateStatus = async (id, status) => {
    setUpdatingId(id)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status')
      if (data.issue) setIssues((prev) => prev.map((i) => (i._id === id ? data.issue : i)))
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setUpdatingId(null)
    }
  }

  const updatePriority = async (id, priority) => {
    setUpdatingPriorityId(id)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${id}/priority`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update priority')
      if (data.issue) setIssues((prev) => prev.map((i) => (i._id === id ? data.issue : i)))
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setUpdatingPriorityId(null)
    }
  }

  const del = async (id) => {
    if (!window.confirm('Delete this issue?')) return
    const res = await fetchWithCreds(`${API_BASE}/issues/${id}`, { method: 'DELETE' })
    if (res.ok) setIssues((prev) => prev.filter((i) => i._id !== id))
  }

  const openAssignModal = async (issue) => {
    setAssignModalIssue(issue)
    setAssignWorkerId('')
    setLoadingSuggest(true)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${issue._id}/suggest-workers`)
      let data = {}
      try {
        data = await res.json()
      } catch (_) {
        setSuggestedWorkers({ suggested: [], rest: [] })
        return
      }
      if (res.ok) setSuggestedWorkers({ suggested: data.suggested || [], rest: data.rest || [] })
      else setSuggestedWorkers({ suggested: [], rest: [] })
      const workersRes = await fetchWithCreds(`${API_BASE}/workers`)
      let workersData = {}
      try {
        workersData = await workersRes.json()
      } catch (_) {
        // Backend may be down; keep suggested/rest from above
      }
      if (workersRes.ok && workersData.workers?.length && !(data.suggested?.length || data.rest?.length)) {
        setSuggestedWorkers({ suggested: [], rest: workersData.workers.slice(0, 15) })
      } else if (!(data.suggested?.length || data.rest?.length) && workers.length > 0) {
        setSuggestedWorkers({ suggested: [], rest: workers.slice(0, 20) })
      }
    } catch (_) {
      setSuggestedWorkers({ suggested: [], rest: [] })
    } finally {
      setLoadingSuggest(false)
    }
  }

  const assignJob = async () => {
    if (!assignModalIssue || !assignWorkerId) return
    setAssigning(true)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${assignModalIssue._id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workerId: String(assignWorkerId).trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Assign failed')
      if (data.issue) setIssues((prev) => prev.map((i) => (i._id === assignModalIssue._id ? data.issue : i)))
      setAssignModalIssue(null)
    } catch (e) {
      setError(e.message || 'Assign failed')
    } finally {
      setAssigning(false)
    }
  }

  const loadWorkers = async () => {
    setWorkersLoading(true)
    setError('')
    try {
      const res = await fetchWithCreds(`${API_BASE}/workers`)
      let data
      try {
        data = await res.json()
      } catch (_) {
        throw new Error('Backend returned an invalid response. Is the backend running? Start it with: npm run dev in the backend folder.')
      }
      if (!res.ok) throw new Error(data.error || 'Failed to load workers')
      setWorkers(data.workers || [])
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setWorkersLoading(false)
    }
  }

  const loadStats = async () => {
    setStatsLoading(true)
    setError('')
    try {
      const res = await fetchWithCreds(`${API_BASE}/admin/stats`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load stats')
      setStats(data)
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setStatsLoading(false)
    }
  }

  const loadAdminUsers = async () => {
    setAdminUsersLoading(true)
    setError('')
    try {
      const res = await fetchWithCreds(`${API_BASE}/admin/users`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load users')
      setAdminUsers(data.users || [])
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setAdminUsersLoading(false)
    }
  }

  useEffect(() => {
    if (adminTab === 'workers' || adminTab === 'issues') loadWorkers()
    if (adminTab === 'analytics') loadStats()
    if (adminTab === 'users') loadAdminUsers()
  }, [adminTab])

  const exportCsv = async () => {
    const params = new URLSearchParams()
    if (filterStatus) params.set('status', filterStatus)
    if (filterCategory) params.set('category', filterCategory)
    if (filterPriority) params.set('priority', filterPriority)
    params.set('limit', '2000')
    try {
      const res = await fetchWithCreds(`${API_BASE}/admin/export?${params}`)
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `civiclens-issues-${Date.now()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e.message || 'Export failed')
    }
  }

  const bulkUpdate = async () => {
    const ids = [...selectedIds]
    if (ids.length === 0) return
    setBulking(true)
    setError('')
    try {
      const body = { ids }
      if (bulkStatus) body.status = bulkStatus
      if (bulkWorkerId) body.workerId = bulkWorkerId
      const res = await fetchWithCreds(`${API_BASE}/issues/bulk`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Bulk update failed')
      setSelectedIds(new Set())
      setBulkStatus('')
      setBulkWorkerId('')
      load()
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setBulking(false)
    }
  }

  const toggleUserDeactivate = async (u) => {
    try {
      const res = await fetchWithCreds(`${API_BASE}/users/${u._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deactivated: !u.deactivated }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setAdminUsers((prev) => prev.map((x) => (x._id === u._id ? data.user : x)))
    } catch (e) {
      setError(e.message || 'Failed')
    }
  }

  const openEditWorker = (w) => {
    setEditWorker(w)
    setEditAreas((w.assignedAreas || []).join(', '))
    setEditSkillType(w.skillType || 'General')
  }

  const saveWorker = async () => {
    if (!editWorker) return
    setSavingWorker(true)
    setError('')
    try {
      const areas = editAreas.split(',').map((s) => s.trim()).filter(Boolean)
      const res = await fetchWithCreds(`${API_BASE}/users/${editWorker._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedAreas: areas, skillType: editSkillType }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update worker')
      setWorkers((prev) => prev.map((w) => (w._id === editWorker._id ? { ...w, assignedAreas: areas, skillType: editSkillType } : w)))
      setEditWorker(null)
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setSavingWorker(false)
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 shadow-sm p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Admin dashboard</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {adminTab === 'issues' && 'Update status, assign jobs, resolve issues.'}
            {adminTab === 'workers' && 'Manage workers: areas and skill type for assignment suggestions.'}
            {adminTab === 'analytics' && 'Issues per area, resolution time, and breakdowns by status and category.'}
            {adminTab === 'users' && 'List users and deactivate accounts.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setAdminTab('issues')}
            className={`text-xs px-3 py-1.5 rounded-xl border ${adminTab === 'issues' ? 'bg-slate-200 border-slate-400' : 'border-slate-300 hover:bg-slate-100'}`}
          >
            Issues
          </button>
          <button
            onClick={() => setAdminTab('workers')}
            className={`text-xs px-3 py-1.5 rounded-xl border ${adminTab === 'workers' ? 'bg-slate-200 border-slate-400' : 'border-slate-300 hover:bg-slate-100'}`}
          >
            Workers
          </button>
          <button
            onClick={() => setAdminTab('analytics')}
            className={`text-xs px-3 py-1.5 rounded-xl border ${adminTab === 'analytics' ? 'bg-slate-200 border-slate-400' : 'border-slate-300 hover:bg-slate-100'}`}
          >
            Analytics
          </button>
          <button
            onClick={() => setAdminTab('users')}
            className={`text-xs px-3 py-1.5 rounded-xl border ${adminTab === 'users' ? 'bg-slate-200 border-slate-400' : 'border-slate-300 hover:bg-slate-100'}`}
          >
            Users
          </button>
          {adminTab === 'issues' && (
            <>
              <button onClick={exportCsv} className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100">Export CSV</button>
              <button onClick={load} className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100">Refresh</button>
            </>
          )}
          {adminTab === 'workers' && <button onClick={loadWorkers} className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100">Refresh</button>}
          {adminTab === 'analytics' && <button onClick={loadStats} className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100">Refresh</button>}
          {adminTab === 'users' && <button onClick={loadAdminUsers} className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100">Refresh</button>}
        </div>
      </div>

      {adminTab === 'users' && (
        <>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {adminUsersLoading && <p className="mt-3 text-sm text-slate-500">Loading users…</p>}
          {!adminUsersLoading && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-2">Name</th>
                    <th className="text-left py-2">Email</th>
                    <th className="text-left py-2">Role</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-left py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((u) => (
                    <tr key={u._id} className="border-b border-slate-100">
                      <td className="py-2">{u.name}</td>
                      <td className="py-2">{u.email}</td>
                      <td className="py-2">{u.role}</td>
                      <td className="py-2">{u.deactivated ? <span className="text-red-600">Deactivated</span> : <span className="text-green-600">Active</span>}</td>
                      <td className="py-2">
                        {u._id !== currentUser?.id && u._id !== currentUser?._id && (
                          <button type="button" onClick={() => toggleUserDeactivate(u)} className="text-xs px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50">
                            {u.deactivated ? 'Activate' : 'Deactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {adminTab === 'analytics' && (
        <>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {statsLoading && <p className="mt-3 text-sm text-slate-500">Loading analytics…</p>}
          {!statsLoading && stats && (
            <div className="mt-4 space-y-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Total issues</p>
                  <p className="text-2xl font-semibold text-slate-900">{stats.totalIssues}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-green-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Completed</p>
                  <p className="text-2xl font-semibold text-green-800">{stats.completedCount}</p>
                  {stats.totalIssues > 0 && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{Math.round((stats.completedCount / stats.totalIssues) * 100)}% resolution rate</p>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-sky-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Avg resolution time</p>
                  <p className="text-2xl font-semibold text-sky-800">
                    {stats.resolutionTimeAvgHours != null
                      ? stats.resolutionTimeAvgHours < 24
                        ? `${stats.resolutionTimeAvgHours.toFixed(1)} h`
                        : `${(stats.resolutionTimeAvgHours / 24).toFixed(1)} days`
                      : '—'}
                  </p>
                  {stats.resolutionTimeSampleCount != null && stats.resolutionTimeSampleCount > 0 && (
                    <p className="text-[11px] text-slate-500 mt-0.5">from {stats.resolutionTimeSampleCount} completed</p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">Issues per area</h3>
                {stats.byArea?.length ? (
                  <div className="space-y-2">
                    {stats.byArea.map(({ area, count }) => {
                      const max = Math.max(...stats.byArea.map((x) => x.count), 1)
                      return (
                        <div key={area} className="flex items-center gap-3">
                          <span className="w-32 text-xs text-slate-700 truncate" title={area}>{area}</span>
                          <div className="flex-1 h-6 bg-slate-100 rounded overflow-hidden">
                            <div className="h-full bg-sky-500 rounded" style={{ width: `${(count / max) * 100}%`, minWidth: count ? '4px' : 0 }} />
                          </div>
                          <span className="text-xs font-medium text-slate-700 w-8">{count}</span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No area data yet.</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">By status</h3>
                  <ul className="space-y-1 text-xs">
                    {(stats.byStatus || []).map(({ status, count }) => (
                      <li key={status} className="flex justify-between"><span className="text-slate-600">{status}</span><span className="font-medium">{count}</span></li>
                    ))}
                    {(!stats.byStatus || stats.byStatus.length === 0) && <li className="text-slate-500">—</li>}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">By priority</h3>
                  <ul className="space-y-1 text-xs">
                    {(stats.byPriority || []).map(({ priority, count }) => (
                      <li key={priority} className="flex justify-between"><span className="text-slate-600">{priority}</span><span className="font-medium">{count}</span></li>
                    ))}
                    {(!stats.byPriority || stats.byPriority.length === 0) && <li className="text-slate-500">—</li>}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">By category</h3>
                  <ul className="space-y-1 text-xs">
                    {(stats.byCategory || []).map(({ category, count }) => (
                      <li key={category} className="flex justify-between"><span className="text-slate-600">{category}</span><span className="font-medium">{count}</span></li>
                    ))}
                    {(!stats.byCategory || stats.byCategory.length === 0) && <li className="text-slate-500">—</li>}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {adminTab === 'workers' && (
        <>
          {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
          {workersLoading && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading workers…</p>}
          {!workersLoading && !error && workers.length === 0 && (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No workers yet. Promote users to worker role from the <strong>Users</strong> tab (edit user → set Role to Worker), or run: <code className="text-xs bg-slate-100 dark:bg-slate-700 px-1 rounded">node backend/scripts/create-worker.js &lt;email&gt; &quot;Area1&quot; &quot;Area2&quot; --skill=Roads</code>
            </p>
          )}
          <div className="mt-4 space-y-3">
            {workers.map((w) => (
              <div key={w._id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{w.name}</p>
                  <p className="text-xs text-slate-500">{w.email}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(w.assignedAreas || []).map((a) => (
                      <span key={a} className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] text-sky-800">{a}</span>
                    ))}
                    {(!w.assignedAreas || w.assignedAreas.length === 0) && <span className="text-[11px] text-slate-400">No areas</span>}
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">{w.skillType || 'General'}</span>
                  </div>
                </div>
                <button onClick={() => openEditWorker(w)} className="px-3 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs hover:bg-slate-300">Edit</button>
              </div>
            ))}
          </div>

          {/* Edit worker modal */}
          {editWorker && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4" onClick={() => !savingWorker && setEditWorker(null)}>
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xl p-5 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-lg font-semibold text-slate-900">Edit worker</h3>
                <p className="text-sm text-slate-600 mt-1">{editWorker.name} · {editWorker.email}</p>
                <label className="block text-xs font-medium text-slate-700 mt-3">Assigned areas (comma-separated, e.g. JP Nagar, BTM)</label>
                <input
                  value={editAreas}
                  onChange={(e) => setEditAreas(e.target.value)}
                  placeholder="JP Nagar, BTM, Whitefield"
                  className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
                <label className="block text-xs font-medium text-slate-700 mt-3">Skill type</label>
                <select
                  value={editSkillType}
                  onChange={(e) => setEditSkillType(e.target.value)}
                  className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                >
                  {SKILL_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <div className="mt-4 flex gap-2 justify-end">
                  <button type="button" onClick={() => !savingWorker && setEditWorker(null)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-100">Cancel</button>
                  <button type="button" onClick={saveWorker} disabled={savingWorker} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-sm hover:bg-emerald-700 disabled:opacity-50">{savingWorker ? 'Saving…' : 'Save'}</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {adminTab === 'issues' && (
        <>
      {(selectedIds.size > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-sky-50 p-3 dark:bg-sky-900/20">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
            <option value="">— Set status —</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={bulkWorkerId} onChange={(e) => setBulkWorkerId(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
            <option value="">— Assign worker —</option>
            {workers.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
          </select>
          <button type="button" onClick={bulkUpdate} disabled={bulking || (!bulkStatus && !bulkWorkerId)} className="rounded-lg bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700 disabled:opacity-50">Apply</button>
          <button type="button" onClick={() => setSelectedIds(new Set())} className="rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100">Clear</button>
        </div>
      )}
      <div className="mt-4 grid gap-3 md:grid-cols-5">
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm">
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} placeholder="Filter by location…" className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm" />
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {loading && <p className="mt-3 text-sm text-slate-500">Loading…</p>}

      <div className="mt-4 space-y-4">
        {issues.map((issue) => (
          <div key={issue._id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:bg-slate-800/50 dark:border-slate-700">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={selectedIds.has(issue._id)}
                  onChange={(e) => {
                    setSelectedIds((prev) => {
                      const next = new Set(prev)
                      if (e.target.checked) next.add(issue._id)
                      else next.delete(issue._id)
                      return next
                    })
                  }}
                  className="mt-1 rounded border-slate-300"
                />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-slate-900">{issue.title}</p>
                  <PriorityPill priority={issue.priority || 'Medium'} />
                  <StatusPill status={issue.status} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {issue.category} · {issue.reportedBy?.name || 'Anonymous'} · Support {issue.supportCount}
                  {issue.priorityScore != null && (
                    <span className="ml-2 text-sky-600" title="AI priority score"> · AI: {(Number(issue.priorityScore) * 100).toFixed(0)}%</span>
                  )}
                  {issue.assignedTo && (
                    <span className="ml-2 text-amber-700"> · Assigned: {issue.assignedTo?.name}</span>
                  )}
                </p>
              </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(issue.status !== 'Completed' && issue.status !== 'Resolved') && (
                  <button
                    onClick={() => openAssignModal(issue)}
                    className="px-3 py-2 rounded-xl bg-emerald-100 text-emerald-800 ring-1 ring-emerald-500/30 text-xs hover:bg-emerald-500/25"
                    title={issue.assignedTo ? 'Reassign to another worker' : 'Assign to a worker'}
                  >
                    {issue.assignedTo ? 'Reassign' : 'Assign Job'}
                  </button>
                )}
                <select
                  value={issue.priority || 'Medium'}
                  onChange={(e) => updatePriority(issue._id, e.target.value)}
                  disabled={updatingPriorityId === issue._id}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  title="Set priority (resolve by priority)"
                >
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select
                  value={issue.status}
                  onChange={(e) => updateStatus(issue._id, e.target.value)}
                  disabled={updatingId === issue._id}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button onClick={() => del(issue._id)} className="px-3 py-2 rounded-xl bg-red-100 text-red-800 ring-1 ring-red-500/30 text-xs hover:bg-red-500/25">
                  Delete
                </button>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold text-slate-700 mb-1">Full description</p>
              <div className="text-sm text-slate-800 whitespace-pre-wrap max-h-40 overflow-y-auto">{issue.description || '—'}</div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold text-slate-700 mb-2">Full location</p>
              <p className="text-sm text-slate-800 mb-2">{issue.location || 'No location provided'}</p>
              <dl className="grid gap-1 text-xs sm:grid-cols-2">
                {issue.locationArea && <><dt className="text-slate-500">Area</dt><dd className="text-slate-800">{issue.locationArea}</dd></>}
                {issue.locationLandmark && <><dt className="text-slate-500">Landmark</dt><dd className="text-slate-800">{issue.locationLandmark}</dd></>}
                {issue.locationPincode && <><dt className="text-slate-500">Pincode</dt><dd className="text-slate-800">{issue.locationPincode}</dd></>}
                {issue.locationDistrict && <><dt className="text-slate-500">District</dt><dd className="text-slate-800">{issue.locationDistrict}</dd></>}
                {issue.locationExactDetails && <><dt className="text-slate-500 sm:col-span-2">Exact details</dt><dd className="text-slate-800 sm:col-span-2">{issue.locationExactDetails}</dd></>}
                {(issue.latitude != null && issue.longitude != null) && <><dt className="text-slate-500">Coordinates</dt><dd className="text-slate-800">{issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}</dd></>}
              </dl>
            </div>

            {issue.imageUrl && <img src={issue.imageUrl} alt="Issue" className="mt-3 w-full max-h-80 object-contain rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" loading="lazy" />}
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-xl border border-slate-200 disabled:opacity-50 hover:bg-slate-100">
            Prev
          </button>
          <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-xl border border-slate-200 disabled:opacity-50 hover:bg-slate-100">
            Next
          </button>
        </div>
      )}

      {/* Assign Job modal */}
      {assignModalIssue && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4" onClick={() => !assigning && setAssignModalIssue(null)}>
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xl p-5 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Assign Job</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{assignModalIssue.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{assignModalIssue.location || assignModalIssue.locationArea || '—'}</p>
            {assignModalIssue.locationArea && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-2">Issue area: <strong>{assignModalIssue.locationArea}</strong> — assign to a worker who has this area.</p>
            )}
            {loadingSuggest ? (
              <p className="mt-3 text-sm text-slate-500">Loading workers…</p>
            ) : (
              <>
                <label className="block text-xs font-medium text-slate-700 mt-3">Select worker</label>
                <select
                  value={assignWorkerId}
                  onChange={(e) => setAssignWorkerId(e.target.value)}
                  className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="">— Choose worker —</option>
                  {suggestedWorkers.suggested.length > 0 && (
                    <optgroup label="Suggested (location + skill match)">
                      {suggestedWorkers.suggested.map((w) => (
                        <option key={w._id} value={String(w._id)}>{w.name} — {w.assignedAreas?.join(', ') || '—'} · {w.skillType}</option>
                      ))}
                    </optgroup>
                  )}
                  {(suggestedWorkers.rest.length > 0 || suggestedWorkers.suggested.length === 0) && (
                    <optgroup label={suggestedWorkers.suggested.length ? 'Other workers' : 'All workers'}>
                      {suggestedWorkers.rest.map((w) => (
                        <option key={w._id} value={String(w._id)}>{w.name} — {w.assignedAreas?.join(', ') || '—'} · {w.skillType}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </>
            )}
            <div className="mt-4 flex gap-2 justify-end">
              <button type="button" onClick={() => !assigning && setAssignModalIssue(null)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm hover:bg-slate-100">Cancel</button>
              <button type="button" onClick={assignJob} disabled={assigning || !assignWorkerId} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-sm hover:bg-emerald-700 disabled:opacity-50">{(assigning ? 'Assigning…' : 'Assign')}</button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  )
}

