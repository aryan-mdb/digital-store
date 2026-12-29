import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('auth_token')
    if (!token) {
      setLoading(false)
      return
    }

    const cached = localStorage.getItem('auth_user')
    if (cached) {
      try {
        setUser(JSON.parse(cached))
      } catch {
        // ignore malformed cache
      }
    }

    authService
      .me()
      .then(({ data }) => {
        setUser(data)
        localStorage.setItem('auth_user', JSON.stringify(data))
      })
      .catch(() => {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('auth_user')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  // Every way in returns the same { user, token }.
  const signIn = useCallback(async (request) => {
    const { data } = await request
    localStorage.setItem('auth_token', data.token)
    localStorage.setItem('auth_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])
  const login = useCallback((payload) => signIn(authService.login(payload)), [signIn])
  const register = useCallback((payload) => signIn(authService.register(payload)), [signIn])
  const googleLogin = useCallback((payload) => signIn(authService.google(payload)), [signIn])
  const resetPassword = useCallback((payload) => signIn(authService.resetPassword(payload)), [signIn])

  const logout = useCallback(async () => {
    // Clear the local session even when the server is unavailable.
    try {
      await authService.logout()
    } catch {
      // even if the API call fails, clear local session
    }
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const { data } = await authService.me()
    setUser(data)
    localStorage.setItem('auth_user', JSON.stringify(data))
    return data
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, googleLogin, resetPassword, logout, refreshUser, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
