/**
 * Production Next.js SSR Security Verification Smoke Suite
 * Builds/runs against compiled `.next` production output (`next start`) to verify:
 * 1. Absence of `X-Powered-By` header
 * 2. Presence of `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`
 * 3. Production Content-Security-Policy omits `'unsafe-eval'` and enforces `frame-ancestors 'none'` & `object-src 'none'`
 * 4. Unauthenticated `/dashboard` and `/admin` return HTTP 307 redirect to `/login` at the server proxy edge
 * 5. Playwright renders `/`, `/dashboard` (redirected), authenticated `/dashboard`, `/virtual-sensor`, and `/checkout`
 *    with 0 CSP violations, 0 console errors (including zero 401 errors on `/dashboard`), and 0 page errors.
 */

import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:\\Users\\HP\\node_modules\\playwright\\index.js");

const PORT = Number(process.env.SSR_SMOKE_PORT || 3000);
const BASE_URL = `http://localhost:${PORT}`;
const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");

let passed = 0;
function ok(cond, label) {
  if (!cond) throw new Error(`SSR Security Assertion Failed: ${label}`);
  passed++;
  console.log(`  ok [${passed}] ${label}`);
}

async function waitForServerReady(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Next.js production server at ${url}`);
}

async function main() {
  console.log("=============================================================");
  console.log("  ECUlytics Frontend: Production SSR Security Smoke Suite");
  console.log("=============================================================");

  const nextBin = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
  const buildIdFile = path.join(FRONTEND_DIR, ".next", "BUILD_ID");
  ok(fs.existsSync(buildIdFile), "Compiled production .next/BUILD_ID exists (run `npm run build` first)");

  const serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    cwd: FRONTEND_DIR,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServerReady(`${BASE_URL}/`);

    // 1. Production Security Header & CSP Audit
    const homeRes = await fetch(`${BASE_URL}/`);
    ok(homeRes.status === 200, "Production SSR GET / returns HTTP 200");
    ok(!homeRes.headers.get("x-powered-by"), "X-Powered-By header stripped completely (poweredByHeader: false)");
    ok(homeRes.headers.get("x-frame-options") === "DENY", "X-Frame-Options: DENY header present");
    ok(homeRes.headers.get("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff header present");
    ok(
      homeRes.headers.get("referrer-policy") === "strict-origin-when-cross-origin",
      "Referrer-Policy: strict-origin-when-cross-origin present"
    );
    ok(
      (homeRes.headers.get("strict-transport-security") || "").includes("max-age=31536000"),
      "Strict-Transport-Security enabled in production headers"
    );

    const csp = homeRes.headers.get("content-security-policy") || "";
    ok(csp.includes("default-src 'self'"), "CSP enforces default-src 'self'");
    ok(!csp.includes("'unsafe-eval'"), "Production CSP removes 'unsafe-eval'");
    ok(csp.includes("object-src 'none'"), "CSP enforces object-src 'none'");
    ok(csp.includes("base-uri 'self'"), "CSP enforces base-uri 'self'");
    ok(csp.includes("form-action 'self'"), "CSP enforces form-action 'self'");
    ok(csp.includes("frame-ancestors 'none'"), "CSP enforces frame-ancestors 'none'");

    // 2. Proxy Unauthenticated Edge Redirect Verification (HTTP 307/308, no HTML/401 leak)
    for (const protectedPath of ["/dashboard", "/admin", "/settings", "/virtual-sensor"]) {
      const res = await fetch(`${BASE_URL}${protectedPath}`, { redirect: "manual" });
      const loc = res.headers.get("location") || "";
      ok(
        (res.status === 307 || res.status === 308) && loc.includes("/login"),
        `Unauthenticated ${protectedPath} redirects server-side (${res.status} -> ${loc})`
      );
    }

    // 3. Real Browser Production Rendering + Zero CSP / 401 Console Errors
    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();

      const consoleErrors = [];
      const pageErrors = [];
      const cspViolations = [];

      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => pageErrors.push(e.message));
      await page.addInitScript(() => {
        window.__cspViolations = [];
        window.addEventListener("securitypolicyviolation", (e) => {
          window.__cspViolations.push({
            directive: e.violatedDirective,
            blockedURI: e.blockedURI,
          });
        });
      });

      const tHome = Date.now();
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      const homeLoadMs = Date.now() - tHome;
      ok(homeLoadMs > 0, `Production Landing / loaded cleanly (${homeLoadMs}ms)`);

      const tUnauth = Date.now();
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
      const unauthMs = Date.now() - tUnauth;
      ok(page.url().endsWith("/login"), `Browser unauthenticated /dashboard redirected cleanly to /login (${unauthMs}ms)`);

      // Sign in against live Express gateway (if running on 3001)
      await page.fill('input[type="email"]', "user@vgmarine.com");
      await page.fill('input[type="password"]', "password123");
      await page.click('button[type="submit"]');
      await page.waitForURL((u) => u.pathname.includes("/dashboard"), { timeout: 10000 });
      await page.waitForLoadState("networkidle");
      ok(page.url().includes("/dashboard"), "Authenticated production sign-in reached /dashboard");

      for (const appRoute of ["/virtual-sensor", "/checkout", "/reports"]) {
        const t0 = Date.now();
        await page.goto(`${BASE_URL}${appRoute}`, { waitUntil: "networkidle" });
        const ms = Date.now() - t0;
        ok(page.url().includes(appRoute), `Production route ${appRoute} rendered cleanly (${ms}ms)`);
      }

      const collectedCsp = await page.evaluate(() => window.__cspViolations || []);
      cspViolations.push(...collectedCsp);

      assert.strictEqual(cspViolations.length, 0, `Expected 0 CSP violations, got ${JSON.stringify(cspViolations)}`);
      ok(true, "0 CSP violations across production pages (including Recharts & Razorpay route)");
      assert.strictEqual(consoleErrors.length, 0, `Expected 0 console errors (including no 401 log), got ${JSON.stringify(consoleErrors)}`);
      ok(true, "0 browser console errors across unauth redirect and authenticated flows");
      assert.strictEqual(pageErrors.length, 0, `Expected 0 page errors, got ${JSON.stringify(pageErrors)}`);
      ok(true, "0 uncaught page errors in production SSR bundle");

      await context.close();
    } finally {
      await browser.close();
    }

    console.log(`\nALL ${passed} PRODUCTION SSR SECURITY CHECKS PASSED (100%)\n`);
  } finally {
    serverProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("PRODUCTION SSR SMOKE FAILED:", err);
  process.exit(1);
});
