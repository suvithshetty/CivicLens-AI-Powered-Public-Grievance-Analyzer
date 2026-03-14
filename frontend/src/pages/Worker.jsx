import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const API_BASE = '/api'

function PriorityPill({ priority }) {
  const cls =
    priority === 'Urgent'
      ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200'
      : priority === 'High'
        ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-200'
        : priority === 'Medium'
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200'
          : 'bg-slate-100 text-slate-700 dark:bg-slate-600 dark:text-slate-200'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{priority}</span>
}

export default function Worker() {
  const { user: currentUser, fetchWithCreds } = useAuth()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [section, setSection] = useState('pending') // 'pending' | 'done'
  const [updatingId, setUpdatingId] = useState(null)
  const [completeModal, setCompleteModal] = useState(null)
  const [completeNotes, setCompleteNotes] = useState('')
  const [completeFile, setCompleteFile] = useState(null)
  const [completing, setCompleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues?limit=100`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load tasks')
      setTasks(data.issues || [])
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const pendingWork = tasks.filter((t) => !['Completed', 'Resolved'].includes(t.status))
  const workDone = tasks.filter((t) => ['Completed', 'Resolved'].includes(t.status))
  const displayList = section === 'pending' ? pendingWork : workDone

  const setStatus = async (id, status) => {
    setUpdatingId(id)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      if (data.issue) setTasks((prev) => prev.map((i) => (i._id === id ? data.issue : i)))
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setUpdatingId(null)
    }
  }

  const submitCompletion = async () => {
    if (!completeModal) return
    setCompleting(true)
    setError('')
    try {
      const form = new FormData()
      form.append('notes', completeNotes)
      if (completeFile) form.append('proofImage', completeFile)
      const res = await fetchWithCreds(`${API_BASE}/issues/${completeModal._id}/complete`, {
        method: 'POST',
        body: form,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to complete')
      if (data.issue) setTasks((prev) => prev.map((i) => (i._id === completeModal._id ? data.issue : i)))
      setCompleteModal(null)
      setCompleteNotes('')
      setCompleteFile(null)
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setCompleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My work</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Pending work and work done — only tasks assigned to you.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 shrink-0"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {/* Two sections only: Pending work | Work done */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-600">
        <button
          type="button"
          onClick={() => setSection('pending')}
          className={`px-4 py-3 text-sm font-semibold rounded-t-xl border-b-2 -mb-px transition-colors ${
            section === 'pending'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          Pending work ({pendingWork.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('done')}
          className={`px-4 py-3 text-sm font-semibold rounded-t-xl border-b-2 -mb-px transition-colors ${
            section === 'done'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          Work done ({workDone.length})
        </button>
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {loading && <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>}

      {!loading && displayList.length === 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400">
            {section === 'pending' ? 'No pending work. New tasks will appear here when admin assigns them to you.' : 'No completed tasks yet.'}
          </p>
        </div>
      )}

      {!loading && displayList.length > 0 && (
        <div className="space-y-4">
          {displayList.map((issue) => (
            <article
              key={issue._id}
              className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 overflow-hidden shadow-sm"
            >
              <div className="flex flex-col sm:flex-row gap-0">
                {issue.imageUrl && (
                  <img src={issue.imageUrl} alt="Issue" className="sm:w-48 sm:min-w-[12rem] h-40 sm:h-auto object-contain bg-slate-50 dark:bg-slate-800" loading="lazy" />
                )}
                <div className="p-4 flex-1 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-slate-900 dark:text-white">{issue.title}</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {issue.category} · {issue.locationArea || issue.location || '—'}
                      </p>
                    </div>
                    <PriorityPill priority={issue.priority || 'Medium'} />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">{issue.description}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    <strong>Location:</strong> {issue.location || issue.locationArea || issue.locationLandmark || '—'}
                  </p>

                  {section === 'pending' && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      {['Assigned', 'New', 'Pending'].includes(issue.status) && (
                        <button
                          type="button"
                          onClick={() => setStatus(issue._id, 'In Progress')}
                          disabled={updatingId === issue._id}
                          className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                          {updatingId === issue._id ? '…' : 'Mark In Progress'}
                        </button>
                      )}
                      {['In Progress', 'Assigned'].includes(issue.status) && (
                        <button
                          type="button"
                          onClick={() => setCompleteModal(issue)}
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                        >
                          Mark as done
                        </button>
                      )}
                    </div>
                  )}

                  {section === 'done' && issue.completionProof && (
                    <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 p-3">
                      <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">Completion</p>
                      {issue.completionProof.notes && <p className="text-sm text-emerald-900 dark:text-emerald-200 mt-1">{issue.completionProof.notes}</p>}
                      {issue.completionProofUrl && (
                        <img src={issue.completionProofUrl} alt="Proof" className="mt-2 max-h-36 rounded-lg border border-emerald-200 dark:border-emerald-700" />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Complete task modal */}
      {completeModal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4" onClick={() => !completing && setCompleteModal(null)}>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-xl p-6 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Mark as done</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{completeModal.title}</p>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mt-4">Completion notes</label>
            <textarea
              value={completeNotes}
              onChange={(e) => setCompleteNotes(e.target.value)}
              placeholder="What was done?"
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400"
            />
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mt-3">Photo of completed work (optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCompleteFile(e.target.files?.[0] || null)}
              className="mt-1 w-full text-sm text-slate-600 dark:text-slate-400 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-slate-800 dark:file:bg-slate-600 dark:file:text-slate-100"
            />
            <div className="mt-6 flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => !completing && setCompleteModal(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitCompletion}
                disabled={completing}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {completing ? 'Submitting…' : 'Mark done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
