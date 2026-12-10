import crypto from "crypto";
import { Request, Response, NextFunction } from "express";

export const CSRF_COOKIE_NAME = "csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";

const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const CSRF_EXEMPT_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/billing/webhook",
  "/api/trustsense/telemetry/ingest",
  "/api/api/trustsense/telemetry/ingest",
];

/**
 * Resolves exact allowed origins from configuration without wildcard reflection.
 */
export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const configuredFrontend = process.env.FRONTEND_URL?.trim();
  if (configuredFrontend) {
    allowed.add(configuredFrontend.replace(/\/+$/, ""));
  } else {
    allowed.add("http://localhost:3000");
  }

  const extra = process.env.CORS_ALLOWED_ORIGINS?.split(",") || [];
  for (const item of extra) {
    const cleaned = item.trim().replace(/\/+$/, "");
    if (cleaned) allowed.add(cleaned);
  }

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
    allowed.add("http://localhost:3010");
    allowed.add("http://127.0.0.1:3010");
  }

  return allowed;
}

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, "");
  return getAllowedOrigins().has(normalized);
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function setCsrfCookie(res: Response, existingToken?: string): string {
  const token = existingToken && /^[a-f0-9]{64}$/i.test(existingToken) ? existingToken : generateCsrfToken();
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.setHeader("X-CSRF-Token", token);
  return token;
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Double-Submit Cookie CSRF guard for cookie-authenticated state-changing endpoints.
 * Non-cookie API clients authenticating purely with Authorization: Bearer headers are unaffected.
 */
export function requireCsrf(req: Request, res: Response, next: NextFunction) {
  if (SAFE_HTTP_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  const pathOnly = (req.originalUrl || req.path || "").split("?")[0];
  if (CSRF_EXEMPT_PATHS.some((p) => pathOnly === p || pathOnly.startsWith(p + "/"))) {
    return next();
  }

  // API/CLI callers using explicit Bearer tokens without ambient browser cookies bypass CSRF checks
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return next();
  }

  // Only enforce CSRF validation when an authenticated session cookie is attached
  const sessionCookie = req.cookies?.token;
  if (!sessionCookie) {
    return next();
  }

  const origin = (req.headers.origin || "") as string;
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: "Forbidden: Cross-site request origin rejected." });
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];
  if (typeof cookieToken !== "string" || typeof headerToken !== "string" || !timingSafeMatch(cookieToken, headerToken)) {
    return res.status(403).json({ error: "Forbidden: Missing or invalid CSRF security token." });
  }

  return next();
}

/**
 * Prevents CSV / Spreadsheet Formula Injection (CWE-1236) by neutralizing dangerous prefixes.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Strips path separators and header-injection characters from Content-Disposition filenames.
 */
export function safeFilename(raw: string, fallback = "download"): string {
  const cleaned = String(raw || fallback)
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/\.{2,}/g, "_");
  return cleaned || fallback;
}
