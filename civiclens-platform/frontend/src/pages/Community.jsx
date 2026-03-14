import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

const API = (import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== '')
  ? import.meta.env.VITE_API_URL
  : (import.meta.env.DEV ? '' : 'http://localhost:5000');

export default function Community() {
  const { API: apiBase } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page, per_page: 20 });
    if (statusFilter) params.set('status', statusFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    fetch(`${apiBase}/api/community/feed?${params}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [apiBase, page, statusFilter, categoryFilter]);

  const statusClass = (s) => {
    if (s === 'Resolved') return 'badge-resolved';
    if (s === 'In Progress') return 'badge-progress';
    return 'badge-registered';
  };

  const imageUrl = (img) => {
    if (!img?.filepath && !img?.filename) return null;
    const base = apiBase || API;
    const fn = img.filename || img.filepath?.split(/[/\\]/).pop();
    return `${base}/uploads/${fn}`;
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Community feed</h2>
      <div className="panel" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <label>
            Status
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ marginLeft: '0.5rem' }}
            >
              <option value="">All</option>
              <option value="Registered">Registered</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </label>
          <label>
            Category
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{ marginLeft: '0.5rem' }}
            >
              <option value="">All</option>
              <option value="potholes">potholes</option>
              <option value="garbage">garbage</option>
              <option value="open_manhole">open_manhole</option>
              <option value="road_normal">road_normal</option>
              <option value="streetlight_bad">streetlight_bad</option>
              <option value="streetlight_good">streetlight_good</option>
            </select>
          </label>
        </div>
      </div>
      {loading && <p>Loading…</p>}
      <div className="feed-cards">
        {items.map((c) => (
          <div key={c.id} className="feed-card">
            <div className="card-title">{c.title}</div>
            <div className="card-meta">
              <span className={`badge badge-category`}>{c.category || '—'}</span>
              <span className={`badge ${statusClass(c.status)}`} style={{ marginLeft: '0.5rem' }}>{c.status}</span>
            </div>
            <div className="card-meta">
              Confidence: {c.confidence != null ? (c.confidence * 100).toFixed(0) + '%' : '—'} · SLA: {c.sla_deadline ? new Date(c.sla_deadline).toLocaleDateString() : '—'}
            </div>
            <div className="card-meta">
              {c.created_at ? new Date(c.created_at).toLocaleString() : ''}
            </div>
            {c.images && c.images[0] && (
              <img
                src={imageUrl(c.images[0])}
                alt=""
                className="card-thumb"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            )}
          </div>
        ))}
      </div>
      {total > 20 && (
        <div style={{ marginTop: '1rem' }}>
          <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span style={{ margin: '0 1rem' }}>Page {page}</span>
          <button type="button" className="btn btn-secondary" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </main>
  );
}
