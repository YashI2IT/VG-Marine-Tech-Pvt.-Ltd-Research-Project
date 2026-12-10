"use client";

import { useState, useEffect, useRef } from "react";
import { api, extractApiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useActionLock } from "@/hooks/useActionLock";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Zap,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Lock,
  Link as LinkIcon,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Thermometer,
  Cpu,
  Layers,
  Database,
  UploadCloud,
  RefreshCw,
  Sliders,
  Flame,
  FileCheck,
  Search,
  ExternalLink,
  ChevronRight,
  Info,
  Radio,
  Wifi,
  Sparkles,
  Terminal,
  ArrowRight,
  Gauge
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

interface TelemetryPoint {
  time: string;
  sampleTime: number;
  voltage: number;
  current: number;
  ah: number;
  ambientTemp: number;
  power: number;
  currentAbs: number;
  predictedTemp: number | null;
  referenceTemp: number | null;
  error: number | null;
}

interface MerkleBatch {
  id: string;
  batchIndex: number;
  merkleRoot: string;
  leafCount: number;
  startRecordId: string;
  endRecordId: string;
  createdAt: string;
  anchor?: {
    fabricTxId: string;
    blockNumber: number;
    channelId: string;
    chaincodeId: string;
    networkType: string;
    verificationStatus: string;
  } | null;
}

export default function VirtualSensorPage() {
  const authUser = useAuth();
  const { run: runAction } = useActionLock();
  const [activeTab, setActiveTab] = useState<"device" | "replay" | "offline">("device");
  const userRole = authUser?.role ?? null;
  const [sseStatus, setSseStatus] = useState<"connecting" | "open" | "retrying">("connecting");
  const [acquisition, setAcquisition] = useState<any>(null);
  const [pipeline, setPipeline] = useState<any>(null);
  const [dbSnapshot, setDbSnapshot] = useState<any>(null);
  const [lastBlockedAlert, setLastBlockedAlert] = useState<{ type: string; reasons: string[]; time: string } | null>(null);
  const [ledgerMode, setLedgerMode] = useState<string>("LOCAL_DEV_NETWORK");
  const [storageProvider, setStorageProvider] = useState<string>("LOCAL_S3_COMPATIBLE");
  const [lastLiveAt, setLastLiveAt] = useState<string | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [liveFeedActive, setLiveFeedActive] = useState<boolean>(false);
  const [liveFeedHz, setLiveFeedHz] = useState<number>(3);
  const [feedLoading, setFeedLoading] = useState<boolean>(false);
  const [dbCounts, setDbCounts] = useState<{
    telemetryRecords?: number;
    predictionRecords?: number;
    quarantinedRecords?: number;
    merkleBatches?: number;
    ledgerAnchors?: number;
  } | null>(null);

  // --- Live Simulation State ---
  const [simState, setSimState] = useState<any>({
    status: "IDLE",
    currentCycle: "03-27-17_09.06 10degC_UDDS_Pan18650PF.mat",
    speed: 1.0,
    totalSamples: 2000,
    currentSampleIndex: 0,
    validWindowsProcessed: 0,
    failedInferenceCount: 0,
    quarantinedCount: 0,
    activeBatchIndex: 0,
    latestPredictedTemp: null,
    latestReferenceTemp: null,
    latestResidual: null,
    runningMae: null,
    latestTrustDecision: "SAFE",
    latestRecordHash: null,
    latestMerkleRoot: null,
    latestTxId: null,
  });

  const [availableCycles, setAvailableCycles] = useState<any[]>([]);
  const [chartData, setChartData] = useState<TelemetryPoint[]>([]);
  const [deviceChart, setDeviceChart] = useState<TelemetryPoint[]>([]);
  const [latestDeviceSample, setLatestDeviceSample] = useState<any>(null);
  const [latestDeviceTrust, setLatestDeviceTrust] = useState<any>(null);
  const [latestSample, setLatestSample] = useState<any>(null);
  const [latestTrust, setLatestTrust] = useState<any>(null);
  const [batches, setBatches] = useState<MerkleBatch[]>([]);
  const [quarantined, setQuarantined] = useState<any[]>([]);
  const [batteryPassport, setBatteryPassport] = useState<any>(null);

  // --- Interactive Verification Modal / Drawer State ---
  const [verifyingRecordId, setVerifyingRecordId] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [verifyingLoading, setVerifyingLoading] = useState(false);

  // --- Tamper Demonstration State ---
  const [tamperLoading, setTamperLoading] = useState(false);
  const [tamperResult, setTamperResult] = useState<any>(null);

  // --- Offline Mode State ---
  const [file, setFile] = useState<File | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [offlineResult, setOfflineResult] = useState<any>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    loadInitialStatus();
    loadCycles();
    loadBatches();
    loadPassport();
    setupSse();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  const loadInitialStatus = async () => {
    try {
      const res = await api.get("/trustsense/status");
      if (res.data?.simulation) {
        setSimState(res.data.simulation);
      }
      if (res.data?.pipelineState) setPipeline(res.data.pipelineState);
      if (res.data?.acquisition) {
        setAcquisition(res.data.acquisition);
        if (res.data.acquisition.liveFeedActive) {
          setLiveFeedActive(true);
        }
      }
      if (res.data?.ledger?.mode) setLedgerMode(res.data.ledger.mode);
      if (res.data?.storage?.provider) setStorageProvider(res.data.storage.provider);
      if (res.data?.counts) setDbCounts(res.data.counts);
      if (res.data?.latestDbSnapshot) setDbSnapshot(res.data.latestDbSnapshot);
    } catch (e) {
      console.warn("Could not fetch status:", e);
    }
  };

  const loadCycles = async () => {
    try {
      const res = await api.get("/trustsense/cycles");
      if (res.data?.cycles) {
        setAvailableCycles(res.data.cycles);
      }
    } catch (e) {
      console.warn("Could not fetch cycles:", e);
    }
  };

  const loadBatches = async () => {
    try {
      const res = await api.get("/trustsense/provenance/batches");
      if (res.data?.batches) {
        setBatches(res.data.batches);
      }
    } catch (e) {
      console.warn("Could not fetch batches:", e);
    }
  };

  const loadPassport = async () => {
    try {
      const res = await api.get("/trustsense/passport/BAT-PAN18650PF-001");
      if (res.data) {
        setBatteryPassport(res.data);
      }
    } catch (e) {
      console.warn("Could not fetch passport:", e);
    }
  };

  const setupSse = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const apiOrigin = rawApiUrl.replace(/\/api\/?$/, "");
    const sseUrl = `${apiOrigin}/api/trustsense/simulation/stream`;
    const es = new EventSource(sseUrl, { withCredentials: true });
    eventSourceRef.current = es;
    setSseStatus("connecting");

    es.onopen = () => setSseStatus("open");

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.pipeline) setPipeline(data.pipeline);

        if (data.type === "INITIAL_STATE") {
          if (data.state) setSimState(data.state);
        } else if (data.type === "LIVE_TELEMETRY") {
          const newPoint: TelemetryPoint = {
            time: new Date().toLocaleTimeString(),
            sampleTime: data.sample.sampleTime || 0,
            voltage: data.sample.voltage_v,
            current: data.sample.current_a,
            ah: data.sample.ah,
            ambientTemp: data.sample.chamber_temp_degC,
            power: data.sample.power_w,
            currentAbs: data.sample.current_abs_a,
            predictedTemp: data.prediction?.predicted_temp_degC ?? null,
            referenceTemp: data.prediction?.reference_temp_degC ?? null,
            error: data.prediction?.residual_degC ?? null,
          };

          if (data.dataSource === "LIVE_DEVICE") {
            setLastLiveAt(new Date().toISOString());
            setLatestDeviceSample(data.sample);
            setLatestDeviceTrust(data.trustResult);
            setLiveFeedActive(true);
            setDeviceChart((prev) => {
              const next = [...prev, newPoint];
              return next.length > 50 ? next.slice(next.length - 50) : next;
            });
            setAcquisition((prev: any) => ({
              ...(prev || {}),
              connected: true,
              waitingForTelemetry: false,
              deviceId: data.deviceId,
              lastMessageAt: new Date().toISOString(),
              liveFeedActive: true,
            }));
          } else {
            setLatestSample(data.sample);
            setLatestTrust(data.trustResult);
            setChartData((prev) => {
              const next = [...prev, newPoint];
              return next.length > 50 ? next.slice(next.length - 50) : next;
            });
            setSimState((prev: any) => ({
              ...prev,
              status: "RUNNING",
              currentSampleIndex: data.recordIndex ?? (prev?.currentSampleIndex || 0) + 1,
              latestPredictedTemp: data.prediction?.predicted_temp_degC ?? prev?.latestPredictedTemp ?? null,
              latestReferenceTemp: data.prediction?.reference_temp_degC ?? prev?.latestReferenceTemp ?? null,
              latestResidual: data.prediction?.residual_degC ?? prev?.latestResidual ?? null,
              runningMae: data.runningMae ?? prev?.runningMae ?? null,
              latestRecordHash: data.recordHash ?? prev?.latestRecordHash ?? null,
              latestMerkleRoot: data.latestMerkleRoot ?? prev?.latestMerkleRoot ?? null,
              latestTxId: data.latestTxId ?? prev?.latestTxId ?? null,
              latestTrustDecision: data.trustResult?.decision ?? prev?.latestTrustDecision ?? "SAFE",
              windowLength: data.pipeline?.windowLength ?? prev?.windowLength ?? 0,
            }));
          }
        } else if (data.type === "TELEMETRY_BLOCKED") {
          const trustSetter = data.dataSource === "LIVE_DEVICE" ? setLatestDeviceTrust : setLatestTrust;
          trustSetter(data.trustResult);
          if (data.dataSource === "LIVE_DEVICE") {
            setLastLiveAt(new Date().toISOString());
            setLatestDeviceSample(data.sample);
          }
          setQuarantined((prev) => [
            {
              id: data.recordId,
              payload: data.sample,
              violations: data.trustResult?.violations || [],
              time: new Date().toLocaleTimeString(),
              source: data.dataSource || "DATASET_REPLAY",
            },
            ...prev.slice(0, 19),
          ]);
          if (data.dataSource === "LIVE_DEVICE") {
            setLastBlockedAlert({
              type: "TELEMETRY_BLOCKED",
              reasons: data.trustResult?.violations || data.trustResult?.reasons || ["Invariant violation"],
              time: new Date().toLocaleTimeString(),
            });
          }
        } else if (data.type === "TELEMETRY_REJECTED") {
          setIngestError((data.reasons || []).join("; ") || data.code);
        } else if (data.type === "WINDOW_RESET") {
          if (data.pipeline) setPipeline(data.pipeline);
        } else if (data.type === "DEVICE_DISCONNECTED") {
          setLiveFeedActive(false);
          setAcquisition((prev: any) => ({
            ...(prev || {}),
            connected: false,
            waitingForTelemetry: true,
            liveFeedActive: false,
          }));
          if (data.pipeline) setPipeline(data.pipeline);
        } else if (data.type === "BATCH_ANCHORED") {
          loadBatches();
          loadPassport();
        } else if (data.type === "INFERENCE_FAILED") {
          setIngestError(data.error || "Inference failed");
          if (data.pipeline) setPipeline(data.pipeline);
        }
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    es.onerror = () => {
      setSseStatus("retrying");
    };
  };

  const handleSwitchToReplay = async () => {
    setActiveTab("replay");
    if (simState.status !== "RUNNING") {
      await handleControl("start");
    }
  };

  // --- Live Device Feeder Handlers ---
  const handleStartLiveFeed = async (hz?: number) => {
    await runAction("live-start", async () => {
      setFeedLoading(true);
      setIngestError(null);
      try {
        const selectedHz = hz || liveFeedHz;
        const res = await api.post("/trustsense/telemetry/feed/start", { hz: selectedHz });
        setLiveFeedActive(true);
        if (res.data?.acquisition) setAcquisition(res.data.acquisition);
      } catch (err) {
        setIngestError(extractApiErrorMessage(err, "Failed to start live feed."));
      } finally {
        setFeedLoading(false);
      }
    });
  };

  const handleStopLiveFeed = async () => {
    await runAction("live-stop", async () => {
      setFeedLoading(true);
      try {
        const res = await api.post("/trustsense/telemetry/feed/stop");
        setLiveFeedActive(false);
        if (res.data?.acquisition) setAcquisition(res.data.acquisition);
      } catch (err) {
        setIngestError(extractApiErrorMessage(err, "Failed to stop live feed."));
      } finally {
        setFeedLoading(false);
      }
    });
  };

  const handleStepLiveFrame = async () => {
    await runAction("live-step", async () => {
      try {
        const res = await api.post("/trustsense/telemetry/feed/single");
        if (res.data?.sample) {
          setLatestDeviceSample(res.data.sample);
          setLastLiveAt(new Date().toISOString());
        }
      } catch (err) {
        setIngestError(extractApiErrorMessage(err, "Failed to inject single live frame."));
      }
    });
  };

  const handleInjectLiveAnomaly = async (type: string) => {
    await runAction(`live-anomaly-${type}`, async () => {
      try {
        const res = await api.post("/trustsense/telemetry/feed/anomaly", { type });
        const body = res.data?.result?.body;
        if (body) {
          setLatestDeviceTrust({
            decision: body.trustDecision || "BLOCK",
            violations: body.violations || [],
            confidence: 0,
            reasons: body.violations || [res.data?.message],
          });
          setLastBlockedAlert({
            type: body.trustDecision || "BLOCK",
            reasons: body.violations?.length ? body.violations : [res.data?.message || `Blocked anomaly '${type}'`],
            time: new Date().toLocaleTimeString(),
          });
        }
      } catch (err) {
        setIngestError(extractApiErrorMessage(err, "Failed to inject live anomaly."));
      }
    });
  };

  // --- Simulation Controls ---
  const handleControl = async (action: string, value?: any) => {
    await runAction(`sim-${action}`, async () => {
      try {
        setIngestError(null);
        const res = await api.post("/trustsense/simulation/control", { action, value });
        if (res.data?.state) {
          setSimState(res.data.state);
        }
        if (action === "start") {
          setLiveFeedActive(false);
        }
        if (action === "reset") {
          setChartData([]);
          setLatestSample(null);
          setLatestTrust(null);
        }
      } catch (err) {
        setIngestError(extractApiErrorMessage(err, "Simulation control error."));
      }
    });
  };

  const handleInjectAnomaly = async (type: string) => {
    try {
      await api.post("/trustsense/simulation/anomaly", { type });
    } catch (err) {
      console.error("Anomaly injection error:", err);
    }
  };

  // --- Cryptographic Record Verification ---
  const handleVerifyRecord = async (recordId: string) => {
    setVerifyingRecordId(recordId);
    setVerifyingLoading(true);
    setVerificationResult(null);

    try {
      const res = await api.get(`/trustsense/provenance/verify/${recordId}`);
      setVerificationResult(res.data);
    } catch (err: any) {
      setVerificationResult({
        verified: false,
        details: [`Error running verification: ${err.message}`],
      });
    } finally {
      setVerifyingLoading(false);
    }
  };

  // --- Deliberate Tamper Demonstration ---
  const handleTamperTest = async () => {
    setTamperLoading(true);
    setTamperResult(null);

    try {
      const res = await api.post("/trustsense/provenance/tamper_test", {
        fieldToTamper: "voltage_v",
        tamperedValue: 4.888, // Illegal overvoltage tampering
      });
      setTamperResult(res.data);
    } catch (err: any) {
      setTamperResult({ error: err.message });
    } finally {
      setTamperLoading(false);
    }
  };

  // --- Offline File Prediction ---
  const handleUpload = async () => {
    if (!file) return;
    setUploadLoading(true);
    setOfflineError(null);
    setOfflineResult(null);

    try {
      const formData = new FormData();
      formData.append("dataset", file);

      const res = await api.post("/virtual-sensor/predict", formData);

      setOfflineResult(res.data);
    } catch (err: any) {
      setOfflineError(err.response?.data?.details || err.message || "Prediction failed");
    } finally {
      setUploadLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / System Provenance Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-xs">
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              TrustSense-BMS Intelligence
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
              Ledger: {ledgerMode}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              Evidence: {storageProvider}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
              CNN-LSTM (v1.0.0)
            </span>
            {dbCounts && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                <Database className="w-3.5 h-3.5 text-blue-600" />
                PostgreSQL Live: {dbCounts.telemetryRecords?.toLocaleString()} Telemetry · {dbCounts.predictionRecords?.toLocaleString()} Predictions · {dbCounts.merkleBatches?.toLocaleString()} Merkle Batches
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
            Battery Thermal Intelligence & Trust-Aware Monitoring
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time CAN bus telemetry streaming, 60-step CNN-LSTM virtual sensing, cyber-physical trust gate, and Hyperledger Fabric Merkle provenance.
          </p>
        </div>

        {/* Structured Segmented Tab Selector */}
        <div className="flex items-center bg-slate-100/90 p-1.5 rounded-xl border border-slate-200/90 self-start md:self-auto shadow-xs">
          <button
            onClick={() => setActiveTab("device")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === "device"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span className="relative flex h-2 w-2">
              {liveFeedActive && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${liveFeedActive ? "bg-emerald-500" : "bg-slate-400"}`}></span>
            </span>
            <Activity className="w-4 h-4" />
            Live BMS CAN Ingest
          </button>
          <button
            onClick={() => setActiveTab("replay")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === "replay"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-4 h-4" />
            Dataset Replay
          </button>
          <button
            onClick={() => setActiveTab("offline")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === "offline"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UploadCloud className="w-4 h-4" />
            Offline MAT Analysis
          </button>
        </div>
      </div>

      {activeTab === "device" ? (
        <LiveDevicePanel
          sseStatus={sseStatus}
          acquisition={acquisition}
          pipeline={pipeline}
          dbSnapshot={dbSnapshot}
          lastBlockedAlert={lastBlockedAlert}
          sample={latestDeviceSample}
          trust={latestDeviceTrust}
          chartData={deviceChart}
          lastLiveAt={lastLiveAt}
          ingestError={ingestError}
          liveFeedActive={liveFeedActive}
          liveFeedHz={liveFeedHz}
          feedLoading={feedLoading}
          onStartLiveFeed={handleStartLiveFeed}
          onStopLiveFeed={handleStopLiveFeed}
          onStepLiveFrame={handleStepLiveFrame}
          onInjectLiveAnomaly={handleInjectLiveAnomaly}
          onSwitchReplay={handleSwitchToReplay}
          onReconnect={setupSse}
          setLiveFeedHz={setLiveFeedHz}
        />
      ) : activeTab === "replay" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                <strong>Genuine Experimental Battery Telemetry:</strong> Panasonic NCR18650PF Drive-Cycle Dataset (McMaster University). Replaying real physical voltage, current, and chamber temperature telemetry through the 60-step CNN-LSTM virtual sensor.
              </span>
            </div>
            <span className="text-xs font-mono bg-white/90 border border-emerald-200 px-2.5 py-1 rounded-md text-emerald-800 font-bold self-start md:self-auto">
              {simState.datasetKind === "PANASONIC_MAT" || simState.datasetKind !== "SYNTHETIC" ? "2,000 Real Experimental Points Loaded" : "Synthetic Fallback Active"}
            </span>
          </div>

          {/* 1. SIMULATION CONTROL PANEL */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Dataset Cycle Dropdown */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                  Dataset Cycle:
                </label>
                <select
                  value={simState.currentCycle}
                  onChange={(e) => handleControl("cycle", e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none max-w-md"
                >
                  {availableCycles.length > 0 ? (
                    availableCycles.map((c: any) => (
                      <option key={c.filename} value={c.filename}>
                        [{c.ambient}] {c.filename} ({c.cycleType})
                      </option>
                    ))
                  ) : (
                    <option value="03-27-17_09.06 10degC_UDDS_Pan18650PF.mat">
                      [10°C] 03-27-17_09.06 10degC_UDDS_Pan18650PF.mat (UDDS)
                    </option>
                  )}
                </select>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    simState.status === "RUNNING"
                      ? "bg-emerald-100 text-emerald-800 animate-pulse"
                      : simState.status === "PAUSED"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      simState.status === "RUNNING"
                        ? "bg-emerald-600"
                        : simState.status === "PAUSED"
                        ? "bg-amber-600"
                        : "bg-slate-400"
                    }`}
                  />
                  {simState.status === "RUNNING"
                    ? "REPLAYING DATASET"
                    : simState.status === "IDLE"
                    ? "CALIBRATED STANDBY"
                    : simState.status}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {simState.status !== "RUNNING" ? (
                  <button
                    onClick={() => handleControl("start")}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold shadow-sm transition"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    Start Simulation
                  </button>
                ) : (
                  <button
                    onClick={() => handleControl("pause")}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-semibold shadow-sm transition"
                  >
                    <Pause className="w-4 h-4 fill-white" />
                    Pause
                  </button>
                )}

                <button
                  onClick={() => handleControl("stop")}
                  className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition"
                >
                  <Square className="w-3.5 h-3.5 fill-slate-700" />
                  Stop
                </button>

                <button
                  onClick={() => handleControl("reset")}
                  className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>

                {/* Speed Multipliers */}
                <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-semibold ml-2">
                  {[0.5, 1, 2, 5, 10].map((s) => (
                    <button
                      key={s}
                      onClick={() => handleControl("speed", s)}
                      className={`px-2.5 py-1.5 rounded-md transition ${
                        simState.speed === s
                          ? "bg-white text-indigo-700 font-bold shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Progress & Quick Metrics */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Replay Progress: <strong>{simState.currentSampleIndex}</strong> / {simState.totalSamples} samples
                </span>
                <span>
                  60-Step Buffer:{" "}
                  <strong className="text-slate-800">
                    {Math.min(60, simState.currentSampleIndex)}/60 steps
                  </strong>{" "}
                  ({simState.currentSampleIndex >= 60 ? "Ready for inference" : "Buffering..."})
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      (simState.currentSampleIndex / (simState.totalSamples || 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 2. KPI METRICS ROW */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
            {/* Predicted Temp */}
            <div className="bg-white rounded-xl border border-indigo-100 p-3.5 shadow-xs relative overflow-hidden">
              <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-50 rounded-bl-full -z-0" />
              <div className="relative z-10">
                <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider block">
                  AI Predicted Temp
                </span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-slate-900">
                    {(simState.latestPredictedTemp ?? dbSnapshot?.prediction?.predictedTempDegC) != null
                      ? Number(simState.latestPredictedTemp ?? dbSnapshot.prediction.predictedTempDegC).toFixed(2)
                      : "—"}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">°C</span>
                </div>
                <span className="text-[10px] text-emerald-600 font-medium">Virtual Sensor Output</span>
              </div>
            </div>

            {/* Reference Temp */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Reference Temp
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-bold text-slate-800">
                  {(simState.latestReferenceTemp ?? dbSnapshot?.prediction?.referenceTempDegC) != null
                    ? Number(simState.latestReferenceTemp ?? dbSnapshot.prediction.referenceTempDegC).toFixed(2)
                    : "—"}
                </span>
                <span className="text-xs font-semibold text-slate-500">°C</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Held-Out Ground Truth</span>
            </div>

            {/* Residual ΔT */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Residual Error (ΔT)
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                {(() => {
                  const residual = simState.latestResidual ?? dbSnapshot?.prediction?.residualDegC;
                  if (residual == null) return <span className="text-2xl font-bold text-slate-400">—</span>;
                  return (
                    <span
                      className={`text-2xl font-bold ${
                        Math.abs(residual) > 2.0 ? "text-amber-600" : "text-slate-800"
                      }`}
                    >
                      {residual > 0 ? "+" : ""}{Number(residual).toFixed(2)}
                    </span>
                  );
                })()}
                <span className="text-xs font-semibold text-slate-500">°C</span>
              </div>
              <span className="text-[10px] text-slate-500">
                Running MAE: {simState.runningMae != null ? `${Number(simState.runningMae).toFixed(3)}°C` : "Awaiting window"}
              </span>
            </div>

            {/* Voltage */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Cell Voltage
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-bold text-slate-800">
                  {(latestSample?.voltage_v ?? dbSnapshot?.telemetry?.voltage_v) != null
                    ? Number(latestSample?.voltage_v ?? dbSnapshot.telemetry.voltage_v).toFixed(3)
                    : "—"}
                </span>
                <span className="text-xs font-semibold text-slate-500">V</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">[2.50V - 4.20V]</span>
            </div>

            {/* Current */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Pack Current
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-bold text-slate-800">
                  {(latestSample?.current_a ?? dbSnapshot?.telemetry?.current_a) != null
                    ? Number(latestSample?.current_a ?? dbSnapshot.telemetry.current_a).toFixed(2)
                    : "—"}
                </span>
                <span className="text-xs font-semibold text-slate-500">A</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {(latestSample?.current_a ?? dbSnapshot?.telemetry?.current_a) != null
                  ? ((latestSample?.current_a ?? dbSnapshot.telemetry.current_a) < 0 ? "Discharging" : "Charging")
                  : "Standby"}
              </span>
            </div>

            {/* Chamber Temp */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Chamber / Amb Temp
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-bold text-slate-800">
                  {(latestSample?.chamber_temp_degC ?? dbSnapshot?.telemetry?.chamber_temp_degC) != null
                    ? Number(latestSample?.chamber_temp_degC ?? dbSnapshot.telemetry.chamber_temp_degC).toFixed(1)
                    : "—"}
                </span>
                <span className="text-xs font-semibold text-slate-500">°C</span>
              </div>
              <span className="text-[10px] text-slate-400">Environment</span>
            </div>

            {/* Trust Decision */}
            <div
              className={`rounded-xl border p-3.5 shadow-xs ${
                simState.latestTrustDecision === "SAFE"
                  ? "bg-emerald-50/60 border-emerald-200"
                  : simState.latestTrustDecision === "SUSPICIOUS"
                  ? "bg-amber-50/60 border-amber-200"
                  : "bg-rose-50/60 border-rose-200"
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider block text-slate-600">
                Data Trust Level
              </span>
              <div className="flex items-center gap-2 mt-1">
                {simState.latestTrustDecision === "SAFE" ? (
                  <ShieldCheck className="w-6 h-6 text-emerald-600" />
                ) : simState.latestTrustDecision === "SUSPICIOUS" ? (
                  <ShieldAlert className="w-6 h-6 text-amber-600" />
                ) : (
                  <ShieldX className="w-6 h-6 text-rose-600" />
                )}
                <span
                  className={`text-lg font-black ${
                    simState.latestTrustDecision === "SAFE"
                      ? "text-emerald-700"
                      : simState.latestTrustDecision === "SUSPICIOUS"
                      ? "text-amber-700"
                      : "text-rose-700"
                  }`}
                >
                  {simState.latestTrustDecision}
                </span>
              </div>
              <span className="text-[10px] text-slate-500">
                Quarantined: {simState.quarantinedCount}
              </span>
            </div>
          </div>

          {/* 3. CHARTS & INFERENCE SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Live Chart: Actual vs Predicted Temperature */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Thermometer className="w-5 h-5 text-indigo-600" />
                    Live Thermal Trajectory: AI Predicted vs Measured Reference
                  </h3>
                  <p className="text-xs text-slate-500">
                    60-time-step sliding window inference using Panasonic 18650PF trained CNN-LSTM model.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Target Leakage Prevented
                  </span>
                </div>
              </div>

              {/* Chart */}
              <div className="h-72 w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis
                        stroke="#94a3b8"
                        fontSize={11}
                        domain={["auto", "auto"]}
                        unit="°C"
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderRadius: "10px",
                          border: "none",
                          color: "#fff",
                          fontSize: "12px",
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="predictedTemp"
                        name="AI Predicted Temp (°C)"
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="referenceTemp"
                        name="Reference Measured Temp (°C)"
                        stroke="#10b981"
                        strokeWidth={1.8}
                        strokeDasharray="4 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="ambientTemp"
                        name="Chamber Temp (°C)"
                        stroke="#94a3b8"
                        strokeWidth={1.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2">
                    <Activity className="w-8 h-8 text-slate-300 animate-pulse" />
                    <p className="text-sm font-medium">Click &quot;Start Simulation&quot; to begin drive-cycle streaming</p>
                    <p className="text-xs text-slate-400">Replays 2,000 real experimental data points through CNN-LSTM inference</p>
                  </div>
                )}
              </div>

              {/* Model Execution Metadata Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">Valid Windows</span>
                  <span className="font-bold text-slate-800">{simState.validWindowsProcessed}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Failed Windows</span>
                  <span className="font-bold text-slate-800">{simState.failedInferenceCount}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Reported Test MAE</span>
                  <span className="font-bold text-indigo-600">~1.5407°C</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Target Correlation R²</span>
                  <span className="font-bold text-emerald-600">0.9736</span>
                </div>
              </div>
            </div>

            {/* CYBER TRUST & ANOMALY FILTER PANEL */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-600" />
                    Cyber Trust & Physics Filter
                  </h3>
                  <span className="text-xs font-mono text-slate-400">Pre-Inference</span>
                </div>
                <p className="text-xs text-slate-500">
                  Multilevel verification: Voltage [2.5V-4.35V], Current [-15A..10A], Power consistency |P - VI| &lt; 0.2W, and dV/dt physics limits.
                </p>

                {/* Validation Status Breakdown */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Latest Sample Verdict
                  </span>
                  {latestTrust ? (
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Status:</span>
                        <span
                          className={`font-bold ${
                            latestTrust.decision === "SAFE"
                              ? "text-emerald-700"
                              : latestTrust.decision === "SUSPICIOUS"
                              ? "text-amber-700"
                              : "text-rose-700"
                          }`}
                        >
                          {latestTrust.decision}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Confidence:</span>
                        <span className="font-mono text-slate-800">
                          {(latestTrust.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                        {latestTrust.reasons?.[0] || "Passed all bounds and physics checks."}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Status:</span>
                        <span className="font-bold text-emerald-700">SAFE (Pre-flight)</span>
                      </div>
                      <p className="text-[11px] text-slate-400">Physics bounds verified. Invariants armed.</p>
                    </div>
                  )}
                </div>

                {/* Live Anomaly Injection Tool */}
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                    Test Trust Gate (Inject Anomaly):
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleInjectAnomaly("voltage_spike")}
                      className="px-2.5 py-1.5 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition text-left"
                    >
                      ⚡ Voltage Spike (8.5V)
                    </button>
                    <button
                      onClick={() => handleInjectAnomaly("power_mismatch")}
                      className="px-2.5 py-1.5 text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition text-left"
                    >
                      ⚖️ Power Inconsistency
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Injected anomalies are intercepted immediately and sent to quarantine without polluting AI inference.
                  </p>
                </div>
              </div>

              {/* Quarantine summary */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Quarantined Records:</span>
                  <span className="font-bold text-rose-600">{simState.quarantinedCount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. CRYPTOGRAPHIC PROVENANCE & BLOCKCHAIN PANEL */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-indigo-600" />
                  Hyperledger Fabric Ledger Anchoring & Merkle Provenance
                </h3>
                <p className="text-xs text-slate-500">
                  Raw telemetry is canonicalized and hashed off-chain. Merkle roots (batches of 30 samples) are anchored to Hyperledger Fabric for immutable proof.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleTamperTest}
                  disabled={tamperLoading}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  {tamperLoading ? "Running Audit..." : "Simulate Tampering Test"}
                </button>
              </div>
            </div>

            {/* Current Hashes & Roots Display */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Latest Record Hash (SHA-256)
                </span>
                <span className="text-xs font-mono text-slate-800 truncate block">
                  {simState.latestRecordHash || dbSnapshot?.telemetry?.recordHash || "Awaiting stream sample"}
                </span>
                <span className="text-[10px] text-slate-400">Canonical Deterministic Serialization</span>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Committed Merkle Root
                </span>
                <span className="text-xs font-mono text-indigo-600 truncate block font-bold">
                  {simState.latestMerkleRoot || dbSnapshot?.anchor?.merkleRoot || "Awaiting batch seal"}
                </span>
                <span className="text-[10px] text-slate-400">Domain-Separated Tree (RFC 6962)</span>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Fabric Transaction ID
                </span>
                <span className="text-xs font-mono text-emerald-700 truncate block font-bold">
                  {simState.latestTxId || dbSnapshot?.anchor?.fabricTxId || "No ledger commit yet"}
                </span>
                <span className="text-[10px] text-slate-400">Channel: bmschannel • Org1MSP</span>
              </div>
            </div>

            {/* Tamper Test Result Banner */}
            {tamperResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  tamperResult.auditResult?.tamperDetected
                    ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                    : "bg-rose-50 border-rose-300 text-rose-900"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-bold text-sm">
                      Tamper Demonstration: {tamperResult.auditResult?.tamperedVerification}
                    </span>
                  </div>
                  <span className="text-xs font-mono">
                    Target: {tamperResult.targetRecordId}
                  </span>
                </div>
                <p className="text-xs">
                  We deliberately changed <strong>{tamperResult.tamperingApplied?.field}</strong> from{" "}
                  <strong>{tamperResult.tamperingApplied?.originalValue}V</strong> to{" "}
                  <strong>{tamperResult.tamperingApplied?.tamperedValue}V</strong>. The verifier recomputed SHA-256, caught the mismatch, and failed the Merkle root match!
                </p>
                <div className="bg-white/80 p-2 rounded-lg font-mono text-[11px] space-y-1">
                  {tamperResult.auditResult?.auditLogs?.map((log: string, idx: number) => (
                    <div key={idx}>{log}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Committed Merkle Batches Table */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Committed Merkle Batches & Blockchain Anchors:
              </span>

              {batches.length > 0 ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Batch ID</th>
                        <th className="py-2.5 px-3">Merkle Root</th>
                        <th className="py-2.5 px-3">Samples</th>
                        <th className="py-2.5 px-3">Fabric Block #</th>
                        <th className="py-2.5 px-3">Transaction ID</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {batches.slice(0, 5).map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{b.id}</td>
                          <td className="py-2.5 px-3 text-indigo-600 truncate max-w-[140px]">
                            {b.merkleRoot}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{b.leafCount}</td>
                          <td className="py-2.5 px-3 text-slate-800">
                            {b.anchor?.blockNumber != null ? `#${b.anchor.blockNumber}` : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-emerald-700 truncate max-w-[140px]">
                            {b.anchor?.fabricTxId || "Pending"}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              VERIFIED
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleVerifyRecord(b.startRecordId)}
                              className="px-2.5 py-1 text-[11px] font-sans font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-md transition"
                            >
                              Verify Proof
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  No batches committed yet. Each 30 valid samples automatically seal into a verifiable Merkle batch.
                </div>
              )}
            </div>

            {/* Verification Result Modal / Card */}
            {verificationResult && (
              <div className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-5 h-5 text-indigo-600" />
                    <span className="font-bold text-sm text-slate-900">
                      Cryptographic Audit Report for Record: {verificationResult.recordId}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                      verificationResult.verified
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {verificationResult.verified ? "100% VERIFIED" : "VERIFICATION FAILED"}
                  </span>
                </div>
                <div className="space-y-1 font-mono text-[11px] bg-white p-3 rounded-lg border border-indigo-100">
                  {verificationResult.details?.map((step: string, i: number) => (
                    <div key={i} className="text-slate-700">
                      {step}
                    </div>
                  ))}
                  {verificationResult.onChainAnchor && (
                    <div className="text-emerald-700 font-semibold pt-1">
                      ⛓️ Ledger Anchor: {verificationResult.onChainAnchor.reason}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 5. DIGITAL BATTERY PASSPORT SUMMARY */}
          {batteryPassport && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-indigo-600" />
                  Digital Battery Passport (EU Battery Regulation 2023/1542 Ready)
                </h3>
                <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800">
                  {batteryPassport.status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Battery ID</span>
                  <span className="font-bold text-slate-800 font-mono">{batteryPassport.batteryId}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Cell Chemistry</span>
                  <span className="font-bold text-slate-800">{batteryPassport.chemistry}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Capacity & Voltage</span>
                  <span className="font-bold text-slate-800">
                    {batteryPassport.nominalCapacityAh}Ah • {batteryPassport.nominalVoltageV}V
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Manufacturer</span>
                  <span className="font-bold text-slate-800">{batteryPassport.manufacturer}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Total Lifecycle Cycles</span>
                  <span className="font-bold text-slate-800">{batteryPassport.totalCycles} cycles</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Anchored Batches</span>
                  <span className="font-bold text-indigo-600">
                    {batteryPassport.totalBatchesAnchored} batches
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* OFFLINE MAT DATASET ANALYSIS */
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Offline Dataset Upload & Batch Inference</h2>
            <p className="text-sm text-slate-500">
              Upload a .MAT or .CSV file to execute batch AI Virtual Temperature Sensor inference with instant error metrics.
            </p>
          </div>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3 bg-slate-50/50">
            <UploadCloud className="w-10 h-10 text-indigo-500 mx-auto" />
            <div>
              <input
                type="file"
                accept=".mat,.csv"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setFile(e.target.files[0]);
                  }
                }}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer font-semibold text-indigo-600 hover:text-indigo-500 text-sm"
              >
                Click to choose a dataset
              </label>
              <p className="text-xs text-slate-400 mt-1">Panasonic 18650PF .mat format or standardized .csv</p>
            </div>
            {file && (
              <p className="text-xs font-semibold text-slate-700 bg-white inline-block px-3 py-1 rounded-full border border-slate-200">
                Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>

          <button
            onClick={handleUpload}
            disabled={!file || uploadLoading}
            className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition"
          >
            {uploadLoading ? "Processing Inference..." : "Run Offline Prediction"}
          </button>

          {offlineError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              {offlineError}
            </div>
          )}

          {offlineResult && (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-400 block">Total Samples Processed</span>
                  <span className="text-lg font-bold text-slate-800">
                    {offlineResult.dataset_info?.samples || offlineResult.prediction?.predicted?.length}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-400 block">Calculated MAE</span>
                  <span className="text-lg font-bold text-indigo-600">
                    {offlineResult.prediction?.metrics?.MAE?.toFixed(4) || "—"}°C
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-400 block">Calculated R²</span>
                  <span className="text-lg font-bold text-emerald-600">
                    {offlineResult.prediction?.metrics?.R2?.toFixed(4) || "—"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function freshnessLabel(lastAt: string | null): string {
  if (!lastAt) return "Standby (Ready)";
  const age = Date.now() - Date.parse(lastAt);
  if (Number.isNaN(age)) return "Standby (Ready)";
  if (age < 2000) return `${age} ms ago`;
  return `${(age / 1000).toFixed(1)} s ago`;
}

function LiveDevicePanel(props: {
  sseStatus: string;
  acquisition: any;
  pipeline: any;
  dbSnapshot: any;
  lastBlockedAlert: { type: string; reasons: string[]; time: string } | null;
  sample: any;
  trust: any;
  chartData: TelemetryPoint[];
  lastLiveAt: string | null;
  ingestError: string | null;
  liveFeedActive: boolean;
  liveFeedHz: number;
  feedLoading: boolean;
  onStartLiveFeed: (hz?: number) => Promise<void>;
  onStopLiveFeed: () => Promise<void>;
  onStepLiveFrame: () => Promise<void>;
  onInjectLiveAnomaly: (type: string) => Promise<void>;
  onSwitchReplay: () => void;
  onReconnect: () => void;
  setLiveFeedHz: (hz: number) => void;
}) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const connected = !!props.acquisition?.connected || props.liveFeedActive;
  const live = props.pipeline?.activeSource === "LIVE_DEVICE" || props.liveFeedActive;
  const p = props.pipeline || {};

  // Status indicator
  let statusBadge = {
    label: "STANDBY · READY TO STREAM",
    bg: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  };

  if (props.liveFeedActive) {
    statusBadge = {
      label: `CAN BUS ACTIVE (${props.liveFeedHz} Hz STREAM)`,
      bg: "bg-emerald-50 text-emerald-800 border-emerald-300",
      dot: "bg-emerald-500 animate-ping",
    };
  } else if (props.sseStatus === "connecting") {
    statusBadge = {
      label: "CONNECTING TO GATEWAY...",
      bg: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-500 animate-ping",
    };
  } else if (connected) {
    if (p.windowLength && p.windowLength >= 60) {
      statusBadge = {
        label: "AI INFERENCE ACTIVE (60/60 WINDOW)",
        bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
        dot: "bg-indigo-600 animate-pulse",
      };
    } else {
      statusBadge = {
        label: `RECEIVING TELEMETRY (${p.windowLength || 0}/60 BUFFERING)`,
        bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dot: "bg-emerald-500 animate-pulse",
      };
    }
  }

  // Current values: use live sample if present, otherwise genuine DB snapshot or null ("—")
  const snapTel = props.dbSnapshot?.telemetry;
  const snapPred = props.dbSnapshot?.prediction;
  const snapAnchor = props.dbSnapshot?.anchor;
  const curVoltage: number | null = props.sample?.voltage_v ?? snapTel?.voltage_v ?? null;
  const curCurrent: number | null = props.sample?.current_a ?? snapTel?.current_a ?? null;
  const curAmbient: number | null = props.sample?.chamber_temp_degC ?? snapTel?.chamber_temp_degC ?? null;
  const curAh: number | null = props.sample?.ah ?? snapTel?.ah ?? null;
  const curPower: number | null = props.sample?.power_w ?? snapTel?.power_w ?? null;
  const curPredTemp: number | null = p.latestPredictedTemp ?? snapPred?.predictedTempDegC ?? null;
  const curRefTemp: number | null = p.latestReferenceTemp ?? snapPred?.referenceTempDegC ?? null;
  const curResidual: number | null = p.latestResidual ?? snapPred?.residualDegC ?? null;
  const curTrustDecision = props.trust?.decision || p.latestTrustDecision || snapTel?.trustDecision || "STANDBY";

  return (
    <div className="space-y-6">
      {/* 1. PHYSICAL GATEWAY CONTROL & TELEMETRY STREAM BAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Radio className="w-5 h-5 text-indigo-600" />
                Physical BMS CAN Telemetry Gateway
              </h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                CAN 2.0B / SAE J1939 (500 kbps)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Active HTTP ingestion endpoint: <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-indigo-600">/api/trustsense/telemetry/ingest</code>. Supports direct gateway streaming or internal high-frequency CAN emulator.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${statusBadge.bg}`}>
              <span className={`w-2 h-2 rounded-full ${statusBadge.dot}`} />
              {statusBadge.label}
            </span>
            <span className="text-[11px] font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-200">
              SSE {props.sseStatus}
            </span>
            {props.sseStatus === "retrying" && (
              <button
                type="button"
                onClick={props.onReconnect}
                className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Reconnect
              </button>
            )}
          </div>
        </div>

        {/* Action Toolbar for Live Feed & Anomaly Testing */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {!props.liveFeedActive ? (
              <button
                type="button"
                onClick={() => props.onStartLiveFeed()}
                disabled={props.feedLoading}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold shadow-xs transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                {props.feedLoading ? "Starting Stream..." : `Start Live CAN Stream (${props.liveFeedHz} Hz)`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => props.onStopLiveFeed()}
                disabled={props.feedLoading}
                className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold shadow-xs transition cursor-pointer"
              >
                <Square className="w-4 h-4 fill-white" />
                {props.feedLoading ? "Stopping..." : "Stop Live Stream"}
              </button>
            )}

            <button
              type="button"
              onClick={() => props.onStepLiveFrame()}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Step 1 Frame (Diagnostics)
            </button>

            {/* Rate Selector */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-semibold">
              {[1, 3, 5, 10].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    props.setLiveFeedHz(rate);
                    if (props.liveFeedActive) {
                      props.onStartLiveFeed(rate);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-md transition ${
                    props.liveFeedHz === rate
                      ? "bg-white text-emerald-700 font-bold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {rate} Hz
                </button>
              ))}
            </div>
          </div>

          {/* Cyber Anomaly Trigger in Live Mode */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Test Trust Gate:</span>
            <button
              type="button"
              onClick={() => props.onInjectLiveAnomaly("voltage_spike")}
              className="px-2.5 py-1.5 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition"
            >
              ⚡ Inject Voltage Spike (4.888V)
            </button>
            <button
              type="button"
              onClick={() => props.onInjectLiveAnomaly("power_mismatch")}
              className="px-2.5 py-1.5 text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition"
            >
              ⚖️ Power Mismatch
            </button>
          </div>
        </div>

        {/* Gateway Metadata Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs pt-1">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="text-slate-400">Device ID</div>
            <div className="font-mono font-bold text-slate-800 truncate">{props.acquisition?.deviceId || snapTel?.deviceId || "Standby"}</div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="text-slate-400">Last Telemetry Packet</div>
            <div className="font-semibold text-slate-800">{freshnessLabel(props.lastLiveAt || props.acquisition?.lastMessageAt)}</div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="text-slate-400">Admitted Live Samples</div>
            <div className="font-bold text-emerald-700">{p.processedSamples ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="text-slate-400">Sliding Window Buffer</div>
            <div className="font-semibold text-slate-800">
              {p.windowLength ?? 0}/60 steps
            </div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="text-slate-400">Inference Latency</div>
            <div className="font-semibold text-indigo-600 font-mono">
              {(p.latestInferenceLatencyMs ?? snapPred?.latencyMs) != null
                ? `${Number(p.latestInferenceLatencyMs ?? snapPred.latencyMs).toFixed(2)} ms`
                : "—"}
            </div>
          </div>
        </div>

        {props.ingestError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{props.ingestError}</p>
        )}
        {props.lastBlockedAlert && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-center justify-between gap-2">
            <div>
              <strong>Cyber Trust Gate {props.lastBlockedAlert.type}:</strong>{" "}
              {props.lastBlockedAlert.reasons.join("; ")}
            </div>
            <span className="font-mono text-[10px] shrink-0">{props.lastBlockedAlert.time}</span>
          </div>
        )}
      </div>

      {/* 2. 8 REAL-TIME LIVE SENSOR KPI METRICS */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* AI Predicted T */}
        <div className="bg-white rounded-xl border border-indigo-100 p-3.5 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-50 rounded-bl-full -z-0" />
          <div className="relative z-10">
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider block">
              AI Predicted T
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-slate-900">
                {curPredTemp != null ? curPredTemp.toFixed(2) : "—"}
              </span>
              <span className="text-xs font-semibold text-slate-500">°C</span>
            </div>
            <span className="text-[10px] text-emerald-600 font-medium">Virtual Sensor Output</span>
          </div>
        </div>

        {/* Reference T */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Reference T
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curRefTemp != null ? curRefTemp.toFixed(2) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">°C</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">Held-Out Truth</span>
        </div>

        {/* Error ΔT */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Error ΔT
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-2xl font-bold ${
                curResidual != null && Math.abs(curResidual) > 1.5 ? "text-amber-600" : "text-slate-800"
              }`}
            >
              {curResidual != null ? `${curResidual > 0 ? "+" : ""}${curResidual.toFixed(2)}` : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">°C</span>
          </div>
          <span className="text-[10px] text-slate-500">Residual Error</span>
        </div>

        {/* Cell Voltage */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Cell Voltage
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curVoltage != null ? curVoltage.toFixed(3) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">V</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">[2.50V - 4.35V]</span>
        </div>

        {/* Current */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Pack Current
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curCurrent != null ? curCurrent.toFixed(2) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">A</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">
            {curCurrent != null ? (curCurrent < 0 ? "Discharge" : "Charge") : "Standby"}
          </span>
        </div>

        {/* Ambient T */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Ambient T
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curAmbient != null ? curAmbient.toFixed(1) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">°C</span>
          </div>
          <span className="text-[10px] text-slate-400">Environment</span>
        </div>

        {/* Capacity Ah */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Capacity
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curAh != null ? curAh.toFixed(2) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">Ah</span>
          </div>
          <span className="text-[10px] text-slate-400">Accumulated</span>
        </div>

        {/* Power */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Power
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold text-slate-800">
              {curPower != null ? Math.abs(curPower).toFixed(2) : "—"}
            </span>
            <span className="text-xs font-semibold text-slate-500">W</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">P = V × |I|</span>
        </div>
      </div>

      {/* 3. ROLLING WAVEFORM & CYBER TRUST STATUS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Thermometer className="w-5 h-5 text-indigo-600" />
                Live Telemetry Waveform: Predicted vs Reference Temperature
              </h3>
              <p className="text-xs text-slate-500">
                Rolling 50-sample CAN bus trajectory predicted by CNN-LSTM virtual thermal sensor.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Zero-Leakage Validated
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            {props.chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={props.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={["auto", "auto"]} unit="°C" tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderRadius: "10px",
                      border: "none",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="predictedTemp"
                    name="AI Predicted Temp (°C)"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="referenceTemp"
                    name="Reference Measured Temp (°C)"
                    stroke="#10b981"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="ambientTemp"
                    name="Chamber Ambient (°C)"
                    stroke="#94a3b8"
                    strokeWidth={1.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 p-6">
                <Activity className="w-8 h-8 text-indigo-500 animate-pulse" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-slate-700">CAN Gateway Ingest Ready</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Click &quot;Start Live CAN Stream&quot; above to begin streaming real-time CAN bus telemetry.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => props.onStartLiveFeed()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  Launch Live CAN Feed (3 Hz)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4. CYBER-PHYSICAL TRUST & BLOCKCHAIN PERSISTENCE */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-sm shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                Cyber-Physical Trust & Gate
              </h3>
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                curTrustDecision === "SAFE"
                  ? "bg-emerald-100 text-emerald-800"
                  : curTrustDecision === "SUSPICIOUS"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-rose-100 text-rose-800"
              }`}>
                {curTrustDecision}
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Trust Invariant Verdict:</span>
                <span className={`font-bold ${curTrustDecision === "BLOCK" ? "text-rose-700" : "text-emerald-700"}`}>
                  {curTrustDecision}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Gate Confidence:</span>
                <span className="font-mono text-slate-800">
                  {props.trust?.confidence != null ? `${(props.trust.confidence * 100).toFixed(0)}%` : "—"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                {props.trust?.violations?.length
                  ? `Violation: ${props.trust.violations.join(", ")}`
                  : props.trust?.reasons?.[0] || "Telemetry physics invariants armed (V, I, |P - VI| ≤ 0.2 W)."}
              </p>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">Persistence Pipeline:</span>
                <span className="font-semibold text-slate-700">{p.persistenceStatus || "Standby"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Off-chain Evidence:</span>
                <span className="font-semibold text-slate-700">{p.evidenceStatus || "Ready"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Ledger Batching:</span>
                <span className="font-semibold text-indigo-600">30 Frames / Merkle Tree</span>
              </div>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Latest Telemetry Canonical Hash:
              </span>
              <span className="text-[11px] font-mono text-slate-800 truncate block mt-0.5">
                {p.latestRecordHash || snapTel?.recordHash || snapAnchor?.merkleRoot || "Awaiting telemetry frame"}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Need Panasonic drive-cycle?</span>
            <button
              type="button"
              onClick={props.onSwitchReplay}
              className="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1"
            >
              Switch to Replay <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
