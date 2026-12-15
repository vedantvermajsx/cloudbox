import { createContext, useContext, useEffect, useState } from 'react';
import { api, refresh, clearToken } from '../services';
const Ctx = createContext();
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false);
  useEffect(() => { refresh().then(d => setUser(d.user)).catch(() => {}).finally(() => setReady(true)); }, []);
  useEffect(() => {
    const expired = () => { clearToken(); setUser(null); };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  const login = async body => setUser((await api('/auth/login', { method: 'POST', body })).user);
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); clearToken(); setUser(null); };
  return <Ctx.Provider value={{ user, setUser, ready, login, logout }}>{children}</Ctx.Provider>;
}
