import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [authError, setAuthError] = useState('');

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setAuthError('');
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setAuthError('');
      return data.user;
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
      } else {
        setAuthError(extractErrorMessage(err, 'Unable to verify your session.'));
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (getStoredToken()) {
      refreshUser();
    } else {
      setLoading(false);
    }
  }, [refreshUser]);

  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setAuthError('');
    return data.user;
  }, []);

  const register = useCallback(async ({ username, email, password }) => {
    const { data } = await api.post('/auth/register', { username, email, password });
    setStoredToken(data.token);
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
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshUser,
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
