import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";

const rawBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const API_BASE_URL = rawBase.endsWith("/api") ? rawBase : `${rawBase.replace(/\/+$/, "")}/api`;

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

export type CachedGetConfig = AxiosRequestConfig<any> & {
  noDedup?: boolean;
  cacheTtlMs?: number;
};

// Coalesce concurrent identical GET calls and support opt-in short-lived caching for redirects
const inFlightGets = new Map<string, Promise<AxiosResponse<any>>>();
const cachedGets = new Map<string, { expiresAt: number; response: AxiosResponse<any> }>();
const rawGet = api.get.bind(api);

export function clearApiReadCache() {
  cachedGets.clear();
}

export async function cachedApiGet<T = any>(url: string, cacheTtlMs = 3000, config?: AxiosRequestConfig<any>): Promise<AxiosResponse<T>> {
  const key = `${url}::${JSON.stringify(config?.params || {})}`;
  if (cacheTtlMs > 0) {
    const cached = cachedGets.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.response as AxiosResponse<T>;
    }
    cachedGets.delete(key);
  }
  const res = await api.get<T>(url, config);
  if (cacheTtlMs > 0) {
    cachedGets.set(key, { expiresAt: Date.now() + cacheTtlMs, response: res });
  }
  return res;
}

api.get = ((
  url: string,
  config?: AxiosRequestConfig<any> & { noDedup?: boolean }
) => {
  if (config?.noDedup || config?.responseType === "blob") {
    return rawGet(url, config);
  }
  const key = `${url}::${JSON.stringify(config?.params || {})}`;
  const existing = inFlightGets.get(key);
  if (existing) {
    return existing;
  }
  const req = rawGet(url, config).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, req);
  return req;
}) as typeof api.get;

let csrfTokenMemory: string | null = null;

function readBrowserCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) return null;
  const target = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      return decodeURIComponent(trimmed.slice(target.length));
    }
  }
  return null;
}

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (method !== "get" && method !== "head" && method !== "options") {
    cachedGets.clear();
    const csrfToken = readBrowserCookie("csrf_token") || csrfTokenMemory;
    if (csrfToken) {
      config.headers = config.headers || {};
      (config.headers as Record<string, string>)["X-CSRF-Token"] = csrfToken;
    }
  }
  return config;
});

export function extractApiErrorMessage(err: unknown, fallback = "Operation failed. Please try again."): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = err.response?.data?.error || err.response?.data?.message;
    if (typeof serverMsg === "string" && serverMsg.trim()) return serverMsg;
    if (!err.response) return "Network error: unable to reach API server.";
    if (err.response.status === 401) return "Your session has expired. Please sign in again.";
    if (err.response.status === 403) return "Access denied for this resource.";
    if (err.response.status === 429) return "Too many requests. Please wait a moment and retry.";
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

api.interceptors.response.use(
  (response) => {
    const token = response.headers?.["x-csrf-token"];
    if (typeof token === "string" && token.trim()) {
      csrfTokenMemory = token.trim();
    }
    return response;
  },
  (error) => Promise.reject(error)
);
