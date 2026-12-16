import { createContext, useContext, useEffect, useState } from "react";
import { api, refresh, clearToken } from "../services";
import { clearCache } from "../components/ui";
import { clearUploads } from "../features/uploads";
const Ctx = createContext();
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false);
  useEffect(() => {
    refresh()
      .then((d) => setUser(d.user))
      .catch(() => { })
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    const expired = () => {
      wipeLocal().finally(() => setUser(null));
    };
    window.addEventListener("session-expired", expired);
    return () => window.removeEventListener("session-expired", expired);
  }, []);
  const login = async (body) =>
    setUser((await api("/auth/login", { method: "POST", body })).user);
  const wipeLocal = async () => {
    clearToken();
    clearCache();
    clearUploads();
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith("link:"))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {
      /* storage unavailable */
    }
    try {
      if (window.caches)
        await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    } catch {
      /* Cache Storage unavailable */
    }
  };
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      await wipeLocal();
      setUser(null);
    } // wiped even if the request fails
  };
  return (
    <Ctx.Provider value={{ user, setUser, ready, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}
