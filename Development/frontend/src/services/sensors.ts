import { api } from "@/lib/api";
import type { SensorConfiguration, SensorHealth } from "@/types/domain";

export async function getSensorHealth(): Promise<SensorHealth[]> {
  const res = await api.get("/thermal/sensors");
  return res.data?.sensors || [];
}

export async function getSensorPlacement(): Promise<SensorConfiguration & { scientificStatus?: any }> {
  const res = await api.get("/thermal/reduction");
  return res.data;
}
