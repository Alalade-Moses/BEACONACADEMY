import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

const ADMIN_ROLES = new Set(['superadmin', 'admin']);
const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity sign-out for administrators

const readStoredSession = () => {
  try {
    // 1. Check sessionStorage first (mandatory ephemeral storage for Superadmin/Admin sessions)
    const sToken = sessionStorage.getItem('bba_token');
    const sUserRaw = sessionStorage.getItem('bba_user');
    if (sToken && sUserRaw) {
      return { token: sToken, user: JSON.parse(sUserRaw) };
    }

    // 2. Check localStorage for Student / Parent / Tutor sessions ONLY
    const lToken = localStorage.getItem('bba_token') || localStorage.getItem('edulearn_token');
    const lUserRaw = localStorage.getItem('bba_user') || localStorage.getItem('edulearn_user');
    if (lToken && lUserRaw) {
      const parsed = JSON.parse(lUserRaw);
      // Security hardening: purge any legacy persistent localStorage admin session so closing
      // the browser or revisiting the domain from Google can NEVER silently reopen /admin!
      if (parsed && ADMIN_ROLES.has(parsed.role)) {
        localStorage.removeItem('bba_token');
        localStorage.removeItem('bba_user');
        localStorage.removeItem('edulearn_token');
        localStorage.removeItem('edulearn_user');
        return { token: null, user: null };
      }
      return { token: lToken, user: parsed };
    }
  } catch {
    try {
      sessionStorage.removeItem('bba_token');
      sessionStorage.removeItem('bba_user');
      localStorage.removeItem('bba_token');
      localStorage.removeItem('bba_user');
      localStorage.removeItem('edulearn_token');
      localStorage.removeItem('edulearn_user');
    } catch {
      // ignore storage errors
    }
  }
  return { token: null, user: null };
};

const persistSession = (newToken, newUser) => {
  // Always clear both storages first so stale roles never collide
  sessionStorage.removeItem('bba_token');
  sessionStorage.removeItem('bba_user');
  localStorage.removeItem('bba_token');
  localStorage.removeItem('bba_user');
  localStorage.removeItem('edulearn_token');
  localStorage.removeItem('edulearn_user');

  if (!newToken || !newUser) return;

  if (ADMIN_ROLES.has(newUser.role)) {
    // Superadmin/Admin sessions live ONLY in sessionStorage (cleared automatically on browser close)
    sessionStorage.setItem('bba_token', newToken);
    sessionStorage.setItem('bba_user', JSON.stringify(newUser));
  } else {
    localStorage.setItem('bba_token', newToken);
    localStorage.setItem('bba_user', JSON.stringify(newUser));
  }
};

export const AuthProvider = ({ children }) => {
  const initial = readStoredSession();
  const [user, setUser] = useState(initial.user);
  const [token, setToken] = useState(initial.token);
  const [loading, setLoading] = useState(true);
  const [sessionVerified, setSessionVerified] = useState(false);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionVerified(false);
    persistSession(null, null);
  }, []);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (!active) return;
          if (res.data.success && res.data.user) {
            setUser(res.data.user);
            persistSession(token, res.data.user);
            setSessionVerified(true);
          } else {
            logout();
          }
        } catch (err) {
          console.error('Session expired or invalid', err);
          if (active) logout();
        }
      } else {
        setSessionVerified(false);
      }
      if (active) setLoading(false);
    };

    checkAuth();
    return () => {
      active = false;
    };
  }, [token, logout]);

  // Automatic 30-minute idle sign-out for Superadmin/Admin accounts
  useEffect(() => {
    if (!user || !ADMIN_ROLES.has(user.role)) return;

    let idleTimer = null;
    const resetTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        logout();
      }, ADMIN_IDLE_TIMEOUT_MS);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, logout]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      persistSession(res.data.token, res.data.user);
      setToken(res.data.token);
      setUser(res.data.user);
      setSessionVerified(true);
      return res.data.user;
    }
    throw new Error(res.data.message || 'Login failed');
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data.success) {
      persistSession(res.data.token, res.data.user);
      setToken(res.data.token);
      setUser(res.data.user);
      setSessionVerified(true);
      return res.data.user;
    }
    throw new Error(res.data.message || 'Registration failed');
  };

  const registerJoint = async (jointData) => {
    const res = await api.post('/auth/register-joint', jointData);
    return res.data;
  };

  const updateUser = (updated) => {
    setUser(updated);
    if (token && updated) {
      persistSession(token, updated);
    }
  };

  const value = {
    user,
    token,
    loading,
    sessionVerified,
    login,
    register,
    registerJoint,
    logout,
    updateUser,
    isAuthenticated: Boolean(user && token),
    isAdmin: user?.role === 'superadmin',
    isTutor: user?.role === 'tutor',
    isStudent: user?.role === 'student',
    isParent: user?.role === 'parent'
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
