/**
 * TrustSense-BMS API Routes
 * 
 * Endpoints for:
 * - Simulation Replay Control & Real-time SSE Stream
 * - Thermal AI Model Health & Benchmarks
 * - Cybersecurity Trust & Anomaly Injection
 * - Cryptographic Provenance & Step-by-Step Verification
 * - Tampering Demonstration & Audit Trail
 * - Digital Battery Passport & Fabric Ledger State
 */

import express, { Request, Response } from "express";
import http from "http";
import { z } from "zod";
import { simulationEngine } from "../simulation/engine";
import { telemetryPipeline } from "../pipeline/processor";
import { acquisitionManager } from "../acquisition/manager";
import { db } from "../db";
import * as schema from "../db/schema";
import { eq, desc, isNotNull, count, and, inArray } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { writeAuditLog } from "../utils/audit";
import { ANOMALY_TEST_TYPES, SAFE_ID_REGEX } from "../constants/domain";
import {
  canonicalizeRecord,
  sha256,
  MerkleTree,
  CanonicalTelemetryPayload,
  MerkleProofStep,
  MerkleLeaf,
} from "../provenance/merkle";
import { ledgerGateway } from "../blockchain/ledger";
import { cloudStorage } from "../cloud/storage";
import { thermalAiBaseUrl } from "../config";

const router = express.Router();

const simulationControlSchema = z.object({
  action: z.enum(["start", "pause", "stop", "reset", "speed", "cycle"]),
  value: z.union([z.number(), z.string()]).optional(),
});

const anomalySchema = z.object({
  type: z.enum(ANOMALY_TEST_TYPES).default("voltage_spike"),
});

/**
 * Restricts singleton test-bench / hardware stream mutations to admins or verified primary workspace operators.
 */
function requirePrimaryBenchAccess(req: Request, res: Response, next: express.NextFunction) {
  const user = (req as AuthenticatedRequest).user;
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (user.role === "admin") return next();
  if ((user.tenantId || 1) === 1 && user.onboardingCompleted !== false) {
    return next();
  }
  return res.status(403).json({
    error: "Forbidden: Shared bench controls are restricted to administrators or primary workspace operators.",
  });
}

async function userOwnsBatteryPack(user: AuthenticatedRequest["user"], batteryId: string): Promise<boolean> {
  if (!user) return false;
  if (user.role === "admin") return true;
  const tenantId = user.tenantId || 1;
  if (tenantId === 1 && batteryId === "BAT-PAN18650PF-001") return true;
  const [match] = await db
    .select({ id: schema.vehicles.id })
    .from(schema.vehicles)
    .where(and(eq(schema.vehicles.batteryId, batteryId), eq(schema.vehicles.tenantId, tenantId)))
    .limit(1);
  return Boolean(match);
}

async function loadLatestDbSnapshot(isAdmin: boolean, tenantId: number) {
  try {
    const [[latestTel], [latestPred], [latestBatch]] = await Promise.all([
      db
        .select()
        .from(schema.telemetryRecords)
        .where(isAdmin ? undefined : eq(schema.telemetryRecords.tenantId, tenantId))
        .orderBy(desc(schema.telemetryRecords.createdAt))
        .limit(1),
      db
        .select()
        .from(schema.predictionRecords)
        .where(isAdmin ? undefined : eq(schema.predictionRecords.tenantId, tenantId))
        .orderBy(desc(schema.predictionRecords.createdAt))
        .limit(1),
      db
        .select({ id: schema.merkleBatches.id })
        .from(schema.merkleBatches)
        .where(isAdmin ? undefined : eq(schema.merkleBatches.tenantId, tenantId))
        .orderBy(desc(schema.merkleBatches.createdAt))
        .limit(1),
    ]);
    const latestAnchor = latestBatch
      ? (
          await db
            .select()
            .from(schema.ledgerAnchors)
            .where(eq(schema.ledgerAnchors.batchId, latestBatch.id))
            .limit(1)
        )[0]
      : null;
    return {
      telemetry: latestTel
        ? {
            id: latestTel.id,
            deviceId: latestTel.deviceId,
            dataSource: latestTel.dataSource,
            voltage_v: latestTel.voltageV,
            current_a: latestTel.currentA,
            ah: latestTel.ah,
            chamber_temp_degC: latestTel.chamberTempDegC,
            power_w: latestTel.powerW,
            reference_temp_degC: latestTel.referenceTempDegC,
            trustDecision: latestTel.trustDecision,
            recordHash: latestTel.recordHash,
            createdAt: latestTel.createdAt,
          }
        : null,
      prediction: latestPred
        ? {
            predictedTempDegC: latestPred.predictedTempDegC,
            referenceTempDegC: latestPred.referenceTempDegC,
            residualDegC: latestPred.residualDegC,
            latencyMs: latestPred.latencyMs,
            confidence: latestPred.confidence,
            oodStatus: latestPred.oodStatus,
            createdAt: latestPred.createdAt,
          }
        : null,
      anchor: latestAnchor
        ? {
            batchId: latestAnchor.batchId,
            fabricTxId: latestAnchor.fabricTxId,
            merkleRoot: latestAnchor.merkleRoot,
            blockNumber: latestAnchor.blockNumber,
          }
        : null,
    };
  } catch {
    return null;
  }
}

async function loadPersistenceCounts(isAdmin: boolean, tenantId: number) {
  try {
    const [telemetry, predictions, quarantined, batches] = await Promise.all([
      db
        .select({ n: count() })
        .from(schema.telemetryRecords)
        .where(isAdmin ? undefined : eq(schema.telemetryRecords.tenantId, tenantId)),
      db
        .select({ n: count() })
        .from(schema.predictionRecords)
        .where(isAdmin ? undefined : eq(schema.predictionRecords.tenantId, tenantId)),
      db
        .select({ n: count() })
        .from(schema.quarantinedRecords)
        .where(isAdmin ? undefined : eq(schema.quarantinedRecords.tenantId, tenantId)),
      db
        .select({ id: schema.merkleBatches.id })
        .from(schema.merkleBatches)
        .where(isAdmin ? undefined : eq(schema.merkleBatches.tenantId, tenantId)),
    ]);
    const batchIds = batches.map((b) => b.id);
    const anchors = isAdmin
      ? await db.select({ n: count() }).from(schema.ledgerAnchors)
      : batchIds.length > 0
      ? await db
          .select({ n: count() })
          .from(schema.ledgerAnchors)
          .where(inArray(schema.ledgerAnchors.batchId, batchIds))
      : [{ n: 0 }];
    return {
      persistenceAvailable: true,
      telemetryRecords: Number(telemetry[0]?.n ?? 0),
      predictionRecords: Number(predictions[0]?.n ?? 0),
      quarantinedRecords: Number(quarantined[0]?.n ?? 0),
      merkleBatches: batches.length,
      ledgerAnchors: Number(anchors[0]?.n ?? 0),
    };
  } catch {
    return {
      persistenceAvailable: false,
      telemetryRecords: null,
      predictionRecords: null,
      quarantinedRecords: null,
      merkleBatches: null,
      ledgerAnchors: null,
    };
  }
}

/**
 * GET /api/trustsense/status
 * Unified system status for UI panels
 */
router.get("/status", requireAuth, async (req: Request, res: Response) => {
  try {
    const simState = simulationEngine.getState();
    const pipelineState = telemetryPipeline.getState();
    const acquisition = acquisitionManager.getStatus();
    const ledgerStatus = await ledgerGateway.getStatus();
    const storageStatus = cloudStorage.getStatus();

    let modelStatus = { status: "unknown", ready: false };
    try {
      const resp = await new Promise<any>((resolve) => {
        const req = http
          .get(`${thermalAiBaseUrl()}/health`, (r) => {
            let b = "";
            r.on("data", (c) => (b += c));
            r.on("end", () => {
              try {
                resolve(JSON.parse(b));
              } catch {
                resolve({ status: "error", ready: false });
              }
            });
          });
        req.setTimeout(2000, () => {
          req.destroy();
          resolve({ status: "timeout", ready: false });
        });
        req.on("error", () => resolve({ status: "offline", ready: false }));
      });
      modelStatus = resp;
    } catch {}

    const reqUser = (req as AuthenticatedRequest).user!;
    const isAdmin = reqUser.role === "admin";
    const tenantId = reqUser.tenantId || 1;
    const [counts, latestDbSnapshot] = await Promise.all([
      loadPersistenceCounts(isAdmin, tenantId),
      loadLatestDbSnapshot(isAdmin, tenantId),
    ]);

    res.json({
      pipeline: "TrustSense-BMS Battery Thermal Intelligence",
      status: "operational",
      simulation: simState,
      pipelineState,
      acquisition,
      model: modelStatus,
      ledger: ledgerStatus,
      storage: storageStatus,
      counts,
      latestDbSnapshot,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Error fetching trust status:", err);
    res.status(500).json({ error: "Failed to fetch TrustSense-BMS status" });
  }
});

/**
 * GET /api/trustsense/cycles
 * List available real Panasonic 18650PF drive cycles
 */
router.get("/cycles", requireAuth, async (req: Request, res: Response) => {
  try {
    const cyclesRes = await new Promise<any>((resolve) => {
      const req = http
        .get(`${thermalAiBaseUrl()}/api/dataset/cycles`, (r) => {
          let b = "";
          r.on("data", (c) => (b += c));
          r.on("end", () => {
            try {
              resolve(JSON.parse(b));
            } catch {
              resolve({ count: 0, cycles: [] });
            }
          });
        });
      req.setTimeout(2000, () => {
        req.destroy();
        resolve({ count: 0, cycles: [] });
      });
      req.on("error", () => resolve({ count: 0, cycles: [] }));
    });
    res.json(cyclesRes);
  } catch (err) {
    res.status(500).json({ error: "Failed to list cycles" });
  }
});

/**
 * POST /api/trustsense/simulation/control
 * Control playback: start, pause, stop, reset, speed, cycle
 */
router.post("/simulation/control", requireAuth, requirePrimaryBenchAccess, async (req: Request, res: Response) => {
  const parsed = simulationControlSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid simulation control action" });
  }
  const { action, value } = parsed.data;

  try {
    let state;
    switch (action) {
      case "start":
        state = await simulationEngine.start();
        break;
      case "pause":
        state = simulationEngine.pause();
        break;
      case "stop":
        state = await simulationEngine.stop();
        break;
      case "reset":
        state = await simulationEngine.reset();
        break;
      case "speed":
        state = simulationEngine.setSpeed(Number(value) || 1.0);
        break;
      case "cycle":
        if (typeof value === "string") {
          await simulationEngine.stop();
          await simulationEngine.loadDataset(value);
          state = simulationEngine.getState();
        }
        break;
      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    res.json({ success: true, action, state });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Simulation control error" });
  }
});

/**
 * GET /api/trustsense/simulation/stream
 * Server-Sent Events (SSE) live telemetry, prediction, and trust channel
 */
router.get("/simulation/stream", requireAuth, requirePrimaryBenchAccess, (req: Request, res: Response) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  simulationEngine.addSseClient(res);
});

/**
 * POST /api/trustsense/telemetry/ingest
 * Physical BMS / gateway HTTP ingestion (read-only). Optional header X-Telemetry-Token.
 */
router.post("/telemetry/ingest", async (req: Request, res: Response) => {
  if (!acquisitionManager.authorize(req.header("x-telemetry-token") || undefined)) {
    return res.status(401).json({ error: "Invalid or missing X-Telemetry-Token" });
  }
  try {
    const result = await acquisitionManager.ingestHttp(req.body || {});
    return res.status(result.status).json(result.body);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Ingest failed" });
  }
});

/**
 * GET /api/trustsense/telemetry/status
 */
router.get("/telemetry/status", requireAuth, (_req: Request, res: Response) => {
  res.json({
    acquisition: acquisitionManager.getStatus(),
    pipeline: telemetryPipeline.getState(),
  });
});

/**
 * POST /api/trustsense/telemetry/feed/start
 * Activates simulated live CAN bus ingest stream
 */
router.post("/telemetry/feed/start", requireAuth, requirePrimaryBenchAccess, async (req: Request, res: Response) => {
  const hz = Math.min(10, Math.max(1, Number(req.body?.hz) || 2));
  await acquisitionManager.startLiveFeed(hz);
  res.json({
    active: true,
    message: `Live BMS CAN telemetry feed activated at ${hz} Hz.`,
    acquisition: acquisitionManager.getStatus(),
  });
});

/**
 * POST /api/trustsense/telemetry/feed/stop
 * Deactivates simulated live CAN bus ingest stream
 */
router.post("/telemetry/feed/stop", requireAuth, requirePrimaryBenchAccess, (_req: Request, res: Response) => {
  acquisitionManager.stopLiveFeed();
  res.json({
    active: false,
    message: "Live telemetry stream stopped.",
    acquisition: acquisitionManager.getStatus(),
  });
});

/**
 * POST /api/trustsense/telemetry/feed/single
 * Ingests a single authentic live CAN frame
 */
router.post("/telemetry/feed/single", requireAuth, requirePrimaryBenchAccess, async (_req: Request, res: Response) => {
  const result = await acquisitionManager.injectSimulatedPacket();
  res.json(result);
});

/**
 * POST /api/trustsense/telemetry/feed/anomaly
 * Injects deliberate cyber-physical anomaly to trigger trust gate in live device mode
 */
router.post("/telemetry/feed/anomaly", requireAuth, requirePrimaryBenchAccess, async (req: Request, res: Response) => {
  const parsed = anomalySchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid anomaly type" });
  }
  const type = parsed.data.type;
  let overrides: Record<string, any> = {};

  if (type === "voltage_spike") {
    overrides = { voltage_v: 4.888, power_w: 14.664 };
  } else if (type === "power_mismatch") {
    overrides = { voltage_v: 3.75, current_a: -2.0, power_w: 25.0 }; // Violates |P - V*I| <= 0.2W
  } else if (type === "slew_rate") {
    overrides = { voltage_v: 2.1, power_w: -6.3 }; // Violates safe cell boundary
  }

  const result = await acquisitionManager.injectSimulatedPacket(overrides);
  const reqUser = (req as AuthenticatedRequest).user!;
  void writeAuditLog({
    tenantId: reqUser.tenantId || 1,
    entityType: "trust_gate",
    entityId: String(type),
    actionType: "ANOMALY_INJECTED_LIVE",
    performedBy: reqUser.id,
    performedByName: reqUser.name || reqUser.email,
    description: `Executed live anomaly test '${type}' against cyber-physical trust gate.`,
  });

  res.json({
    injected: true,
    type,
    result,
    message: `Injected live anomaly '${type}'. Cyber-trust gate evaluated and quarantined packet.`,
  });
});

/**
 * POST /api/trustsense/simulation/anomaly
 * Inject a test anomaly to test live trust layer blocking
 */
router.post("/simulation/anomaly", requireAuth, requirePrimaryBenchAccess, (req: Request, res: Response) => {
  const { type } = req.body;
  if (!["voltage_spike", "current_surge", "power_mismatch", "nan_value"].includes(type)) {
    return res.status(400).json({ error: "Invalid anomaly type." });
  }

  simulationEngine.injectTestAnomaly(type);
  const reqUser = (req as AuthenticatedRequest).user!;
  void writeAuditLog({
    tenantId: reqUser.tenantId || 1,
    entityType: "trust_gate",
    entityId: String(type),
    actionType: "ANOMALY_INJECTED_REPLAY",
    performedBy: reqUser.id,
    performedByName: reqUser.name || reqUser.email,
    description: `Injected simulation replay test anomaly '${type}'.`,
  });
  res.json({ success: true, message: `Injected test anomaly '${type}'. Watch the Trust Panel block it!` });
});

/**
 * GET /api/trustsense/provenance/batches
 * List recent Merkle batches committed to the ledger (summary projection excludes heavy leaves/treeStructure blobs)
 */
router.get("/provenance/batches", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthenticatedRequest).user!;
    const batches = await db
      .select({
        id: schema.merkleBatches.id,
        sessionId: schema.merkleBatches.sessionId,
        batchIndex: schema.merkleBatches.batchIndex,
        merkleRoot: schema.merkleBatches.merkleRoot,
        leafCount: schema.merkleBatches.leafCount,
        startRecordId: schema.merkleBatches.startRecordId,
        endRecordId: schema.merkleBatches.endRecordId,
        s3ObjectKey: schema.merkleBatches.s3ObjectKey,
        storageProvider: schema.merkleBatches.storageProvider,
        sha256Checksum: schema.merkleBatches.sha256Checksum,
        uploadedAt: schema.merkleBatches.uploadedAt,
        tenantId: schema.merkleBatches.tenantId,
        status: schema.merkleBatches.status,
        createdAt: schema.merkleBatches.createdAt,
      })
      .from(schema.merkleBatches)
      .where(user.role === "admin" ? undefined : eq(schema.merkleBatches.tenantId, user.tenantId || 1))
      .orderBy(desc(schema.merkleBatches.createdAt))
      .limit(20);

    const anchors = await db
      .select()
      .from(schema.ledgerAnchors)
      .orderBy(desc(schema.ledgerAnchors.createdAt))
      .limit(50);

    const anchorMap = new Map(anchors.map((a) => [a.batchId, a]));

    const combined = batches.map((b) => ({
      ...b,
      anchor: anchorMap.get(b.id) || null,
    }));

    res.json({ count: combined.length, batches: combined });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/trustsense/provenance/verify/:recordId
 * Independent cryptographic verification of a stored record
 */
router.get("/provenance/verify/:recordId", requireAuth, async (req: Request, res: Response) => {
  const recordId = req.params.recordId as string;
  if (!SAFE_ID_REGEX.test(recordId)) {
    return res.status(400).json({ error: "Invalid record identifier format." });
  }
  const reqUser = (req as AuthenticatedRequest).user!;

  try {
    // 1. Fetch telemetry record from DB
    const records = await db
      .select()
      .from(schema.telemetryRecords)
      .where(eq(schema.telemetryRecords.id, recordId))
      .limit(1);

    if (records.length === 0) {
      return res.status(404).json({ error: `Record '${recordId}' not found.` });
    }

    const rec = records[0];
    if (reqUser.role !== "admin" && rec.tenantId !== (reqUser.tenantId || 1)) {
      return res.status(403).json({ error: "Forbidden: Cross-tenant verification access denied." });
    }
    if (!rec.batchId) {
      return res.json({
        verified: false,
        recordId,
        reason: "Record is still in active buffer and has not yet been sealed into a Merkle batch.",
      });
    }

    // 2. Fetch Merkle batch
    const batches = await db
      .select()
      .from(schema.merkleBatches)
      .where(eq(schema.merkleBatches.id, rec.batchId))
      .limit(1);

    if (batches.length === 0) {
      return res.status(404).json({ error: `Batch '${rec.batchId}' not found.` });
    }

    const batch = batches[0];
    if (reqUser.role !== "admin" && batch.tenantId !== (reqUser.tenantId || 1)) {
      return res.status(403).json({ error: "Forbidden: Cross-tenant batch verification denied." });
    }
    const leaves = batch.leaves as MerkleLeaf[];
    const leaf = leaves.find((l) => l.recordId === recordId);

    if (!leaf) {
      return res.status(404).json({ error: `Record leaf not found in batch '${rec.batchId}'.` });
    }

    // 3. Reconstruct Canonical Payload
    const canonicalPayload: CanonicalTelemetryPayload = {
      schemaVersion: "1.0",
      recordId: rec.id,
      sampleTime: rec.sampleTime,
      simulationTime: rec.simulationTime.toISOString(),
      voltage_v: rec.voltageV,
      current_a: rec.currentA,
      ah: rec.ah,
      chamber_temp_degC: rec.chamberTempDegC,
      power_w: rec.powerW,
      current_abs_a: rec.currentAbsA,
      trustDecision: rec.trustDecision,
    };

    // 4. Verify against on-chain Fabric anchor
    const verification = MerkleTree.verifyRecord(
      canonicalPayload,
      rec.recordHash,
      leaf.proof,
      batch.merkleRoot
    );

    const onChainAnchor = await ledgerGateway.verifyOnChain(
      rec.batchId,
      rec.recordHash,
      leaf.proof
    );

    res.json({
      ...verification,
      batchId: rec.batchId,
      onChainAnchor,
      evidenceUrl: `/api/trustsense/evidence/${rec.batchId}`,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/trustsense/provenance/tamper_test
 * Demonstrates tamper detection by modifying a committed record
 */
router.post("/provenance/tamper_test", requireAuth, requirePrimaryBenchAccess, async (req: Request, res: Response) => {
  const { recordId, fieldToTamper, tamperedValue } = req.body;
  const reqUser = (req as AuthenticatedRequest).user!;
  const isAdmin = reqUser.role === "admin";
  const tenantId = reqUser.tenantId || 1;

  try {
    // Pick the latest batched record within tenant scope if none specified
    let targetId = recordId;
    if (!targetId) {
      const latest = await db
        .select()
        .from(schema.telemetryRecords)
        .where(
          isAdmin
            ? isNotNull(schema.telemetryRecords.batchId)
            : and(isNotNull(schema.telemetryRecords.batchId), eq(schema.telemetryRecords.tenantId, tenantId))
        )
        .orderBy(desc(schema.telemetryRecords.createdAt))
        .limit(1);

      if (latest.length === 0) {
        return res.status(400).json({ error: "No committed batches available yet for your tenant. Run simulation first." });
      }
      targetId = latest[0].id;
    }

    const recs = await db
      .select()
      .from(schema.telemetryRecords)
      .where(eq(schema.telemetryRecords.id, targetId))
      .limit(1);

    if (recs.length === 0) return res.status(404).json({ error: "Record not found" });
    const rec = recs[0];
    if (!isAdmin && rec.tenantId !== tenantId) {
      return res.status(403).json({ error: "Forbidden: Cross-tenant tamper audit denied." });
    }

    const batches = await db
      .select()
      .from(schema.merkleBatches)
      .where(eq(schema.merkleBatches.id, rec.batchId!))
      .limit(1);

    const batch = batches[0];
    if (!batch || (!isAdmin && batch.tenantId !== tenantId)) {
      return res.status(403).json({ error: "Forbidden: Batch not accessible for this tenant." });
    }
    const leaves = batch.leaves as MerkleLeaf[];
    const leaf = leaves.find((l) => l.recordId === targetId)!;

    // Normal canonical payload
    const originalPayload: CanonicalTelemetryPayload = {
      schemaVersion: "1.0",
      recordId: rec.id,
      sampleTime: rec.sampleTime,
      simulationTime: rec.simulationTime.toISOString(),
      voltage_v: rec.voltageV,
      current_a: rec.currentA,
      ah: rec.ah,
      chamber_temp_degC: rec.chamberTempDegC,
      power_w: rec.powerW,
      current_abs_a: rec.currentAbsA,
      trustDecision: rec.trustDecision,
    };

    // Deliberately tampered payload
    const tamperedPayload: any = { ...originalPayload };
    const field = fieldToTamper || "voltage_v";
    const oldVal = (originalPayload as any)[field];
    const newVal = tamperedValue !== undefined ? tamperedValue : (typeof oldVal === "number" ? oldVal + 0.5 : "TAMPERED");
    tamperedPayload[field] = newVal;

    const originalCanonical = canonicalizeRecord(originalPayload);
    const tamperedCanonical = canonicalizeRecord(tamperedPayload);

    const originalHash = sha256(originalCanonical);
    const tamperedHash = sha256(tamperedCanonical);

    // Verify original (should PASS)
    const originalCheck = MerkleTree.verifyRecord(
      originalPayload,
      rec.recordHash,
      leaf.proof,
      batch.merkleRoot
    );

    // Verify tampered (must FAIL!)
    const tamperedCheck = MerkleTree.verifyRecord(
      tamperedPayload,
      rec.recordHash,
      leaf.proof,
      batch.merkleRoot
    );

    const reqUser = (req as AuthenticatedRequest).user!;
    void writeAuditLog({
      tenantId: reqUser.tenantId || 1,
      entityType: "merkle_batch",
      entityId: String(rec.batchId),
      actionType: "TAMPER_AUDIT_EXECUTED",
      performedBy: reqUser.id,
      performedByName: reqUser.name || reqUser.email,
      description: `Executed cryptographic tamper verification demo on record ${targetId} (${field}).`,
    });

    res.json({
      test: "Deliberate Tamper Detection Demonstration",
      targetRecordId: targetId,
      batchId: rec.batchId,
      anchoredMerkleRoot: batch.merkleRoot,
      tamperingApplied: {
        field,
        originalValue: oldVal,
        tamperedValue: newVal,
      },
      hashComparison: {
        storedRecordHash: rec.recordHash,
        calculatedOriginalHash: originalHash,
        calculatedTamperedHash: tamperedHash,
        hashMatchesStored: tamperedHash === rec.recordHash,
      },
      auditResult: {
        originalVerification: originalCheck.verified ? "VERIFIED (Pass)" : "FAILED",
        tamperedVerification: tamperedCheck.verified ? "VERIFIED" : "FAILED (Tampering Caught!)",
        tamperDetected: tamperedCheck.tamperDetected,
        auditLogs: tamperedCheck.details,
      },
      conclusion: "Cryptographic SHA-256 and Merkle proof guarantee tamper evidence. Any modification to off-chain data fails mathematical verification.",
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/trustsense/evidence/:batchId
 * Fetch full off-chain evidence manifest for a batch (protected against directory traversal & cross-tenant access)
 */
router.get("/evidence/:batchId", requireAuth, async (req: Request, res: Response) => {
  const batchId = req.params.batchId as string;
  if (!/^[a-zA-Z0-9_\-]+$/.test(batchId)) {
    return res.status(400).json({ error: "Invalid batch ID format." });
  }

  const user = (req as AuthenticatedRequest).user!;
  const tenantId = user.tenantId || 1;
  const userRole = user.role;

  try {
    const evidence = await cloudStorage.getBatchEvidence(batchId, tenantId, userRole);
    if (!evidence) {
      return res.status(404).json({ error: `Evidence file for batch '${batchId}' not found.` });
    }
    res.json(evidence);
  } catch (err: any) {
    if (err.status === 403) {
      return res.status(403).json({ error: err.message });
    }
    res.status(500).json({ error: "Failed to retrieve evidence." });
  }
});

/**
 * POST /api/trustsense/storage/probe
 * Tests genuine AWS S3 upload, readback, integrity check, and cleanup
 */
router.post("/storage/probe", requireAuth, requirePrimaryBenchAccess, async (req: Request, res: Response) => {
  try {
    const result = await cloudStorage.probeLiveS3Connection();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});


/**
 * GET /api/trustsense/passport/:batteryId
 * Fetch digital battery passport (strictly tenant-scoped)
 */
router.get("/passport/:batteryId", requireAuth, async (req: Request, res: Response) => {
  const batteryId = req.params.batteryId as string;
  if (!SAFE_ID_REGEX.test(batteryId)) {
    return res.status(400).json({ error: "Invalid battery pack identifier format." });
  }
  const reqUser = (req as AuthenticatedRequest).user!;
  try {
    const allowed = await userOwnsBatteryPack(reqUser, batteryId);
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden: Cross-tenant battery passport access denied." });
    }
    const passport = await ledgerGateway.getBatteryPassport(batteryId);
    if (!passport) {
      return res.status(404).json({ error: `Passport for '${batteryId}' not found.` });
    }
    res.json(passport);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/trustsense/quarantine
 * List quarantined records strictly scoped to authenticated tenant
 */
router.get("/quarantine", requireAuth, async (req: Request, res: Response) => {
  const reqUser = (req as AuthenticatedRequest).user!;
  const isAdmin = reqUser.role === "admin";
  const tenantId = reqUser.tenantId || 1;
  try {
    const records = await db
      .select()
      .from(schema.quarantinedRecords)
      .where(isAdmin ? undefined : eq(schema.quarantinedRecords.tenantId, tenantId))
      .orderBy(desc(schema.quarantinedRecords.createdAt))
      .limit(50);
    res.json({ count: records.length, records });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
