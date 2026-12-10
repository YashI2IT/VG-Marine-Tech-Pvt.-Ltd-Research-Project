import { api } from "@/lib/api";
import type { CoolingHealth, Hotspot, SensorHealth, ThermalExposure, Forecast } from "@/types/domain";

export async function listHotspots(): Promise<Hotspot[]> {
  const res = await api.get("/thermal/hotspots");
  return res.data || [];
}

export async function listCooling(): Promise<CoolingHealth[]> {
  const res = await api.get("/thermal/cooling");
  return res.data || [];
}

export async function listSensors(): Promise<SensorHealth[]> {
  const res = await api.get("/thermal/sensors");
  return res.data?.sensors || [];
}

export async function getSensorsReport(): Promise<{
  sensors: SensorHealth[];
  residualHistory: { label: string; value: number }[];
  summary: any;
}> {
  const res = await api.get("/thermal/sensors");
  return {
    sensors: res.data?.sensors || [],
    residualHistory: res.data?.residualHistory || [],
    summary: res.data?.summary || {},
  };
}

export async function listAging(): Promise<ThermalExposure[]> {
  const res = await api.get("/dashboard/thermal-aging");
  if (Array.isArray(res.data?.topRiskBatteries)) {
    return res.data.topRiskBatteries.map((b: any) => ({
      batteryId: b.batteryId,
      vehicleId: b.vehicleId || "Unassigned",
      exposureHours: Number(b.exposureHours ?? 0),
      highTempDurationHours: Number(b.highTempDurationHours ?? 0),
      eventCount: Number(b.eventCount ?? 0),
      riskIndicator: (b.riskIndicator?.toLowerCase() === "high"
        ? "high"
        : b.riskIndicator?.toLowerCase() === "medium"
        ? "medium"
        : "low") as "low" | "medium" | "high",
      trend: Array.isArray(b.trend) ? b.trend : [],
    }));
  }
  return [];
}

export async function listForecasts(): Promise<Forecast[]> {
  const res = await api.get("/dashboard/forecast");
  const d = res.data;
  const currentTemp = d?.measuredTemperature ?? d?.predictedTemperature;
  const predictedTemp = d?.predictedTemperature ?? currentTemp;

  if (currentTemp != null && predictedTemp != null) {
    const rawTrend = Array.isArray(d?.trend)
      ? d.trend
          .map((t: any) => (typeof t === "number" ? t : Number(t?.predicted)))
          .filter((n: number) => !Number.isNaN(n))
      : [];

    return [
      {
        vehicleId: d.vehicleId || "Fleet Pack",
        currentTemperature: Number(currentTemp),
        predictedTemperature: Number(predictedTemp),
        horizonMinutes: Number(d.horizonMinutes ?? 10),
        confidenceInterval: (Array.isArray(d.confidenceInterval) && d.confidenceInterval.length === 2
          ? d.confidenceInterval
          : [Number((predictedTemp - 1.54).toFixed(1)), Number((predictedTemp + 1.54).toFixed(1))]) as [number, number],
        timeToLimitMin: d.timeToLimitMin ?? null,
        limitC: Number(d.limitC ?? 60),
        trend: rawTrend.length > 0 ? rawTrend : [Number(currentTemp), Number(predictedTemp)],
      },
    ];
  }
  return [];
}
