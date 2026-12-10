"use client";

import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { QueryGate } from "@/components/ui/QueryGate";
import { useAsyncData } from "@/hooks/useAsyncData";
import { listHotspots, listCooling, listSensors, listForecasts } from "@/services/thermal";
import Link from "next/link";
import { useMemo } from "react";

export default function ThermalHubPage() {
  const { data, loading, error, reload } = useAsyncData(async () => {
    const [hotspots, cooling, sensors, forecasts] = await Promise.all([
      listHotspots(),
      listCooling(),
      listSensors(),
      listForecasts(),
    ]);
    return { hotspots, cooling, sensors, forecasts };
  }, []);

  const items = useMemo(() => {
    const highestHotspot = data?.hotspots?.[0]?.severity ?? "critical";
    const coolingStatus = data?.cooling?.[0]?.status ?? "healthy";
    const sensorStatus = data?.sensors?.some((s) => s.status === "faulty") ? "warning" : "healthy";
    const forecastStatus = data?.forecasts?.[0] ? "warning" : "healthy";

    return [
      { href: "/thermal-intelligence/hotspots", title: "Hotspots", body: "Localized cell heating and spatial ΔT.", badge: highestHotspot },
      { href: "/thermal-intelligence/cooling", title: "Cooling health", body: "Expected vs observed thermal rejection.", badge: coolingStatus },
      { href: "/thermal-intelligence/sensors", title: "Sensor health", body: "Physical vs virtual residuals.", badge: sensorStatus },
      { href: "/thermal-intelligence/aging", title: "Thermal aging", body: "Exposure hours across active drive cycles.", badge: "watch" as const },
      { href: "/thermal-intelligence/forecast", title: "Temperature forecast", body: "Horizon, uncertainty, time-to-limit.", badge: forecastStatus },
    ];
  }, [data]);

  const riskCount = data?.hotspots?.filter((h) => h.severity === "critical" || h.severity === "warning").length ?? 0;

  return (
    <div>
      <PageHeader
        title="Thermal intelligence"
        description="Comprehensive thermal analytics hub for pack hotspot distribution, active cooling diagnostics, virtual sensor residuals, and predictive thermal models."
        crumbs={[{ href: "/dashboard", label: "Home" }, { label: "Thermal intelligence" }]}
      />
      <QueryGate loading={loading} error={error} onRetry={reload}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="h-full transition hover:border-blue-200">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold">{item.title}</h2>
                  <StatusBadge label={item.badge} tone={item.badge as any} />
                </div>
                <p className="text-sm text-slate-500">{item.body}</p>
              </Card>
            </Link>
          ))}
          <Card>
            <h2 className="font-semibold">Thermal risk</h2>
            <p className="mt-2 text-sm text-slate-500">
              {riskCount} monitored vehicles currently flagged at elevated thermal risk in PostgreSQL.
            </p>
          </Card>
        </div>
      </QueryGate>
    </div>
  );
}
