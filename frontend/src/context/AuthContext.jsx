import { createContext, useContext, useState, useEffect } from 'react'

const API_BASE = '/api'
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchWithCreds = (url, options = {}) => {
    return fetch(url, { ...options, credentials: 'include' })
  }

  const refreshMe = async () => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    try {
      const res = await fetchWithCreds(`${API_BASE}/auth/me`, { signal: controller.signal })
      clearTimeout(timeout)
      if (!res.ok) {
        setUser(null)
        return null
      }
      const data = await res.json()
      setUser(data.user)
      return data.user
    } catch (e) {
      clearTimeout(timeout)
      if (e.name === 'AbortError') setUser(null)
      throw e
    }
  }

  useEffect(() => {
    refreshMe()
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const res = await fetchWithCreds(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Login failed')
    setUser(data.user)
    return data
  }

  const signup = async (name, email, password, role = 'citizen', area) => {
    let res, data
    const body = { name, email, password }
    if (role === 'worker' && area) { body.role = 'worker'; body.area = area }
    try {
      res = await fetchWithCreds(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      data = await res.json().catch(() => ({}))
    } catch (err) {
      throw new Error(err.message?.includes('fetch') ? 'Cannot reach server. Is the backend running on port 3001?' : (err.message || 'Registration failed'))
    }
    if (!res.ok) throw new Error(data.error || 'Registration failed')
    setUser(data.user)
    return data
  }

  const logout = async () => {
    await fetchWithCreds(`${API_BASE}/auth/logout`, { method: 'POST' })
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, fetchWithCreds, refreshMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
