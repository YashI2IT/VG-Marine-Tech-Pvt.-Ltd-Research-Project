/**
 * Shared domain constants and validation patterns for ECUlytics & TrustSense-BMS.
 * Single source of truth for status values, roles, report types, and strict input constraints.
 */

export const USER_ROLES = ["admin", "operator", "user", "viewer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

// Roles allowed via self-service public registration (admins must be provisioned by another admin)
export const PUBLIC_REGISTER_ROLES = ["user", "operator", "viewer"] as const;

export const USER_STATUSES = ["active", "suspended", "invited"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const VEHICLE_STATUSES = ["healthy", "watch", "warning", "critical", "degraded", "faulty"] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const THERMAL_RISK_LEVELS = ["info", "watch", "warning", "critical"] as const;
export type ThermalRiskLevel = (typeof THERMAL_RISK_LEVELS)[number];

export const WORK_ORDER_PRIORITIES = ["low", "routine", "medium", "high", "urgent", "critical"] as const;
export type WorkOrderPriority = (typeof WORK_ORDER_PRIORITIES)[number];

export const WORK_ORDER_STATUSES = ["open", "scheduled", "in_progress", "completed"] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export const REPORT_TYPES = [
  "Fleet thermal daily",
  "Hotspot evidence pack",
  "Telemetry provenance audit",
] as const;

export const ALERT_MODES = ["email", "inapp"] as const;
export const WATCH_NOTIFICATION_MODES = ["digest", "instant", "off"] as const;
export const TEMP_UNITS = ["c", "f"] as const;
export const THEME_OPTIONS = ["light", "system"] as const;

export const TRUST_DECISIONS = {
  SAFE: "SAFE",
  SUSPICIOUS: "SUSPICIOUS",
  BLOCK: "BLOCK",
} as const;

export const ANOMALY_TEST_TYPES = ["voltage_spike", "current_surge", "power_mismatch", "nan_value", "slew_rate"] as const;

// Person/display names: must begin with a letter and cannot contain numbers or script characters
export const PERSON_NAME_REGEX = /^[A-Za-z][A-Za-z\s.'-]{1,79}$/;

// Safe workspace / organization names: alphanumeric + common business punctuation
export const WORKSPACE_NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s.&,'()/-]{1,119}$/;

// Strict identifier pattern (vehicle IDs, pack IDs, batch IDs)
export const SAFE_ID_REGEX = /^[A-Za-z0-9_-]{2,64}$/;
