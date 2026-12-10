"use client";

import { PageHeader } from "@/components/ui/PageHeader";
import { QueryGate } from "@/components/ui/QueryGate";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { cachedApiGet, extractApiErrorMessage } from "@/lib/api";
import type { Vehicle } from "@/types/domain";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function VehicleBatteryIndexPage() {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    cachedApiGet<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, 3000)
      .then(({ data: vehicle }) => {
        if (!active) return;
        if (vehicle?.batteryId) {
          router.replace(`/vehicles/${vehicleId}/battery/${vehicle.batteryId}`);
        } else {
          setNotFound(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, "Unable to locate vehicle battery pack."));
      });
    return () => {
      active = false;
    };
  }, [router, vehicleId]);

  return (
    <div>
      <PageHeader
        title="Battery"
        crumbs={[
          { href: "/vehicles", label: "Vehicles" },
          { href: `/vehicles/${vehicleId}`, label: vehicleId },
          { label: "Battery" },
        ]}
      />
      <QueryGate loading={!error && !notFound} error={error} empty={<EmptyState title="Battery not found" />} isEmpty={notFound}>
        <LoadingState label="Opening pack" />
      </QueryGate>
    </div>
  );
}
