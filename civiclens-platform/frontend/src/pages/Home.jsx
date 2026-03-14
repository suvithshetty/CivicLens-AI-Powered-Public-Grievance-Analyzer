import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

export default function Home() {
  const { API } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/community/feed?per_page=1`)
      .then((r) => r.json())
      .then((d) => setStats({ total: d.total }))
      .catch(() => setStats({ total: 0 }));
  }, [API]);

  return (
    <main className="app-main">
      <section className="panel" style={{ maxWidth: '100%' }}>
        <p style={{ margin: 0, fontSize: '1rem', color: '#333' }}>
          This portal enables citizens to submit civic complaints and monitor resolution status.
          Complaints are validated and classified by the system; you can register, track, and view the public feed.
        </p>
      </section>

      <h2 className="section-title">How CivicLens Works</h2>
      <div className="panel">
        <ol style={{ margin: 0, paddingLeft: '1.25rem' }}>
          <li>Register a complaint with title, description, optional voice input, language, location on map, and evidence images.</li>
          <li>The system validates the description and suggests a category with a confidence score.</li>
          <li>You receive a complaint ID and SLA deadline. Use Track Complaint to view status.</li>
          <li>Status moves from Registered → In Progress → Resolved. Email notifications are sent on registration and resolution.</li>
        </ol>
      </div>

      <h2 className="section-title">Governance Statistics</h2>
      <div className="stats-row">
        <div className="stat-panel">
          <div className="value">{stats?.total ?? '—'}</div>
          <div className="label">Complaints in system</div>
        </div>
        <div className="stat-panel">
          <div className="value">7 / 15 / 30</div>
          <div className="label">SLA options (days)</div>
        </div>
      </div>

      <div className="panel">
        <h2>SLA Policy</h2>
        <p style={{ margin: 0 }}>
          At registration you may select a resolution deadline of 7, 15, or 30 days.
          The system will notify you when the complaint is registered and when it is resolved.
          If the SLA is exceeded, an additional notification is sent.
        </p>
      </div>

      <p style={{ marginTop: '1rem' }}>
        <Link to="/register">Register a complaint</Link> · <Link to="/track">Track complaint</Link> · <Link to="/community">Community feed</Link>
      </p>
    </main>
  );
}
