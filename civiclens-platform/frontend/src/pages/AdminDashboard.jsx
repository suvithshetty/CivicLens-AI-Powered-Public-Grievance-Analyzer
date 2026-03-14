import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

export default function AdminDashboard() {
  const { API, getHeaders } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API}/api/admin/stats`, { headers: getHeaders() })
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => setError('Failed to load stats'));
  }, [API, getHeaders]);

  return (
    <main className="app-main">
      <h2 className="section-title">Admin Dashboard</h2>
      {error && <p style={{ color: '#c62828' }}>{error}</p>}
      <div className="stats-row">
        <div className="stat-panel">
          <div className="value">{stats?.total_complaints ?? '—'}</div>
          <div className="label">Total complaints</div>
        </div>
        {stats?.by_status && Object.entries(stats.by_status).map(([k, v]) => (
          <div key={k} className="stat-panel">
            <div className="value">{v}</div>
            <div className="label">{k}</div>
          </div>
        ))}
      </div>
      <div className="panel">
        <p style={{ margin: 0 }}>
          <Link to="/admin/complaints">Complaint Management</Link> — Update status and manage complaints.
        </p>
        <p style={{ margin: '0.5rem 0 0 0' }}>
          <Link to="/admin/analytics">Analytics</Link> — View category distribution and metrics.
        </p>
      </div>
    </main>
  );
}
