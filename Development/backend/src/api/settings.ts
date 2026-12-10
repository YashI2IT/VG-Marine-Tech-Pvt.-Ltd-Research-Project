import { Router, Response } from "express";
import { z } from "zod";
import { eq, desc, count, and } from "drizzle-orm";
import { db } from "../db";
import * as schema from "../db/schema";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { billingService } from "../billing/razorpay";
import {
  ALERT_MODES,
  WATCH_NOTIFICATION_MODES,
  TEMP_UNITS,
  THEME_OPTIONS,
  PERSON_NAME_REGEX,
  WORKSPACE_NAME_REGEX,
} from "../constants/domain";
import { writeAuditLog } from "../utils/audit";

const router = Router();
router.use(requireAuth);

const updateSettingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .regex(PERSON_NAME_REGEX, "Display name must start with a letter and contain only letters, spaces, periods, hyphens, or apostrophes")
    .optional(),
  workspaceName: z
    .string()
    .trim()
    .regex(WORKSPACE_NAME_REGEX, "Workspace name must contain valid alphanumeric or business characters (2-120 chars)")
    .optional(),
  criticalAlerts: z.enum(ALERT_MODES).optional(),
  watchBandNotifications: z.enum(WATCH_NOTIFICATION_MODES).optional(),
  temperatureUnit: z.enum(TEMP_UNITS).optional(),
  theme: z.enum(THEME_OPTIONS).optional(),
});

// Resolve ONLY the authenticated user and their scoped tenant (never fall back to other DB users)
async function resolveUserAndTenant(req: AuthenticatedRequest) {
  if (!req.user?.id) {
    return { user: null, tenant: null, tenantId: null, company: null };
  }

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, req.user.id))
    .limit(1);

  if (!user) {
    return { user: null, tenant: null, tenantId: null, company: null };
  }

  const [assoc] = await db
    .select()
    .from(schema.tenantUsers)
    .where(eq(schema.tenantUsers.userId, user.id))
    .limit(1);

  const tenantId = req.user.tenantId || assoc?.tenantId || 1;

  const [tenant] = await db
    .select()
    .from(schema.tenants)
    .where(eq(schema.tenants.id, tenantId))
    .limit(1);

  const [company] = await db
    .select()
    .from(schema.companyProfiles)
    .where(eq(schema.companyProfiles.tenantId, tenantId))
    .limit(1);

  return { user, tenant, tenantId, company };
}

// 1. GET /api/settings - Fetch workspace & user preferences from DB
router.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { user, tenant, tenantId, company } = await resolveUserAndTenant(req);

    if (!user || !tenantId) {
      return res.status(401).json({ error: "Unauthorized: Valid user session required." });
    }

    // Fetch user preferences
    const [userPref] = await db
      .select()
      .from(schema.userSettings)
      .where(eq(schema.userSettings.userId, user.id))
      .limit(1);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
      },
      tenant: {
        id: tenant?.id || tenantId,
        name: tenant?.name || company?.companyName || "VG Marine Tech Fleet Ops",
      },
      company: company || null,
      preferences: {
        displayName: userPref?.displayName || user.name || "Fleet Operator",
        criticalAlerts: userPref?.criticalAlerts || "email",
        watchBandNotifications: userPref?.watchBandNotifications || "digest",
        temperatureUnit: userPref?.temperatureUnit || "c",
        theme: userPref?.theme || "light",
      },
    });
  } catch (err: any) {
    console.error("Error reading settings from PostgreSQL:", err);
    res.status(500).json({ error: "Failed to load settings from database." });
  }
});

// 2. PUT /api/settings - Persist workspace & user preferences to DB
router.put("/", async (req: AuthenticatedRequest, res: Response) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid settings payload",
      details: parsed.error.issues,
    });
  }

  try {
    const { user, tenantId, company } = await resolveUserAndTenant(req);
    if (!user || !tenantId) {
      return res.status(401).json({ error: "Unauthorized: Valid user session required." });
    }

    const {
      displayName,
      workspaceName,
      criticalAlerts,
      watchBandNotifications,
      temperatureUnit,
      theme,
    } = parsed.data;

    // 1. Update user name
    if (displayName && displayName.trim().length >= 2) {
      await db
        .update(schema.users)
        .set({ name: displayName.trim(), updatedAt: new Date() })
        .where(eq(schema.users.id, user.id));
      user.name = displayName.trim();
    }

    // 2. Update tenant & company workspace name
    if (workspaceName && workspaceName.trim().length >= 2) {
      await db
        .update(schema.tenants)
        .set({ name: workspaceName.trim() })
        .where(eq(schema.tenants.id, tenantId));

      if (company) {
        await db
          .update(schema.companyProfiles)
          .set({ companyName: workspaceName.trim(), updatedAt: new Date() })
          .where(eq(schema.companyProfiles.tenantId, tenantId));
      }
    }

    // 3. Upsert user preferences in user_settings table
    const prefValues = {
      userId: user.id,
      displayName: displayName || user.name,
      criticalAlerts: criticalAlerts || "email",
      watchBandNotifications: watchBandNotifications || "digest",
      temperatureUnit: temperatureUnit || "c",
      theme: theme || "light",
      updatedAt: new Date(),
    };

    const [savedPref] = await db
      .insert(schema.userSettings)
      .values(prefValues)
      .onConflictDoUpdate({
        target: schema.userSettings.userId,
        set: prefValues,
      })
      .returning();

    void writeAuditLog({
      tenantId,
      entityType: "settings",
      entityId: String(user.id),
      actionType: "SETTINGS_UPDATED",
      performedBy: user.id,
      performedByName: user.name || user.email,
      description: `Updated user/workspace preferences for tenant #${tenantId}.`,
    });

    res.json({
      success: true,
      message: "Preferences permanently stored in PostgreSQL database.",
      settings: {
        displayName: savedPref.displayName,
        workspaceName: workspaceName || company?.companyName || "VG Marine Tech Fleet Ops",
        criticalAlerts: savedPref.criticalAlerts,
        watchBandNotifications: savedPref.watchBandNotifications,
        temperatureUnit: savedPref.temperatureUnit,
        theme: savedPref.theme,
      },
    });
  } catch (err: any) {
    console.error("Error saving settings to PostgreSQL:", err);
    res.status(500).json({ error: "Failed to persist settings in database." });
  }
});

// 3. GET /api/settings/profile - Comprehensive DB profile for user and enterprise workspace
router.get("/profile", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { user, tenant, tenantId, company } = await resolveUserAndTenant(req);

    if (!user || !tenantId) {
      return res.status(401).json({ error: "Unauthorized: Valid user session required." });
    }

    const isAdmin = user.role === "admin";

    // Fetch active subscription scoped to tenant
    const [sub] = await db
      .select()
      .from(schema.subscriptions)
      .where(
        isAdmin
          ? eq(schema.subscriptions.status, "Active")
          : and(eq(schema.subscriptions.tenantId, tenantId), eq(schema.subscriptions.status, "Active"))
      )
      .orderBy(desc(schema.subscriptions.createdAt))
      .limit(1);

    // Fetch tenant-scoped metrics from live database
    const [vehiclesCountRes, workOrdersCountRes, reportsCountRes, anchorsCountRes] =
      await Promise.all([
        db
          .select({ n: count() })
          .from(schema.vehicles)
          .where(isAdmin ? undefined : eq(schema.vehicles.tenantId, tenantId)),
        db
          .select({ n: count() })
          .from(schema.workOrders)
          .where(isAdmin ? undefined : eq(schema.workOrders.tenantId, tenantId)),
        db
          .select({ n: count() })
          .from(schema.reports)
          .where(isAdmin ? undefined : eq(schema.reports.tenantId, tenantId)),
        db
          .select({ n: count() })
          .from(schema.merkleBatches)
          .where(isAdmin ? undefined : eq(schema.merkleBatches.tenantId, tenantId)),
      ]);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        onboardingCompleted: user.onboardingCompleted,
        createdAt: user.createdAt,
      },
      tenant: {
        id: tenant?.id || tenantId,
        name: tenant?.name || company?.companyName || "Workspace Tenant",
        createdAt: tenant?.createdAt || user.createdAt,
      },
      company: company || null,
      subscription: sub || null,
      metrics: {
        vehiclesCount: Number(vehiclesCountRes[0]?.n ?? 0),
        workOrdersCount: Number(workOrdersCountRes[0]?.n ?? 0),
        reportsCount: Number(reportsCountRes[0]?.n ?? 0),
        anchorsCount: Number(anchorsCountRes[0]?.n ?? 0),
      },
    });
  } catch (err: any) {
    console.error("Error fetching profile from PostgreSQL:", err);
    res.status(500).json({ error: "Failed to load profile data." });
  }
});

// 4. GET /api/settings/checkout - Complete DB checkout configuration and recent order ledger
router.get("/checkout", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { user, tenantId, company } = await resolveUserAndTenant(req);
    if (!user || !tenantId) {
      return res.status(401).json({ error: "Unauthorized: Valid user session required." });
    }
    const isAdmin = user.role === "admin";

    // Fetch active subscription scoped to tenant
    const [activeSubscription] = await db
      .select()
      .from(schema.subscriptions)
      .where(
        isAdmin
          ? eq(schema.subscriptions.status, "Active")
          : and(eq(schema.subscriptions.tenantId, tenantId), eq(schema.subscriptions.status, "Active"))
      )
      .orderBy(desc(schema.subscriptions.createdAt))
      .limit(1);

    // Fetch 10 recent orders from billing_orders in DB scoped to tenant
    const recentOrders = await db
      .select({
        id: schema.billingOrders.id,
        planId: schema.billingOrders.planId,
        amount: schema.billingOrders.amount,
        currency: schema.billingOrders.currency,
        status: schema.billingOrders.status,
        mode: schema.billingOrders.mode,
        razorpayOrderId: schema.billingOrders.razorpayOrderId,
        razorpayPaymentId: schema.billingOrders.razorpayPaymentId,
        createdAt: schema.billingOrders.createdAt,
      })
      .from(schema.billingOrders)
      .where(isAdmin ? undefined : eq(schema.billingOrders.tenantId, tenantId))
      .orderBy(desc(schema.billingOrders.createdAt))
      .limit(10);

    res.json({
      customer: {
        name: user.name || user.email,
        email: user.email,
        phone: "",
        companyName: company?.companyName || "Workspace Tenant",
      },
      activeSubscription: activeSubscription || null,
      recentOrders,
      plans: billingService.getPlans(),
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
      mode: process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")
        ? "TEST_MODE"
        : process.env.RAZORPAY_KEY_ID
        ? "LIVE_MODE"
        : "UNCONFIGURED",
    });
  } catch (err: any) {
    console.error("Error fetching checkout details from PostgreSQL:", err);
    res.status(500).json({ error: "Failed to load checkout information." });
  }
});

export default router;
