import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../db";
import * as schema from "../db/schema";

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: string;
  name?: string;
  tenantId?: number;
  onboardingCompleted?: boolean;
  tv?: number;
  jti?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const revokedJtis = new Map<string, number>();
const userAuthStateCache = new Map<number, { status: string; tokenVersion: number; expiresAt: number }>();
const AUTH_STATE_CACHE_TTL_MS = 10_000;

export function revokeTokenJti(jti: string | undefined, expSeconds?: number) {
  if (!jti) return;
  const expiresAt = expSeconds ? expSeconds * 1000 : Date.now() + 7 * 24 * 60 * 60 * 1000;
  revokedJtis.set(jti, expiresAt);
}

export function invalidateUserAuthCache(userId: number) {
  userAuthStateCache.delete(userId);
}

const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
  for (const [uid, entry] of userAuthStateCache.entries()) {
    if (entry.expiresAt <= now) userAuthStateCache.delete(uid);
  }
}, 60_000);
if (typeof cleanupInterval.unref === "function") cleanupInterval.unref();

/**
 * Returns JWT secret with strict production security enforcement.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction) {
    if (!secret || secret.trim() === "" || secret.includes("supersecretkey") || secret.length < 32) {
      throw new Error(
        "FATAL SECURITY CONFIGURATION: In production mode, JWT_SECRET must be set and contain at least 32 characters without placeholder values."
      );
    }
    return secret;
  }
  return secret || "supersecretkey_change_me_in_production";
}

function extractBearerOrCookieToken(req: Request): string | undefined {
  let token = req.cookies?.token as string | undefined;
  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      token = parts[1];
    }
  }
  return token;
}

async function getUserAuthState(userId: number): Promise<{ status: string; tokenVersion: number } | null | "db_unavailable"> {
  const cached = userAuthStateCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return { status: cached.status, tokenVersion: cached.tokenVersion };
  }
  try {
    const [row] = await db
      .select({
        status: schema.users.status,
        tokenVersion: schema.users.tokenVersion,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    if (!row) return null;
    userAuthStateCache.set(userId, {
      status: row.status,
      tokenVersion: row.tokenVersion,
      expiresAt: Date.now() + AUTH_STATE_CACHE_TTL_MS,
    });
    return row;
  } catch {
    return "db_unavailable";
  }
}

export const requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = extractBearerOrCookieToken(req);

  if (!token) {
    return res.status(401).json({ error: "Unauthorized: No token provided" });
  }

  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as AuthenticatedUser & { exp?: number };

    if (decoded.jti && revokedJtis.has(decoded.jti)) {
      return res.status(401).json({ error: "Unauthorized: Session has been signed out" });
    }

    if (typeof decoded.id === "number") {
      const state = await getUserAuthState(decoded.id);
      if (state === null && decoded.tv !== undefined) {
        return res.status(401).json({ error: "Unauthorized: Account no longer exists" });
      }
      if (state && state !== "db_unavailable") {
        if (state.status !== "active") {
          return res.status(401).json({ error: "Unauthorized: Account is suspended or inactive" });
        }
        if (decoded.tv !== undefined && decoded.tv !== state.tokenVersion) {
          return res.status(401).json({ error: "Unauthorized: Session revoked or superseded" });
        }
      }
    }

    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
  }
};

export const optionalAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = extractBearerOrCookieToken(req);

  if (token) {
    try {
      const secret = getJwtSecret();
      const decoded = jwt.verify(token, secret) as AuthenticatedUser;
      if (!decoded.jti || !revokedJtis.has(decoded.jti)) {
        req.user = decoded;
      }
    } catch {
      // Proceed unauthenticated without failing
    }
  }
  next();
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized: No authenticated user session" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden: Insufficient privileges for this resource" });
    }
    next();
  };
};

export const requireAdmin = requireRole(["admin"]);

export const requireOnboardingComplete = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const proceed = () => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized: No authenticated user session" });
    }
    // Admins bypass onboarding
    if (req.user.role === "admin") {
      return next();
    }
    // If explicitly flagged incomplete, block with 403 ONBOARDING_REQUIRED
    if (req.user.onboardingCompleted === false) {
      return res.status(403).json({
        error: "Company onboarding incomplete. Please complete company onboarding to access dashboard resources.",
        code: "ONBOARDING_REQUIRED",
        redirect: "/onboarding",
      });
    }
    next();
  };

  if (!req.user) {
    return requireAuth(req, res, proceed);
  }
  proceed();
};

