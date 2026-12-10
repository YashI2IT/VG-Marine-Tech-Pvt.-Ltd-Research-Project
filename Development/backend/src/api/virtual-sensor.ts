import express, { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import multer from "multer";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { writeAuditLog } from "../utils/audit";

const router = express.Router();
router.use(requireAuth);

const ALLOWED_DATASET_EXTENSIONS = new Set([".mat", ".csv"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB cap
const latestResultsByTenant = new Map<number, any>();

function getModelDir(): string {
  const candidates = [
    path.resolve(__dirname, "../../../../models"),
    path.resolve(__dirname, "../../../models"),
    path.resolve(process.cwd(), "models"),
    path.resolve(process.cwd(), "../models"),
    path.resolve(process.cwd(), "../../models"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return path.resolve(__dirname, "../../../../models");
}

const uploadDir = path.resolve(__dirname, "../../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ALLOWED_DATASET_EXTENSIONS.has(ext) ? ext : ".bin";
    cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_DATASET_EXTENSIONS.has(ext)) {
      return cb(new Error("Unsupported dataset format. Only .mat and .csv files are permitted."));
    }
    cb(null, true);
  },
});

function handleDatasetUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("dataset")(req, res, (err: any) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "Dataset file exceeds maximum allowed size (25 MB)." });
      }
      return res.status(400).json({ error: `Invalid file upload: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ error: err.message || "Invalid dataset upload." });
    }
    next();
  });
}

function validateUploadedDatasetContent(filePath: string, ext: string): boolean {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(uploadDir + path.sep)) {
    return false;
  }
  const fd = fs.openSync(resolved, "r");
  try {
    const header = Buffer.alloc(64);
    const bytesRead = fs.readSync(fd, header, 0, 64, 0);
    if (bytesRead <= 0) return false;
    if (ext === ".mat") {
      const ascii = header.subarray(0, bytesRead).toString("ascii");
      const isMat5 = ascii.startsWith("MATLAB");
      const isHdf5 = bytesRead >= 4 && header[0] === 0x89 && header[1] === 0x48 && header[2] === 0x44 && header[3] === 0x46;
      return isMat5 || isHdf5;
    }
    if (ext === ".csv") {
      // Reject binary NUL bytes inside CSV uploads
      return !header.subarray(0, bytesRead).includes(0x00);
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}

router.post("/predict", handleDatasetUpload, (req, res) => {
  const user = (req as AuthenticatedRequest).user!;
  const tenantId = user.tenantId || 1;
  let filePath = "";
  let usingFallback = false;

  if (req.file) {
    const resolvedUpload = path.resolve(req.file.path);
    const ext = path.extname(resolvedUpload).toLowerCase();
    if (!validateUploadedDatasetContent(resolvedUpload, ext)) {
      try {
        if (fs.existsSync(resolvedUpload)) fs.unlinkSync(resolvedUpload);
      } catch {}
      return res.status(400).json({ error: "Uploaded file content does not match a valid .mat or .csv dataset." });
    }
    filePath = resolvedUpload;
  } else {
    if (user.role !== "admin" && tenantId !== 1) {
      return res.status(400).json({ error: "Please attach a .mat or .csv dataset file for offline prediction." });
    }
    filePath = path.join(
      getModelDir(),
      "wykht8y7tg-1/Panasonic 18650PF Data/10degC/Drive Cycles/03-27-17_09.06 10degC_UDDS_Pan18650PF.mat"
    );
    usingFallback = true;
  }

  const scriptPath = path.join(getModelDir(), "virtual_sensor/predict_api.py");
  const pythonProcess = spawn("python", [scriptPath, "--file", filePath], {
    shell: false,
  });

  let stdoutData = "";
  let stderrData = "";

  pythonProcess.stdout.on("data", (data) => {
    stdoutData += data.toString();
  });

  pythonProcess.stderr.on("data", (data) => {
    stderrData += data.toString();
  });

  pythonProcess.on("close", (code) => {
    try {
      if (!usingFallback && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (e) {
      console.error("Error deleting uploaded file:", e);
    }

    if (code !== 0) {
      console.error("Python virtual-sensor script exited with code", code, stderrData);
      return res.status(500).json({ error: "Offline thermal prediction process failed. Check dataset columns and try again." });
    }

    try {
      const jsonStr = stdoutData.trim().split("\n").pop();
      if (!jsonStr) throw new Error("Empty response from inference script");

      const result = JSON.parse(jsonStr);
      if (result.error) {
        return res.status(400).json({ error: String(result.error) });
      }

      latestResultsByTenant.set(tenantId, result);
      void writeAuditLog({
        tenantId,
        entityType: "virtual_sensor",
        entityId: usingFallback ? "default-panasonic-cycle" : "uploaded-dataset",
        actionType: "OFFLINE_PREDICTION_EXECUTED",
        performedBy: user.id,
        performedByName: user.name || user.email,
        description: `Executed offline CNN-LSTM prediction (${usingFallback ? "workspace reference cycle" : "tenant upload"}).`,
      });
      res.json(result);
    } catch (parseError) {
      console.error("Error parsing python output:", parseError, stdoutData);
      res.status(500).json({ error: "Failed to parse prediction results cleanly." });
    }
  });
});

router.get("/latest", (req, res) => {
  const user = (req as AuthenticatedRequest).user!;
  const tenantId = user.tenantId || 1;
  const tenantResult = latestResultsByTenant.get(tenantId);
  if (tenantResult) {
    return res.json(tenantResult);
  }
  return res.json({ status: "idle", message: "No offline prediction run in your workspace session yet." });
});

export default router;
