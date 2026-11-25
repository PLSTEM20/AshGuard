import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, errorMessage } from "../api";
import type { User } from "../types";

interface AuthResponse {
  user: User;
  unreadCount?: number;
  redirect?: string;
}

interface AuthContextValue {
  user: User | null;
  unreadCount: number;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    teamCode?: string;
    city?: string;
  }) => Promise<AuthResponse>;
  registerProfessional: (input: {
    name: string;
    email: string;
    password: string;
    organizationId: number;
    accessCode: string;
    title?: string;
    city?: string;
  }) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshUnread: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const data = await api.get<{ user: User | null; unreadCount?: number }>("/api/auth/me");
      setUser(data.user);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      setUser(null);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<AuthResponse>("/api/auth/login", { email, password });
    setUser(data.user);
    setUnreadCount(data.unreadCount ?? 0);
    return data;
  }, []);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      teamCode?: string;
      city?: string;
    }) => {
      const data = await api.post<AuthResponse>("/api/auth/register", input);
      setUser(data.user);
      setUnreadCount(0);
      return data;
    },
    [],
  );

  const registerProfessional = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      organizationId: number;
      accessCode: string;
      title?: string;
      city?: string;
    }) => {
      const data = await api.post<AuthResponse>("/api/auth/register-professional", input);
      setUser(data.user);
      setUnreadCount(0);
      return data;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } catch (error) {
      console.warn(errorMessage(error));
    }
    setUser(null);
    setUnreadCount(0);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<{ user: User | null; unreadCount?: number }>("/api/auth/me");
      setUser(data.user);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Keep the current session state on transient network errors.
    }
  }, []);

  const refreshUnread = useCallback(async () => {
    try {
      const data = await api.get<{ user: User | null; unreadCount?: number }>("/api/auth/me");
      if (data.user) setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // The bell count is non-critical.
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      unreadCount,
      loading,
      login,
      register,
      registerProfessional,
      logout,
      refresh,
      refreshUnread,
      setUser,
    }),
    [
      user,
      unreadCount,
      loading,
      login,
      register,
      registerProfessional,
      logout,
      refresh,
      refreshUnread,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
