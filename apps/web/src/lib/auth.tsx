"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { AuthResponse, PublicUser } from "@avalon/types";
import { apiFetch, clearToken, getToken, setToken } from "./api";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    username: string,
    password: string,
  ) => Promise<void>;
  /** Auto-alta como creador: refresca token y usuario con el rol nuevo. */
  becomeCreator: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Al cargar, si hay token intenta recuperar el perfil.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<PublicUser>("/users/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const handleAuth = useCallback((res: AuthResponse) => {
    setToken(res.accessToken);
    setUser(res.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      handleAuth(res);
    },
    [handleAuth],
  );

  const register = useCallback(
    async (email: string, username: string, password: string) => {
      const res = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, username, password }),
      });
      handleAuth(res);
    },
    [handleAuth],
  );

  const becomeCreator = useCallback(async () => {
    const res = await apiFetch<AuthResponse>("/creator/enroll", {
      method: "POST",
    });
    handleAuth(res); // token nuevo con rol CREATOR
  }, [handleAuth]);

  const logout = useCallback(() => {
    // Revoca el refresh en el servidor (best-effort) y limpia el estado local.
    apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    clearToken();
    setUser(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, becomeCreator, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
