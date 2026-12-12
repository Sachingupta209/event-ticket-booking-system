import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { loginUser, registerUser } from '../api/authApi';
import { setUnauthorizedHandler } from '../api/client';
import { AuthUser } from '../types/auth';

const TOKEN_STORAGE_KEY = 'eventhub_token';
const USER_STORAGE_KEY = 'eventhub_user';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  sessionMessage: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  clearSessionMessage: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Checks JWT expiration when the stored token is a standard 3-segment JWT.
 */
function isJwtExpired(token: string): boolean {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return false;
  }
  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as { exp?: unknown };
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return true;
  }
}

function loadStoredAuth(): { token: string | null; user: AuthUser | null; expired: boolean } {
  const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
  const storedUserRaw = localStorage.getItem(USER_STORAGE_KEY);

  if (!storedToken || !storedUserRaw) {
    return { token: null, user: null, expired: false };
  }

  if (isJwtExpired(storedToken)) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    return { token: null, user: null, expired: true };
  }

  try {
    const parsedUser = JSON.parse(storedUserRaw) as Partial<AuthUser>;
    if (
      typeof parsedUser.id === 'number' &&
      typeof parsedUser.name === 'string' &&
      typeof parsedUser.email === 'string' &&
      (parsedUser.role === 'user' || parsedUser.role === 'admin')
    ) {
      return {
        token: storedToken,
        user: parsedUser as AuthUser,
        expired: false,
      };
    }
  } catch {
    // Fall through to cleanup
  }

  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  return { token: null, user: null, expired: false };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => loadStoredAuth(), []);
  const [token, setToken] = useState<string | null>(initial.token);
  const [user, setUser] = useState<AuthUser | null>(initial.user);
  const [sessionMessage, setSessionMessage] = useState<string | null>(
    initial.expired ? 'Your session has expired. Please sign in again.' : null,
  );

  const clearAuthState = useCallback((message: string | null = null) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSessionMessage(message);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthState('Your session has expired. Please sign in again.');
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearAuthState]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await loginUser(email.trim(), password);
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setSessionMessage(null);
    return data.user;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await registerUser(name.trim(), email.trim(), password);
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthState(null);
  }, [clearAuthState]);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      sessionMessage,
      login,
      register,
      logout,
      clearSessionMessage,
    }),
    [user, token, sessionMessage, login, register, logout, clearSessionMessage],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
