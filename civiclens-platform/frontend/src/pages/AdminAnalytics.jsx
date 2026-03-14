import { useState, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

export default function AdminAnalytics() {
  const { API, getHeaders } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/admin/stats`, { headers: getHeaders() })
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setStats({}));
  }, [API, getHeaders]);

  const byCategory = stats?.by_category || {};
  const byStatus = stats?.by_status || {};
  const pieData = {
    labels: Object.keys(byCategory).length ? Object.keys(byCategory) : ['No data'],
    datasets: [
      {
        data: Object.keys(byCategory).length ? Object.values(byCategory) : [1],
        backgroundColor: ['#1a365d', '#2c5282', '#2b6cb0', '#3182ce', '#4299e1', '#63b3ed'],
      },
    ],
  };
  const barData = {
    labels: Object.keys(byStatus).length ? Object.keys(byStatus) : ['No data'],
    datasets: [
      {
        label: 'By status',
        data: Object.keys(byStatus).length ? Object.values(byStatus) : [0],
        backgroundColor: 'rgba(26, 54, 93, 0.7)',
      },
    ],
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Analytics</h2>
      <div className="stats-row">
        <div className="stat-panel">
          <div className="value">{stats?.total_complaints ?? 0}</div>
          <div className="label">Total complaints</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        <div className="panel">
          <h2>Category distribution</h2>
          <div style={{ height: 280 }}>
            <Pie
              data={pieData}
              options={{ responsive: true, maintainAspectRatio: false }}
            />
          </div>
        </div>
        <div className="panel">
          <h2>Status distribution</h2>
          <div style={{ height: 280 }}>
            <Bar
              data={barData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
