import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

const ADMIN_ROLES = new Set(['superadmin', 'admin', 'blog_manager']);
const DASHBOARD_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes inactivity auto-logout across all dashboards
const LAST_ACTIVITY_KEY = 'bba_last_activity_at';

const isDashboardPath = (pathname = '') =>
  /^\/(admin|superadmin|blog-studio|blog-manager|tutor|student|parent)(\/|$)/i.test(pathname);

const isLiveClassroomPath = (pathname = '') =>
  /^\/classroom(\/|$)/i.test(pathname);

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

  // Automatic 15-minute inactivity auto-logout across ALL dashboards (Admin, Tutor, Student, Parent).
  // Tracks wall-clock timestamp so laptop sleep/wake is enforced accurately, while pausing during live /classroom sessions.
  useEffect(() => {
    if (!user || !token) return;

    const markActivity = () => {
      try {
        sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
      } catch {
        // ignore storage errors
      }
    };

    const getLastActivity = () => {
      try {
        const raw = Number(sessionStorage.getItem(LAST_ACTIVITY_KEY));
        return Number.isFinite(raw) && raw > 0 ? raw : Date.now();
      } catch {
        return Date.now();
      }
    };

    const performIdleLogout = () => {
      const pathname = window.location?.pathname || '/';
      if (isLiveClassroomPath(pathname)) {
        // Never kick a tutor or student out mid-lecture while watching/listening in a live class
        markActivity();
        return;
      }
      try {
        sessionStorage.removeItem(LAST_ACTIVITY_KEY);
      } catch {
        // ignore
      }
      logout();
      if (isDashboardPath(pathname)) {
        window.location.href = '/login?expired=inactivity';
      }
    };

    let idleTimer = null;
    let lastThrottle = 0;

    const scheduleCheck = () => {
      if (idleTimer) clearTimeout(idleTimer);
      const elapsed = Date.now() - getLastActivity();
      const remaining = Math.max(0, DASHBOARD_IDLE_TIMEOUT_MS - elapsed);
      if (remaining <= 0) {
        performIdleLogout();
        return;
      }
      idleTimer = setTimeout(performIdleLogout, remaining);
    };

    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastThrottle < 3000) return;
      lastThrottle = now;
      markActivity();
      scheduleCheck();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const pathname = window.location?.pathname || '/';
        if (!isLiveClassroomPath(pathname) && Date.now() - getLastActivity() >= DASHBOARD_IDLE_TIMEOUT_MS) {
          performIdleLogout();
        } else {
          scheduleCheck();
        }
      }
    };

    // Initialize activity timestamp on login/session start if not already stale
    const initialElapsed = Date.now() - getLastActivity();
    if (
      sessionStorage.getItem(LAST_ACTIVITY_KEY) &&
      !isLiveClassroomPath(window.location?.pathname || '/') &&
      initialElapsed >= DASHBOARD_IDLE_TIMEOUT_MS
    ) {
      performIdleLogout();
      return;
    }
    markActivity();
    scheduleCheck();

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'pointerdown'];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // Periodic 30-second heartbeat catches laptop sleep/hibernation reliably
    const heartbeat = setInterval(() => {
      const pathname = window.location?.pathname || '/';
      if (isLiveClassroomPath(pathname)) {
        markActivity();
        return;
      }
      if (Date.now() - getLastActivity() >= DASHBOARD_IDLE_TIMEOUT_MS) {
        performIdleLogout();
      }
    }, 30000);

    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      clearInterval(heartbeat);
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user, token, logout]);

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
    isBlogManager: user?.role === 'blog_manager',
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
