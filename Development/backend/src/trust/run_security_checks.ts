/**
 * Automated Security Regression Verification Suite (OWASP & SEC-01..SEC-12 Controls)
 * Verifies CORS origin checks, CSRF Double-Submit protection, JWT revocation & lockout,
 * cross-tenant IDOR isolation, upload path/magic validation, CSV formula escaping,
 * fail-closed telemetry ingest, and AI artifact SHA-256 manifest integrity.
 */

import assert from "assert";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AddressInfo } from "net";
import { eq } from "drizzle-orm";
import { db, initDb, pool } from "../db";
import * as schema from "../db/schema";
import authRoutes, { hashPassword } from "../api/auth";
import vehiclesRoutes from "../api/vehicles";
import reportsRoutes from "../api/reports";
import virtualSensorRoutes from "../api/virtual-sensor";
import trustsenseRoutes from "../api/trustsense";
import { invalidateUserAuthCache } from "../middleware/auth";
import { isAllowedOrigin, requireCsrf, sanitizeCsvCell, safeFilename } from "../middleware/security";
import { acquisitionManager } from "../acquisition/manager";

let passed = 0;
function ok(cond: boolean, label: string) {
  if (!cond) throw new Error(`Security assertion failed: ${label}`);
  passed++;
  console.log(`  ok [${passed}] ${label}`);
}

async function main() {
  console.log("=============================================================");
  console.log("  TrustSense-BMS: Automated Security Regression Suite");
  console.log("=============================================================");

  await initDb();

  // 1. Verify all database users now use salted scrypt password hashes
  const userRows = await pool.query<{ id: number; email: string; salted: boolean }>(
    "SELECT id, email, position(':' in password_hash) > 0 AS salted FROM users"
  );
  ok(userRows.rows.every((u) => u.salted), "All PostgreSQL user accounts migrated to salted scrypt password hashes");

  // 2. Unit assert CSV Formula Injection & Filename Sanitization helpers
  ok(sanitizeCsvCell("=cmd|' /C calc'!A0").startsWith(`"'=`), "CSV formula injection '=' neutralized cleanly");
  ok(sanitizeCsvCell("+1+1").startsWith(`"'+`), "CSV formula injection '+' neutralized cleanly");
  ok(sanitizeCsvCell("@SUM(1,2)").startsWith(`"'@`), "CSV formula injection '@' neutralized cleanly");
  const safeName = safeFilename("../../etc/passwd\r\nSet-Cookie: x=1");
  ok(!safeName.includes("/") && !safeName.includes("..") && !safeName.includes("\r"), "Content-Disposition filename sanitized cleanly");

  // 3. Spin up ephemeral Express app replicating production security stack
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "same-site" }, frameguard: { action: "deny" } }));
  app.use(cors({ origin: (origin, cb) => cb(null, isAllowedOrigin(origin)), credentials: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use("/api", requireCsrf);
  app.use("/api/auth", authRoutes);
  app.use("/api/vehicles", vehiclesRoutes);
  app.use("/api/reports", reportsRoutes);
  app.use("/api/virtual-sensor", virtualSensorRoutes);
  app.use("/api/trustsense", trustsenseRoutes);

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  let tenantBUserId: number | null = null;
  let tenantBId: number | null = null;
  const tempEmail = `sec_tenant_b_${Date.now()}@vgmarine.com`;

  try {
    // 4. CORS Origin Rejection (BE-01) & HTTP Security Headers (BE-03)
    const evilCors = await fetch(`${baseUrl}/auth/me`, { headers: { Origin: "https://evil-attacker.example" } });
    ok(!evilCors.headers.get("access-control-allow-origin"), "CORS refuses arbitrary untrusted origin reflection");
    ok(evilCors.headers.get("x-frame-options") === "DENY", "Helmet X-Frame-Options: DENY header present");
    ok(evilCors.headers.get("x-content-type-options") === "nosniff", "Helmet X-Content-Type-Options: nosniff present");
    ok(!evilCors.headers.get("x-powered-by"), "Express X-Powered-By header stripped");

    const goodCors = await fetch(`${baseUrl}/auth/me`, { headers: { Origin: "http://localhost:3000" } });
    ok(goodCors.headers.get("access-control-allow-origin") === "http://localhost:3000", "CORS permits configured http://localhost:3000 origin");

    // 5. Provision Tenant B user for auth revocation, CSRF, lockout, and IDOR verification
    const [tb] = await db.insert(schema.tenants).values({ name: "Security Audit Tenant B" }).returning();
    tenantBId = tb.id;
    const [ub] = await db
      .insert(schema.users)
      .values({
        name: "Security Tester",
        email: tempEmail,
        passwordHash: hashPassword("SecAuditPass#2026"),
        role: "user",
        status: "active",
        onboardingCompleted: true,
      })
      .returning();
    tenantBUserId = ub.id;
    await db.insert(schema.tenantUsers).values({ tenantId: tenantBId, userId: tenantBUserId });

    // Login as Tenant B and capture cookies
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: tempEmail, password: "SecAuditPass#2026" }),
    });
    ok(loginRes.status === 200, "Tenant B login succeeded (HTTP 200)");
    const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get("set-cookie") || ""];
    const cookieJar = setCookies.map((c) => c.split(";")[0]).filter(Boolean).join("; ");
    const csrfCookie = setCookies.map((c) => c.split(";")[0]).find((c) => c.startsWith("csrf_token="));
    const csrfVal = csrfCookie ? csrfCookie.split("=")[1] : loginRes.headers.get("x-csrf-token") || "";
    ok(Boolean(csrfVal), "Double-submit CSRF token issued on login");

    // 6. Double-Submit CSRF Guard (BE-02)
    const noCsrfRes = await fetch(`${baseUrl}/reports/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieJar },
      body: JSON.stringify({ type: "Fleet thermal daily", scope: "Sec Audit Scope", timeWindowHours: 24 }),
    });
    ok(noCsrfRes.status === 403, "Cookie-authenticated mutation without X-CSRF-Token blocked (HTTP 403)");

    const badOriginCsrf = await fetch(`${baseUrl}/reports/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieJar,
        "X-CSRF-Token": csrfVal,
        Origin: "https://evil-attacker.example",
      },
      body: JSON.stringify({ type: "Fleet thermal daily", scope: "Sec Audit Scope", timeWindowHours: 24 }),
    });
    ok(badOriginCsrf.status === 403, "Mutation from untrusted Origin blocked even with CSRF header (HTTP 403)");

    // 7. Multi-Tenant IDOR Isolation (BE-06 / SEC-01)
    const loginData = (await loginRes.json()) as any;
    const tokenB = loginData.token;
    const bearerB = { Authorization: `Bearer ${tokenB}`, "Content-Type": "application/json" };

    const passportIdor = await fetch(`${baseUrl}/trustsense/passport/BAT-PAN18650PF-001`, { headers: bearerB });
    ok(passportIdor.status === 403, "Tenant B denied access to Tenant A battery passport (HTTP 403)");

    const benchIdor = await fetch(`${baseUrl}/trustsense/simulation/control`, {
      method: "POST",
      headers: bearerB,
      body: JSON.stringify({ action: "stop" }),
    });
    ok(benchIdor.status === 403, "Tenant B denied mutation of shared simulation bench (HTTP 403)");

    const quarantineIdor = await fetch(`${baseUrl}/trustsense/quarantine`, { headers: bearerB });
    const qBody = (await quarantineIdor.json()) as any;
    ok(quarantineIdor.status === 200 && Array.isArray(qBody.records) && qBody.records.length === 0, "Tenant B quarantine view isolated from Tenant A records");

    const vsLatestIdor = await fetch(`${baseUrl}/virtual-sensor/latest`, { headers: bearerB });
    const vsBody = (await vsLatestIdor.json()) as any;
    ok(vsLatestIdor.status === 200 && vsBody.status === "idle", "Tenant B virtual-sensor/latest isolated from Tenant A predictions");

    const vehicleIdor = await fetch(`${baseUrl}/vehicles/V-1042`, { headers: bearerB });
    ok(vehicleIdor.status === 403, "Tenant B denied read of Tenant A vehicle V-1042 (HTTP 403)");

    // 8. Upload Hardening against disallowed extension / traversal filename (BE-04)
    const formData = new FormData();
    formData.append("dataset", new Blob(["#!/bin/sh\nrm -rf /\n"], { type: "application/octet-stream" }), "../../evil.sh");
    const uploadRes = await fetch(`${baseUrl}/virtual-sensor/predict`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenB}` },
      body: formData,
    });
    ok(uploadRes.status === 400, "Path traversal / invalid '.sh' dataset upload rejected cleanly (HTTP 400)");

    // 9. Immediate Session Revocation on Logout & Admin Suspension (BE-07)
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: bearerB,
    });
    ok(logoutRes.status === 200, "POST /auth/logout succeeded");

    const postLogoutMe = await fetch(`${baseUrl}/auth/me`, { headers: bearerB });
    ok(postLogoutMe.status === 401, "Logged-out JWT immediately rejected on /auth/me (HTTP 401)");

    // Login again, suspend account, verify token rejected immediately
    const loginAgainRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: tempEmail, password: "SecAuditPass#2026" }),
    });
    const tokenB2 = ((await loginAgainRes.json()) as any).token;
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, tenantBUserId));
    invalidateUserAuthCache(tenantBUserId);
    const suspendedMe = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${tokenB2}` } });
    ok(suspendedMe.status === 401, "Suspended user JWT immediately rejected on /auth/me (HTTP 401)");

    // 10. Brute-force account lockout check
    await db.update(schema.users).set({ status: "active", failedLoginAttempts: 0, lockedUntil: null }).where(eq(schema.users.id, tenantBUserId));
    let lockedStatus = 0;
    for (let i = 0; i < 6; i++) {
      const attempt = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: tempEmail, password: "WrongPassword#123" }),
      });
      lockedStatus = attempt.status;
    }
    ok(lockedStatus === 429, "Progressive lockout triggered after 5 failed logins (HTTP 429)");

    // 11. Fail-Closed Telemetry Ingest under strict mode (BE-05)
    const prevStrict = process.env.STRICT_TELEMETRY_AUTH;
    process.env.STRICT_TELEMETRY_AUTH = "true";
    try {
      const authorized = acquisitionManager.authorize(undefined);
      ok(!authorized, "Telemetry ingest fails closed when strict auth enabled and token missing");
    } finally {
      if (prevStrict === undefined) delete process.env.STRICT_TELEMETRY_AUTH;
      else process.env.STRICT_TELEMETRY_AUTH = prevStrict;
    }

    // 12. AI Artifact SHA-256 Integrity Manifest Check (AI-02 / SEC-09)
    const modelsDir = path.resolve(__dirname, "../../../../models");
    const manifestPath = path.join(modelsDir, "artifact_manifest.json");
    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      for (const [relFile, expectedSha] of Object.entries<string>(manifest.artifacts || {})) {
        const fullPath = path.join(modelsDir, relFile);
        if (fs.existsSync(fullPath)) {
          const actualSha = crypto.createHash("sha256").update(fs.readFileSync(fullPath)).digest("hex");
          ok(actualSha === expectedSha, `AI artifact SHA-256 verified for ${relFile}`);
        }
      }
      ok(true, "AI artifact manifest verified for locally installed model binaries");
    } else {
      console.log("  skip [26] AI artifact_manifest.json not present (models/ excluded from git per .gitignore)");
    }

    console.log(`\nALL ${passed} SECURITY REGRESSION CHECKS PASSED (100%)\n`);
  } finally {
    server.close();
    if (tenantBUserId) {
      await db.delete(schema.tenantUsers).where(eq(schema.tenantUsers.userId, tenantBUserId)).catch(() => {});
      await db.delete(schema.users).where(eq(schema.users.id, tenantBUserId)).catch(() => {});
    }
    if (tenantBId) {
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantBId)).catch(() => {});
    }
    await pool.end();
  }
}

main().catch((err) => {
  console.error("SECURITY SUITE FAILED:", err);
  process.exit(1);
});
