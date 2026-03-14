import { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

// In dev with Vite proxy, use same origin (''). Otherwise use env or default backend URL.
const API = (import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== '')
  ? import.meta.env.VITE_API_URL
  : (import.meta.env.DEV ? '' : 'http://localhost:5000');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('civiclens_user');
      const token = localStorage.getItem('civiclens_token');
      if (stored && token) {
        const u = JSON.parse(stored);
        return { ...u, token };
      }
    } catch (_) {}
    return null;
  });

  const login = useCallback(async (email, password) => {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Login failed');
    const u = data.user;
    const token = data.token;
    setUser({ ...u, token });
    localStorage.setItem('civiclens_user', JSON.stringify(u));
    localStorage.setItem('civiclens_token', token);
    return u;
  }, []);

  const signup = useCallback(async (email, password, full_name) => {
    const res = await fetch(`${API}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, full_name }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    return data;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('civiclens_user');
    localStorage.removeItem('civiclens_token');
  }, []);

  const getHeaders = useCallback(() => {
    if (!user?.token) return {};
    return { 'X-User-Id': String(user.id) };
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, getHeaders, API }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
