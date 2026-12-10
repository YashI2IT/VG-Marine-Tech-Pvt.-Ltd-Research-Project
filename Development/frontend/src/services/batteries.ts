import { api, cachedApiGet } from "@/lib/api";
import type { Battery, Cell, Module, Vehicle } from "@/types/domain";

function generateModulesForBattery(batteryId: string, vehicle: Vehicle): Module[] {
  const isHighRisk = vehicle.thermalRisk === "critical" || vehicle.thermalRisk === "warning";
  return [1, 2, 3, 4].map((n) => {
    const moduleId = `${batteryId}-M${n}`;
    const hasHotspot = isHighRisk && n === 4;
    const cells: Cell[] = Array.from({ length: 16 }, (_, i) => {
      const isHot = hasHotspot && i === 11;
      const baseTemp = vehicle.metrics.tmin + ((i % 4) / 3) * (vehicle.metrics.tavg - vehicle.metrics.tmin);
      const physicalTemp = isHot ? vehicle.metrics.tmax : Number((baseTemp + (i % 3) * 0.4).toFixed(1));
      const virtualTemp = isHot ? Number((vehicle.metrics.tmax - 0.8).toFixed(1)) : Number((physicalTemp + 0.3).toFixed(1));
      return {
        id: `${moduleId}-C${String(i + 1).padStart(2, "0")}`,
        moduleId,
        index: i,
        physicalTemp,
        virtualTemp,
        isHotspot: isHot,
        status: isHot ? (vehicle.status === "critical" ? "critical" : "warning") : "healthy",
      };
    });

    return {
      id: moduleId,
      batteryId,
      name: `Module ${n}`,
      rows: 4,
      cols: 4,
      cells,
      metrics: vehicle.metrics,
    };
  });
}

async function buildBatteryFromVehicle(vehicle: Vehicle): Promise<Battery> {
  let chemistry = "Registered Lithium-Ion Pack";
  let capacityKwh = 0;
  try {
    const pRes = await api.get(`/trustsense/passport/${encodeURIComponent(vehicle.batteryId)}`);
    if (pRes.data?.chemistry) {
      chemistry = pRes.data.chemistry;
    }
    if (pRes.data?.nominalCapacityAh && pRes.data?.nominalVoltageV) {
      capacityKwh = Number(((pRes.data.nominalCapacityAh * pRes.data.nominalVoltageV) / 1000).toFixed(3));
    }
  } catch {
    // Passport optional for unlinked packs
  }

  return {
    id: vehicle.batteryId,
    vehicleId: vehicle.id,
    chemistry,
    capacityKwh,
    modules: generateModulesForBattery(vehicle.batteryId, vehicle),
    metrics: vehicle.metrics,
    coolingLoop: vehicle.fleet || "Primary Loop",
  };
}

export async function getBatteryByVehicle(vehicleId: string): Promise<Battery | undefined> {
  try {
    const res = await cachedApiGet<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, 3000);
    const vehicle = res.data;
    if (!vehicle) return undefined;
    return buildBatteryFromVehicle(vehicle);
  } catch (err) {
    console.error("Error fetching battery by vehicle:", err);
    return undefined;
  }
}

export async function getBattery(batteryId: string, vehicleId?: string): Promise<Battery | undefined> {
  if (vehicleId) {
    return getBatteryByVehicle(vehicleId);
  }
  try {
    const res = await api.get("/vehicles");
    const vehicles: Vehicle[] = res.data;
    const vehicle = vehicles.find((v) => v.batteryId === batteryId);
    if (vehicle) {
      return buildBatteryFromVehicle(vehicle);
    }
  } catch (err) {
    console.error("Error fetching battery:", err);
  }
  return undefined;
}

export function findModule(battery: Battery, moduleId: string): Module | undefined {
  return battery.modules.find((m) => m.id === moduleId);
}

export function findCell(module: Module, cellId: string): Cell | undefined {
  return module.cells.find((c) => c.id === cellId);
}
