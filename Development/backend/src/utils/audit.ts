import { db } from "../db";
import * as schema from "../db/schema";

export interface AuditEntryInput {
  tenantId?: number | null;
  entityType: string;
  entityId: string;
  actionType: string;
  performedBy?: number | null;
  performedByName?: string | null;
  description?: string;
  metadata?: Record<string, any>;
}

/**
 * Non-blocking audit trail writer.
 * Ensures every state or core data mutation records:
 * { actionType, performedBy (id), performedByName, timestamp, description }.
 */
export async function writeAuditLog(entry: AuditEntryInput): Promise<void> {
  try {
    await db.insert(schema.auditLogs).values({
      tenantId: entry.tenantId ?? null,
      entityType: entry.entityType,
      entityId: entry.entityId,
      actionType: entry.actionType,
      performedBy: entry.performedBy ?? null,
      performedByName: entry.performedByName ?? "System",
      timestamp: new Date(),
      description: entry.description ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    // Non-blocking side effect: log diagnostic without crashing primary user action
    console.warn("[AuditLog] Failed to persist audit entry:", (err as Error).message);
  }
}
