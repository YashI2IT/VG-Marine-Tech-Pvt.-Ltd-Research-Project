import { api } from "@/lib/api";
import type { MaintenanceItem } from "@/types/domain";

export async function listMaintenance(): Promise<MaintenanceItem[]> {
  const res = await api.get("/thermal/maintenance");
  return res.data;
}

export async function getMaintenanceByVehicle(vehicleId: string): Promise<MaintenanceItem[]> {
  const res = await api.get(`/thermal/maintenance/${encodeURIComponent(vehicleId)}`);
  return res.data;
}

export async function getMaintenanceItem(vehicleId: string): Promise<MaintenanceItem | undefined> {
  const items = await getMaintenanceByVehicle(vehicleId);
  return items[0];
}
