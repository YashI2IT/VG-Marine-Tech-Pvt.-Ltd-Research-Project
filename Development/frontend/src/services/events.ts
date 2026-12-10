import { api } from "@/lib/api";
import type { ThermalEvent } from "@/types/domain";

export async function listEvents(): Promise<ThermalEvent[]> {
  const res = await api.get("/thermal/events");
  return res.data;
}

export async function getEvent(id: string): Promise<ThermalEvent | undefined> {
  try {
    const res = await api.get(`/thermal/events/${encodeURIComponent(id)}`);
    return res.data;
  } catch (err: any) {
    if (err.response?.status === 404) return undefined;
    throw err;
  }
}
