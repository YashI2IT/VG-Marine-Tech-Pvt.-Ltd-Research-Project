import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import * as schema from "../db/schema";
import {
  requireAuth,
  AuthenticatedRequest,
  getJwtSecret,
  revokeTokenJti,
  invalidateUserAuthCache,
} from "../middleware/auth";
import { CSRF_COOKIE_NAME, setCsrfCookie } from "../middleware/security";
import { authRateLimiter, sessionRateLimiter } from "../middleware/rateLimiter";
import { PUBLIC_REGISTER_ROLES, PERSON_NAME_REGEX } from "../constants/domain";
import { writeAuditLog } from "../utils/audit";

const router = Router();

// Zod schemas
const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(PERSON_NAME_REGEX, "Name must start with a letter and contain only letters, spaces, periods, hyphens, or apostrophes")
    .optional(),
  email: z.string().trim().email("Invalid email format"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(PUBLIC_REGISTER_ROLES).optional().default("user"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email format"),
});

// Helper to hash password with salt
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

// Helper to verify password strictly via salted scrypt & timing-safe compare
export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(":")) {
    return false;
  }
  const [salt, originalHash] = stored.split(":");
  if (!salt || !originalHash) return false;
  const origBuf = Buffer.from(originalHash, "hex");
  const testBuf = crypto.scryptSync(password, salt, 64);
  if (origBuf.length === 0 || origBuf.length !== testBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(origBuf, testBuf);
}

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// --- POST /register ---
router.post("/register", authRateLimiter, async (req: Request, res: Response) => {
  if (req.body?.role === "admin") {
    return res.status(403).json({
      error: "Forbidden: Administrator accounts cannot be self-registered.",
    });
  }
  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: result.error.issues[0]?.message || "Invalid input data",
      details: result.error.issues,
    });
  }

  const { name, email, password, role } = result.data;
  const normalizedEmail = email.trim().toLowerCase();

  try {
    // Check if user already exists in PostgreSQL
    const existing = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    // Insert new user into PostgreSQL (public registration always requires company onboarding)
    const [newUser] = await db
      .insert(schema.users)
      .values({
        name: name?.trim() || normalizedEmail.split("@")[0] || "User",
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        role: role || "user",
        status: "active",
        onboardingCompleted: false,
      })
      .returning();

    // Create dedicated organization tenant for registered account
    const orgName = name?.trim() ? `${name.trim()}'s Organization` : "New Organization";
    const [newTenant] = await db
      .insert(schema.tenants)
      .values({
        name: orgName,
      })
      .returning();

    await db
      .insert(schema.tenantUsers)
      .values({
        tenantId: newTenant.id,
        userId: newUser.id,
      })
      .onConflictDoNothing();

    const tenantId = newTenant.id;

    // Issue JWT token and set authentication cookie
    const payload = {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      name: newUser.name || undefined,
      tenantId,
      onboardingCompleted: newUser.onboardingCompleted,
      tv: newUser.tokenVersion ?? 1,
      jti: crypto.randomUUID(),
    };

    const secret = getJwtSecret();
    const token = jwt.sign(payload, secret, { expiresIn: "1d" });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60 * 1000,
    });
    setCsrfCookie(res);

    void writeAuditLog({
      tenantId,
      entityType: "user",
      entityId: String(newUser.id),
      actionType: "USER_REGISTERED",
      performedBy: newUser.id,
      performedByName: newUser.name || newUser.email,
      description: `New ${newUser.role} account registered under tenant #${tenantId}.`,
    });

    return res.status(201).json({
      message: "Registration successful",
      user: payload,
      token,
    });
  } catch (err) {
    console.error("Registration error in PostgreSQL:", err);
    return res.status(500).json({ error: "Failed to register user. Database error." });
  }
});

// --- POST /login ---
router.post("/login", authRateLimiter, async (req: Request, res: Response) => {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: result.error.issues[0]?.message || "Invalid input",
      details: result.error.issues,
    });
  }

  const { email, password, rememberMe } = result.data;
  const normalizedEmail = email.trim().toLowerCase();

  try {
    // Find user in PostgreSQL
    let [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalizedEmail))
      .limit(1);

    // Fallback seed ONLY in non-production environments if credentials match standard defaults
    if (!user && process.env.NODE_ENV !== "production") {
      if (normalizedEmail === "admin@eculytics.com" && password === "password123") {
        [user] = await db
          .insert(schema.users)
          .values({
            name: "System Administrator",
            email: "admin@eculytics.com",
            passwordHash: hashPassword("password123"),
            role: "admin",
            status: "active",
          })
          .returning();
      } else if (normalizedEmail === "user@vgmarine.com" && password === "password123") {
        [user] = await db
          .insert(schema.users)
          .values({
            name: "VG Marine Operator",
            email: "user@vgmarine.com",
            passwordHash: hashPassword("password123"),
            role: "user",
            status: "active",
          })
          .returning();
      }
    }

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (user.status !== "active") {
      return res.status(403).json({ error: "Account is suspended or inactive. Contact an administrator." });
    }

    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      return res.status(429).json({
        error: "Too many failed login attempts. Account temporarily locked for security; please try again later.",
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;
      await db
        .update(schema.users)
        .set({
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, user.id));
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await db
        .update(schema.users)
        .set({ failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
        .where(eq(schema.users.id, user.id));
    }

    // Determine tenantId
    const [tenantAssoc] = await db
      .select()
      .from(schema.tenantUsers)
      .where(eq(schema.tenantUsers.userId, user.id))
      .limit(1);

    const tenantId = tenantAssoc?.tenantId || 1;
    const onboardingCompleted = user.onboardingCompleted ?? (user.role === "admin");

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name || undefined,
      tenantId,
      onboardingCompleted,
      tv: user.tokenVersion ?? 1,
      jti: crypto.randomUUID(),
    };

    const secret = getJwtSecret();
    const maxAge = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const token = jwt.sign(payload, secret, { expiresIn: rememberMe ? "7d" : "1d" });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    setCsrfCookie(res);

    return res.json({
      message: "Login successful",
      user: payload,
      token,
    });
  } catch (err) {
    console.error("Login error in PostgreSQL:", err);
    return res.status(500).json({ error: "Database authentication failure." });
  }
});

// --- POST /logout ---
router.post("/logout", async (req: Request, res: Response) => {
  const token =
    (req.cookies?.token as string | undefined) ||
    (req.headers.authorization?.toLowerCase().startsWith("bearer ")
      ? req.headers.authorization.split(" ")[1]
      : undefined);

  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret()) as { id?: number; email?: string; jti?: string; exp?: number; tenantId?: number };
      if (decoded.jti) revokeTokenJti(decoded.jti, decoded.exp);
      if (typeof decoded.id === "number") {
        const [u] = await db.select({ tokenVersion: schema.users.tokenVersion }).from(schema.users).where(eq(schema.users.id, decoded.id)).limit(1);
        await db
          .update(schema.users)
          .set({ tokenVersion: (u?.tokenVersion || 1) + 1, updatedAt: new Date() })
          .where(eq(schema.users.id, decoded.id));
        invalidateUserAuthCache(decoded.id);
        void writeAuditLog({
          tenantId: decoded.tenantId || 1,
          entityType: "user",
          entityId: String(decoded.id),
          actionType: "USER_LOGOUT",
          performedBy: decoded.id,
          performedByName: decoded.email || `User #${decoded.id}`,
          description: "Signed out and revoked active session token version.",
        });
      }
    } catch {
      // Expired/invalid token still clears client cookies cleanly
    }
  }

  res.clearCookie("token", { path: "/" });
  res.clearCookie(CSRF_COOKIE_NAME, { path: "/" });
  res.json({ message: "Logged out successfully" });
});

// --- POST /forgot-password ---
router.post("/forgot-password", authRateLimiter, (req: Request, res: Response) => {
  const result = forgotPasswordSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: result.error.issues[0]?.message || "Invalid email",
      details: result.error.issues,
    });
  }

  res.json({ message: "If the email exists, a password reset link has been sent." });
});

// --- GET /me ---
router.get("/me", sessionRateLimiter, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const [dbUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, req.user.id))
      .limit(1);

    if (!dbUser) {
      return res.status(404).json({ error: "User not found" });
    }

    const [tenantAssoc] = await db
      .select()
      .from(schema.tenantUsers)
      .where(eq(schema.tenantUsers.userId, dbUser.id))
      .limit(1);

    const tenantId = tenantAssoc?.tenantId || req.user.tenantId || 1;
    const onboardingCompleted = dbUser.onboardingCompleted ?? (dbUser.role === "admin");

    setCsrfCookie(res, req.cookies?.[CSRF_COOKIE_NAME]);

    res.json({
      user: {
        id: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        name: dbUser.name,
        tenantId,
        onboardingCompleted,
      },
    });
  } catch (err) {
    console.error("Error retrieving user session:", err);
    res.status(500).json({ error: "Failed to load session profile" });
  }
});

export default router;
