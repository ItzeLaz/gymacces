import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.js';
import { getStoredToken, setNoticePendingHandler, setUnauthenticatedHandler } from '../api/client.js';

const TOKEN_KEY = 'gym_token';
const AuthContext = createContext(null);

function storeToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // sessionStorage no disponible: la sesión dura solo mientras la página esté abierta
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const logout = useCallback(() => {
    storeToken(null);
    setToken(null);
    setUser(null);
  }, []);

  // Cualquier 401 de sesión inválida cierra la sesión (research R-04)
  useEffect(() => {
    setUnauthenticatedHandler(logout);
    return () => setUnauthenticatedHandler(null);
  }, [logout]);

  // Si el aviso cambia durante la sesión, el backend responde 403 PRIVACY_NOTICE_PENDING y la
  // aplicación lleva a la pantalla de aceptación (feature 006, US5-4)
  useEffect(() => {
    setNoticePendingHandler(() => setUser((actual) => (actual ? { ...actual, aviso_pendiente: true } : actual)));
    return () => setNoticePendingHandler(null);
  }, []);

  // Vuelve a leer el usuario, por ejemplo después de aceptar el aviso
  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe(getStoredToken());
    setUser(me);
    return me;
  }, []);

  // Recupera la sesión al recargar la página
  useEffect(() => {
    if (!token || user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    authApi
      .getMe(token)
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, user, logout]);

  const login = useCallback(async (correo, password) => {
    const result = await authApi.login(correo, password);
    storeToken(result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, logout, refreshUser }),
    [user, token, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}

// Usuario actual o null si el componente se dibuja fuera de AuthProvider. Solo para detalles
// visuales (por ejemplo, el saludo del dashboard); los permisos siguen usando useAuth
export function useCurrentUser() {
  return useContext(AuthContext)?.user ?? null;
}
