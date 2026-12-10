export const PERSON_NAME_REGEX = /^[A-Za-z][A-Za-z\s.'-]{1,79}$/;
export const WORKSPACE_NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s.&,'()/-]{1,119}$/;

export const REPORT_TYPES = [
  "Fleet thermal daily",
  "Hotspot evidence pack",
  "Telemetry provenance audit",
] as const;

export const TRUST_DECISIONS = {
  SAFE: "SAFE",
  SUSPICIOUS: "SUSPICIOUS",
  BLOCK: "BLOCK",
} as const;

export const ACTION_DEBOUNCE_MS = 350;
