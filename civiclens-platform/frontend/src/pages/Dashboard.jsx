import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function Dashboard() {
  const { API, getHeaders, user } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const h = getHeaders();
    if (!h['X-User-Id']) {
      setLoading(false);
      return;
    }
    fetch(`${API}/api/complaints/my`, { headers: h })
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [API, getHeaders]);

  const byStatus = items.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});
  const chartData = {
    labels: Object.keys(byStatus).length ? Object.keys(byStatus) : ['No data'],
    datasets: [
      {
        label: 'Complaints by status',
        data: Object.keys(byStatus).length ? Object.values(byStatus) : [0],
        backgroundColor: 'rgba(26, 54, 93, 0.7)',
      },
    ],
  };

  const statusClass = (s) => {
    if (s === 'Resolved') return 'badge-resolved';
    if (s === 'In Progress') return 'badge-progress';
    return 'badge-registered';
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Citizen Dashboard</h2>
      {!user && (
        <div className="panel">
          <p>Please log in to view your complaint history.</p>
          <Link to="/login">Login</Link>
        </div>
      )}
      {user && (
        <>
          <div className="stats-row">
            <div className="stat-panel">
              <div className="value">{total}</div>
              <div className="label">Your complaints</div>
            </div>
          </div>
          {items.length > 0 && (
            <div className="panel" style={{ marginBottom: '1rem' }}>
              <h2>Complaints by status</h2>
              <div style={{ height: 220 }}>
                <Bar
                  data={chartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true } },
                  }}
                />
              </div>
            </div>
          )}
          <div className="panel">
            <h2>Complaint history</h2>
            {loading && <p>Loading…</p>}
            {!loading && items.length === 0 && <p>No complaints yet. <Link to="/register">Register a complaint</Link>.</p>}
            {!loading && items.length > 0 && (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>SLA</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => (
                    <tr key={c.id}>
                      <td>{c.complaint_id}</td>
                      <td>{c.title}</td>
                      <td>{c.category ?? '—'}</td>
                      <td><span className={`badge ${statusClass(c.status)}`}>{c.status}</span></td>
                      <td>{c.sla_deadline ? new Date(c.sla_deadline).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </main>
  );
}
