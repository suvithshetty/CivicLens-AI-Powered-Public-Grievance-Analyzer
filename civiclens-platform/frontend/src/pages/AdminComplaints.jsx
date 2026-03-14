import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

const API = (import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== '')
  ? import.meta.env.VITE_API_URL
  : (import.meta.env.DEV ? '' : 'http://localhost:5000');

export default function AdminComplaints() {
  const { API: apiBase, getHeaders } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [previewImg, setPreviewImg] = useState(null);

  const [sortBy, setSortBy] = useState('priority');

  const load = () => {
    setLoading(true);
    fetch(`${apiBase}/api/admin/complaints?page=${page}&per_page=20&sort=${sortBy}`, { headers: getHeaders() })
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => load(), [apiBase, getHeaders, page, sortBy]);

  const updateStatus = (cid, status) => {
    setUpdating(cid);
    fetch(`${apiBase}/api/admin/complaints/${cid}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ status }),
    })
      .then((r) => r.json())
      .then(() => load())
      .finally(() => setUpdating(null));
  };

  const imageUrl = (img) => {
    if (!img?.filename) return null;
    return `${apiBase || API}/uploads/${img.filename}`;
  };

  const statusClass = (s) => {
    if (s === 'Resolved') return 'badge-resolved';
    if (s === 'In Progress') return 'badge-progress';
    return 'badge-registered';
  };

  const priorityLabel = (score) => {
    if (score == null) return '—';
    if (score >= 0.7) return { text: 'High', class: 'badge-priority-high' };
    if (score >= 0.4) return { text: 'Medium', class: 'badge-priority-medium' };
    return { text: 'Low', class: 'badge-priority-low' };
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Complaint Management</h2>
      <p style={{ marginBottom: '1rem', color: 'var(--text-muted, #666)' }}>
        Issues are ordered by <strong>priority</strong> (ML model). Switch sort below.
      </p>
      <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <label>Sort by:</label>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="btn btn-secondary">
          <option value="priority">Priority (high first)</option>
          <option value="date">Date (newest first)</option>
        </select>
      </div>
      {previewImg && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setPreviewImg(null)}
        >
          <img src={previewImg} alt="Preview" style={{ maxWidth: '90%', maxHeight: '90%' }} />
        </div>
      )}
      {loading && <p>Loading…</p>}
      <div className="panel">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              <th>SLA</th>
              <th>Update status</th>
              <th>Image</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => {
              const pl = priorityLabel(c.priority_score);
              return (
              <tr key={c.id}>
                <td>{c.complaint_id}</td>
                <td>{c.title}</td>
                <td>{c.category ?? '—'}</td>
                <td>
                  {typeof pl === 'string' ? pl : (
                    <span className={`badge ${pl.class}`} title={`Score: ${c.priority_score?.toFixed(2)}`}>
                      {pl.text}
                    </span>
                  )}
                </td>
                <td><span className={`badge ${statusClass(c.status)}`}>{c.status}</span></td>
                <td>{c.sla_deadline ? new Date(c.sla_deadline).toLocaleDateString() : '—'}</td>
                <td>
                  <select
                    value={c.status}
                    onChange={(e) => updateStatus(c.id, e.target.value)}
                    disabled={updating === c.id}
                  >
                    <option value="Registered">Registered</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </td>
                <td>
                  {c.images && c.images[0] && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setPreviewImg(imageUrl(c.images[0]))}
                    >
                      Preview
                    </button>
                  )}
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
        {total > 20 && (
          <div style={{ marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span style={{ margin: '0 1rem' }}>Page {page}</span>
            <button type="button" className="btn btn-secondary" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </div>
    </main>
  );
}
