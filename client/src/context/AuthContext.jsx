import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../api/client';
import {
  clearStoredToken,
  getCachedToken,
  initTokenStorage,
  setStoredToken,
} from '../utils/tokenStorage';

function getDeviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getCachedToken());
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [levelUpNotice, setLevelUpNotice] = useState(null);

  const logout = useCallback(async () => {
    await clearStoredToken();
    setToken(null);
    setUser(null);
    setAuthError('');
    setLevelUpNotice(null);
  }, []);

  const setUserData = useCallback((nextUser) => {
    if (nextUser) {
      setUser(nextUser);
    }
  }, []);

  const triggerLevelUp = useCallback((notice) => {
    setLevelUpNotice(notice);
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUpNotice(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getCachedToken() ?? (await initTokenStorage());
    if (!activeToken) {
      setToken(null);
      setLoading(false);
      return null;
    }

    setToken(activeToken);
    try {
      setLoading(true);
      const { data } = await api.get('/auth/me');
      let nextUser = data.user;
      const deviceTz = getDeviceTimeZone();
      if (nextUser?.timezone === 'UTC' && deviceTz && deviceTz !== 'UTC') {
        try {
          const synced = await api.patch('/status/settings', { timezone: deviceTz });
          if (synced?.data?.user) {
            nextUser = synced.data.user;
          }
        } catch {
          // Non-fatal timezone sync failure
        }
      }
      setUser(nextUser);
      setAuthError('');
      return nextUser;
    } catch (err) {
      if (err?.response?.status === 401) {
        await logout();
      } else {
        setAuthError(extractErrorMessage(err, 'Unable to verify your session.'));
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    let active = true;

    async function hydrateAuth() {
      const stored = await initTokenStorage();
      if (!active) return;

      if (stored) {
        setToken(stored);
        await refreshUser();
      } else {
        setLoading(false);
      }

      if (Capacitor.isNativePlatform()) {
        SplashScreen.hide().catch(() => {});
      }
    }

    hydrateAuth();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
      timezone: getDeviceTimeZone(),
    });
    await setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setAuthError('');
    return data.user;
  }, []);

  const register = useCallback(async ({ username, email, password }) => {
    const { data } = await api.post('/auth/register', {
      username,
      email,
      password,
      timezone: getDeviceTimeZone(),
    });
    await setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setAuthError('');
    return data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authError,
        levelUpNotice,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshUser,
        setUserData,
        triggerLevelUp,
        dismissLevelUp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
