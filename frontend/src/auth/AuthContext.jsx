import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { tokenStore } from '../api/client';
import { authApi } from '../api/endpoints';

const AuthContext = createContext(null);

/**
 * status: 'checking' (validating a stored token) | 'authenticated' | 'anonymous'
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(tokenStore.get() ? 'checking' : 'anonymous');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
    queryClient.clear(); // never show one hospital's cached data to the next login
  }, [queryClient]);

  // Validate a stored token on first load.
  useEffect(() => {
    if (status !== 'checking') return;
    authApi
      .me()
      .then((me) => {
        setUser(me);
        setStatus('authenticated');
      })
      .catch(logout);
  }, [status, logout]);

  // Any 401 from the API logs the user out.
  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('hms:unauthorized', onUnauthorized);
    return () => window.removeEventListener('hms:unauthorized', onUnauthorized);
  }, [logout]);

  const login = useCallback(
    async (email, password) => {
      const res = await authApi.login(email, password);
      queryClient.clear();
      tokenStore.set(res.accessToken);
      setUser(res.user);
      setStatus('authenticated');
      return res.user;
    },
    [queryClient],
  );

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
