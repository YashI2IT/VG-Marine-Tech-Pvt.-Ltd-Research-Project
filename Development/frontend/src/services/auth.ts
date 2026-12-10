import { api } from "@/lib/api";
import { isAxiosError } from "axios";

let cachedUser: AuthUser | null = null;
let cachedAtMs = 0;
let inFlightSession: Promise<AuthUser> | null = null;
const SESSION_CACHE_TTL_MS = 15000;

export function clearSessionCache() {
  cachedUser = null;
  cachedAtMs = 0;
  inFlightSession = null;
}

export type LoginPayload = {
  email: string;
  password: string;
  rememberMe?: boolean;
};

export type RegisterPayload = {
  name?: string;
  email: string;
  password: string;
  role?: string;
};

export type AuthUser = {
  id: number;
  email: string;
  role: string;
  name?: string;
  tenantId?: number;
  onboardingCompleted?: boolean;
};

export function classifyAuthError(err: unknown): { kind: "invalid" | "server" | "network" | "validation" | "conflict"; message: string } {
  if (isAxiosError(err)) {
    if (!err.response) {
      return { kind: "network", message: "Network error. Check that the API is reachable." };
    }
    if (err.response.status === 409) {
      return { kind: "conflict", message: err.response.data?.error || "An account with this email already exists." };
    }
    if (err.response.status === 401) {
      return { kind: "invalid", message: err.response.data?.error || "Invalid credentials." };
    }
    if (err.response.status === 400 || err.response.status === 403) {
      return { kind: "validation", message: err.response.data?.error || "Please check the form fields." };
    }
    if (err.response.status === 429) {
      return { kind: "server", message: err.response.data?.error || "Too many attempts. Please wait a moment." };
    }
    return { kind: "server", message: err.response.data?.error || "Server error. Try again." };
  }
  return { kind: "server", message: "Unexpected error" };
}

export async function login(payload: LoginPayload) {
  clearSessionCache();
  const { data } = await api.post<{ message: string; user: AuthUser }>("/auth/login", payload);
  cachedUser = data.user;
  cachedAtMs = Date.now();
  return data;
}

export async function register(payload: RegisterPayload) {
  clearSessionCache();
  const { data } = await api.post<{ message: string; user: AuthUser }>("/auth/register", payload);
  cachedUser = data.user;
  cachedAtMs = Date.now();
  return data;
}

export async function logout() {
  clearSessionCache();
  await api.post("/auth/logout");
}

export async function getSession(forceRefresh = false): Promise<AuthUser> {
  const now = Date.now();
  if (!forceRefresh && cachedUser && now - cachedAtMs < SESSION_CACHE_TTL_MS) {
    return cachedUser;
  }
  if (inFlightSession) {
    return inFlightSession;
  }
  inFlightSession = api
    .get<{ user: AuthUser }>("/auth/me")
    .then(({ data }) => {
      cachedUser = data.user;
      cachedAtMs = Date.now();
      return data.user;
    })
    .catch((err) => {
      clearSessionCache();
      throw err;
    })
    .finally(() => {
      inFlightSession = null;
    });
  return inFlightSession;
}

export async function requestPasswordReset(email: string) {
  const { data } = await api.post<{ message: string }>("/auth/forgot-password", { email });
  return data;
}
