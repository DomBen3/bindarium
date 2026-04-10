import { useState, useCallback } from 'react';
import * as api from '../api';

const STORAGE_KEY = 'binder-user';

export function useAuth() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
    } catch { return null; }
  });

  const login = useCallback(async (credential) => {
    const data = await api.googleLogin(credential);
    if (data?.user) {
      setUser(data.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { user, login, logout };
}
