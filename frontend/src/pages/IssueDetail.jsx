import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const API_BASE = '/api'

function StatusPill({ status }) {
  const cls = status === 'Completed' || status === 'Resolved' ? 'bg-green-100 text-green-800' : status === 'In Progress' || status === 'Assigned' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{status}</span>
}

function PriorityPill({ priority }) {
  const cls = priority === 'Urgent' ? 'bg-red-100 text-red-800' : priority === 'High' ? 'bg-orange-100 text-orange-800' : priority === 'Medium' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{priority || 'Medium'}</span>
}

export default function IssueDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { fetchWithCreds, user } = useAuth()
  const [issue, setIssue] = useState(null)
  const [comments, setComments] = useState([])
  const [commentBody, setCommentBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [postingComment, setPostingComment] = useState(false)
  const [flagging, setFlagging] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [issueRes, commentsRes] = await Promise.all([
        fetchWithCreds(`${API_BASE}/issues/${id}`),
        fetchWithCreds(`${API_BASE}/issues/${id}/comments`),
      ])
      const issueData = await issueRes.json()
      const commentsData = await commentsRes.json()
      if (!issueRes.ok) throw new Error(issueData.error || 'Issue not found')
      setIssue(issueData.issue)
      setComments(commentsData.comments || [])
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [id])

  const postComment = async (e) => {
    e.preventDefault()
    if (!commentBody.trim()) return
    setPostingComment(true)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: commentBody.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setComments((prev) => [...prev, data.comment])
      setCommentBody('')
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setPostingComment(false)
    }
  }

  const flagIssue = async () => {
    if (!window.confirm('Flag this issue as inappropriate?')) return
    setFlagging(true)
    try {
      const res = await fetchWithCreds(`${API_BASE}/issues/${id}/flag`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      if (data.issue) setIssue(data.issue)
    } catch (e) {
      setError(e.message || 'Failed')
    } finally {
      setFlagging(false)
    }
  }

  if (loading) return <p className="text-slate-500 dark:text-slate-400">Loading…</p>
  if (error && !issue) return <div><p className="text-red-600 dark:text-red-400">{error}</p><button onClick={() => navigate('/community')} className="mt-2 text-sm text-blue-600 dark:text-blue-400">Back to Community</button></div>
  if (!issue) return null

  const userId = user?.id || user?._id
  const hasCoords = issue.latitude != null && issue.longitude != null
  const canComment = issue.reportedBy?._id === userId || issue.assignedTo?._id === userId || user?.role === 'admin'
  const alreadyFlagged = issue.flaggedBy?.some((uid) => String(uid) === String(userId))

  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 shadow-sm p-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <button type="button" onClick={() => navigate(-1)} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 mb-2">← Back</button>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{issue.title}</h1>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <PriorityPill priority={issue.priority} />
            <StatusPill status={issue.status} />
            <span className="text-xs text-slate-500 dark:text-slate-400">{issue.category}</span>
            {issue.assignedTo && <span className="text-xs text-amber-700">Assigned: {issue.assignedTo?.name}</span>}
          </div>
        </div>
        {!alreadyFlagged && (
          <button onClick={flagIssue} disabled={flagging} className="text-xs px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50">Flag</button>
        )}
      </div>

      <p className="mt-4 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{issue.description}</p>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400"><strong>Location:</strong> {issue.location || issue.locationArea || '—'}</p>
      {issue.locationArea && <p className="text-xs text-slate-500 dark:text-slate-400">Area: {issue.locationArea}</p>}

      {issue.imageUrl && <img src={issue.imageUrl} alt="Issue" className="mt-4 w-full max-h-96 object-contain rounded-xl border bg-slate-50 dark:bg-slate-800" loading="lazy" />}

      {hasCoords && (
        <div className="mt-4 h-64 rounded-xl overflow-hidden border border-slate-200">
          <MapContainer center={[issue.latitude, issue.longitude]} zoom={15} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={[issue.latitude, issue.longitude]}><Popup>{issue.title}</Popup></Marker>
          </MapContainer>
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 dark:border-slate-600 pt-4">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Comments ({comments.length})</h3>
        <ul className="mt-2 space-y-2">
          {comments.map((c) => (
            <li key={c._id} className="rounded-lg bg-slate-50 dark:bg-slate-700/50 p-3 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">{c.author?.name}</span>
              <span className="text-slate-400 dark:text-slate-500 text-xs ml-2">{new Date(c.createdAt).toLocaleString()}</span>
              <p className="mt-1 text-slate-800 dark:text-slate-200">{c.body}</p>
            </li>
          ))}
        </ul>
        {canComment && (
          <form onSubmit={postComment} className="mt-3 flex gap-2">
            <input value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="Add a comment…" className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 px-3 py-2 text-sm text-slate-900" maxLength={2000} />
            <button type="submit" disabled={postingComment || !commentBody.trim()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50">Post</button>
          </form>
        )}
      </div>
    </div>
  )
}
