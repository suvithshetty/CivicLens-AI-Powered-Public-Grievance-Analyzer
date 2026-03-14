import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

const STATUS_ORDER = ['Registered', 'In Progress', 'Resolved'];

export default function TrackComplaint() {
  const { API } = useAuth();
  const [complaintId, setComplaintId] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const search = async (e) => {
    e?.preventDefault();
    const id = complaintId.trim();
    if (!id) {
      setError('Enter a complaint ID.');
      return;
    }
    setError('');
    setData(null);
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/track/${encodeURIComponent(id)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Complaint not found.');
        return;
      }
      setData(json);
    } catch (_) {
      setError('Request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Track Complaint</h2>
      <div className="panel" style={{ maxWidth: '480px' }}>
        <form onSubmit={search}>
          <div className="form-group">
            <label htmlFor="complaint_id">Complaint ID</label>
            <input
              id="complaint_id"
              type="text"
              value={complaintId}
              onChange={(e) => setComplaintId(e.target.value)}
              placeholder="e.g. CL-2024-00001"
            />
          </div>
          {error && <p style={{ color: '#c62828', marginBottom: '0.5rem' }}>{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Searching…' : 'Search'}
          </button>
        </form>
      </div>

      {data && (
        <div className="panel">
          <h2>Complaint details</h2>
          <p><strong>Complaint ID:</strong> {data.complaint_id}</p>
          <p><strong>Title:</strong> {data.title}</p>
          <p><strong>Category:</strong> {data.category ?? '—'}</p>
          <p><strong>Status:</strong> {data.status}</p>
          <p><strong>Urgency:</strong> {data.urgency ?? '—'}</p>
          <p><strong>Sentiment:</strong> {data.sentiment ?? '—'}</p>
          <p><strong>SLA Deadline:</strong> {data.sla_deadline ? new Date(data.sla_deadline).toLocaleDateString() : '—'}</p>
          <p><strong>Registered:</strong> {data.created_at ? new Date(data.created_at).toLocaleString() : '—'}</p>
          <h3 style={{ marginTop: '1rem', fontSize: '1rem' }}>Timeline</h3>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {STATUS_ORDER.map((s) => (
              <li key={s}>
                {s} {data.status === s ? ' (current)' : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
