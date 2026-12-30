import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);
const savedToken = () => localStorage.getItem('shopsense_token') || sessionStorage.getItem('shopsense_token');
const savedUser = () => {
  try { return JSON.parse(localStorage.getItem('shopsense_user') || sessionStorage.getItem('shopsense_user') || 'null'); }
  catch { return null; }
};
const normaliseUser = user => user ? ({ id: user.id, fullName: user.fullName || user.full_name, email: user.email, role: user.role }) : null;

function persistSession(result, remember) {
  const storage = remember ? localStorage : sessionStorage;
  const otherStorage = remember ? sessionStorage : localStorage;
  otherStorage.removeItem('shopsense_token');
  otherStorage.removeItem('shopsense_user');
  storage.setItem('shopsense_token', result.token);
  storage.setItem('shopsense_user', JSON.stringify(normaliseUser(result.user)));
  return normaliseUser(result.user);
}

function clearStoredSession() {
  localStorage.removeItem('shopsense_token');
  localStorage.removeItem('shopsense_user');
  sessionStorage.removeItem('shopsense_token');
  sessionStorage.removeItem('shopsense_user');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(savedUser);
  const [loading, setLoading] = useState(Boolean(savedToken()));

  useEffect(() => {
    let alive = true;
    const token = savedToken();
    if (!token) {
      setLoading(false);
      return undefined;
    }
    api('/auth/me')
      .then(result => {
        if (!alive) return;
        const nextUser = normaliseUser(result.user);
        setUser(nextUser);
        const storage = localStorage.getItem('shopsense_token') ? localStorage : sessionStorage;
        storage.setItem('shopsense_user', JSON.stringify(nextUser));
      })
      .catch(err => {
        if (!alive) return;
        const status = err?.status;
        if (status === 401 || status === 403) {
          clearStoredSession();
          setUser(null);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const login = async (email, password, remember = false) => {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, remember }) });
    const nextUser = persistSession(result, remember);
    setUser(nextUser);
    return nextUser;
  };

  const googleLogin = async (credential, remember = false) => {
    const result = await api('/auth/google', { method: 'POST', body: JSON.stringify({ credential, remember }) });
    const nextUser = persistSession(result, remember);
    setUser(nextUser);
    return nextUser;
  };

  const register = async payload => api('/auth/register', { method: 'POST', body: JSON.stringify(payload) });

  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* local sign-out still completes */ }
    clearStoredSession();
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, login, googleLogin, register, logout, setUser }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);