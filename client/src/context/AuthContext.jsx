import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // If a token exists we must verify it before deciding to show login or the app.
  const [loading, setLoading] = useState(() => !!getToken());
  const [sessionExpired, setSessionExpired] = useState(false);

  // Any authenticated request that returns 401 clears the session; route guards then redirect to /login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSessionExpired(true);
    });
    return () => setUnauthorizedHandler(() => {});
  }, []);

  useEffect(() => {
    if (!getToken()) return undefined;
    let cancelled = false;
    api.get('/auth/me', { skipAuthRedirect: true })
      .then((d) => { if (!cancelled) setUser(d.user); })
      .catch(() => { if (!cancelled) setToken(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await api.post('/auth/login', { email, password }, { skipAuthRedirect: true });
    setToken(d.token);
    setSessionExpired(false);
    setUser(d.user);
    return d.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const d = await api.post('/auth/signup', payload, { skipAuthRedirect: true });
    setToken(d.token);
    setSessionExpired(false);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionExpired(false);
  }, []);

  const updateUser = useCallback((patch) => setUser((u) => (u ? { ...u, ...patch } : u)), []);

  const value = useMemo(
    () => ({ user, loading, sessionExpired, login, signup, logout, updateUser }),
    [user, loading, sessionExpired, login, signup, logout, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
