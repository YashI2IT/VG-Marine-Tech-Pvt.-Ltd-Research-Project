"use client";

import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/Form";
import { InlineBanner } from "@/components/ui/Feedback";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryGate } from "@/components/ui/QueryGate";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/States";
import { useActionLock } from "@/hooks/useActionLock";
import { useAsyncData } from "@/hooks/useAsyncData";
import { extractApiErrorMessage } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { listReports, generateReport } from "@/services/reports";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ReportStatus } from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { FilePlus2, RefreshCw } from "lucide-react";

function tone(status: ReportStatus) {
  if (status === "ready") return "healthy" as const;
  if (status === "generating") return "watch" as const;
  return "critical" as const;
}

export default function ReportsPage() {
  const { data, loading, error, reload } = useAsyncData(() => listReports(), []);
  const [q, setQ] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const { busyKey, run } = useActionLock();
  const generating = busyKey === "generate-report";
  const router = useRouter();

  async function handleGenerate() {
    await run("generate-report", async () => {
      try {
        setFeedback(null);
        const created = await generateReport({
          type: "Fleet thermal daily",
          scope: "Global Fleet Ops",
          timeWindowHours: 24,
        });
        await reload();
        setFeedback({ tone: "success", message: `Audit report ${created.id} generated and saved to PostgreSQL.` });
      } catch (err) {
        setFeedback({ tone: "error", message: extractApiErrorMessage(err, "Failed to generate audit report.") });
      }
    });
  }

  const rows = useMemo(
    () => (data ?? []).filter((r) => `${r.id} ${r.type} ${r.scope}`.toLowerCase().includes(q.toLowerCase())),
    [data, q]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports"
        description="Thermal intelligence & provenance report center backed by real telemetry records."
        crumbs={[{ href: "/dashboard", label: "Home" }, { label: "Reports" }]}
        actions={
          <Button
            type="button"
            variant="primary"
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center gap-1.5"
          >
            {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
            {generating ? "Generating..." : "Generate New Audit"}
          </Button>
        }
      />
      {feedback ? (
        <InlineBanner tone={feedback.tone} message={feedback.message} onDismiss={() => setFeedback(null)} />
      ) : null}
      <QueryGate loading={loading} error={error} onRetry={reload} isEmpty={!loading && !data?.length} empty={<EmptyState title="No reports" />}>
        <Card>
          <div className="mb-4">
            <SearchInput aria-label="Search reports" placeholder="Search reports" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <DataTable
            rows={rows}
            empty="No reports match the search"
            onRowClick={(r) => router.push(`/reports/${r.id}`)}
            columns={[
              { key: "id", header: "ID", render: (r) => <Link href={`/reports/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-600 hover:underline">{r.id}</Link>, sortValue: (r) => r.id },
              { key: "t", header: "Type", render: (r) => r.type },
              { key: "s", header: "Scope", render: (r) => r.scope },
              { key: "d", header: "Generated", render: (r) => formatTime(r.generatedAt), sortValue: (r) => r.generatedAt },
              { key: "st", header: "Status", render: (r) => <StatusBadge label={r.status} tone={tone(r.status)} /> },
            ]}
          />
        </Card>
      </QueryGate>
    </div>
  );
}
