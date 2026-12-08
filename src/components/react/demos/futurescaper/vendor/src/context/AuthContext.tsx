import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  fetchMe, logout as apiLogout, deleteAccount as apiDeleteAccount, loginUrl, type AuthUser,
} from '../api/auth';
import { clearDraft, setDraftOwner, isDraftForeignTo } from '../utils/draftStore';
import { DRAFT_CLEARED_FOREIGN_EVENT } from './ReportSession';

export { DRAFT_CLEARED_FOREIGN_EVENT };

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  login: (provider?: 'google' | 'linkedin', next?: string, opts?: { marketing?: boolean }) => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  refresh: (background?: boolean) => Promise<void>;
}

const DEFAULT: AuthState = {
  user: null,
  loading: false,
  login: () => {},
  logout: async () => {},
  deleteAccount: async () => false,
  refresh: async () => {},
};

const AuthContext = createContext<AuthState>(DEFAULT);

/** Minimum milliseconds between two /me re-checks on window focus. */
export const FOCUS_REFRESH_MIN_INTERVAL_MS = 30_000;

function sameUser(a: AuthUser | null, b: AuthUser | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.id === b.id && a.tier === b.tier && a.email === b.email
    && a.name === b.name && a.picture === b.picture;
}

/** Provides the signed-in user from /api/auth/me, with login, logout and account deletion. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const lastRefreshRef = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  useEffect(() => { pathRef.current = location.pathname; }, [location.pathname]);
  const navigateRef = useRef(navigate);
  useEffect(() => { navigateRef.current = navigate; }, [navigate]);

  const refresh = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    lastRefreshRef.current = Date.now();
    const me = await fetchMe();
    if (me && isDraftForeignTo(me.id)) {
      clearDraft();
      window.dispatchEvent(new Event(DRAFT_CLEARED_FOREIGN_EVENT));
      if (pathRef.current === '/map' || pathRef.current === '/report') {
        navigateRef.current('/dashboard?draft=cleared', { replace: true });
      }
    }
    setDraftOwner(me?.id ?? null);
    setUser((prev) => (sameUser(prev, me) ? prev : me));
    if (!background) setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastRefreshRef.current < FOCUS_REFRESH_MIN_INTERVAL_MS) return;
      void refresh(true);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const login = useCallback((provider: 'google' | 'linkedin' = 'google', next?: string, opts?: { marketing?: boolean }) => {
    const dest = next ?? (window.location.pathname + window.location.search);
    window.location.href = loginUrl(provider, dest, opts);
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    clearDraft();
    setDraftOwner(null);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    const ok = await apiDeleteAccount();
    if (ok) {
      clearDraft();
      setDraftOwner(null);
      setUser(null);
    }
    return ok;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, deleteAccount, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Reads the auth state. Outside an AuthProvider it returns a signed-out default. */
export function useAuth(): AuthState {
  return useContext(AuthContext);
}
