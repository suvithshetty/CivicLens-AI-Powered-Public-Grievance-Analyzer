import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const isCitizen = user && !isAdmin;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="nav-wrap">
      <div className="nav-inner">
        <Link to="/" className="nav-brand" style={{ color: 'inherit', textDecoration: 'none' }}>
          <span className="title">CivicLens</span>
          <span className="subtitle">Municipal Complaint & Service Portal</span>
        </Link>
        <nav className="nav-links">
          <Link to="/">Home</Link>

          {!user && (
            <>
              <Link to="/register">Register Complaint</Link>
              <Link to="/track">Track Complaint</Link>
              <Link to="/community">Community</Link>
              <Link to="/assistant">Help Assistant</Link>
              <Link to="/login">Login</Link>
            </>
          )}

          {isCitizen && (
            <>
              <Link to="/register">Register Complaint</Link>
              <Link to="/track">Track Complaint</Link>
              <Link to="/community">Community</Link>
              <Link to="/assistant">Help Assistant</Link>
              <Link to="/dashboard">Citizen Dashboard</Link>
              <Link to="/profile">Profile</Link>
              <button type="button" onClick={handleLogout}>Logout</button>
            </>
          )}

          {isAdmin && (
            <>
              <Link to="/admin">Admin Dashboard</Link>
              <Link to="/admin/complaints">Complaint Management</Link>
              <Link to="/admin/analytics">Analytics</Link>
              <button type="button" onClick={handleLogout}>Logout</button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
