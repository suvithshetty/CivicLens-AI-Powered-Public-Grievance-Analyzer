import { useAuth } from '../context/AuthContext';
import '../css/global.css';

export default function Profile() {
  const { user } = useAuth();
  if (!user) {
    return (
      <main className="app-main">
        <div className="panel">Please log in to view profile.</div>
      </main>
    );
  }
  return (
    <main className="app-main">
      <h2 className="section-title">Profile</h2>
      <div className="panel" style={{ maxWidth: '400px' }}>
        <p><strong>Name:</strong> {user.full_name}</p>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Role:</strong> {user.role}</p>
      </div>
    </main>
  );
}
