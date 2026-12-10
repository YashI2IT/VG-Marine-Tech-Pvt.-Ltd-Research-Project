import { api } from "@/lib/api";

export interface AdminStats {
  userPool: {
    totalUsers: number;
    activeToday: number;
    newThisWeek: number;
    roles: {
      admin: number;
      operator: number;
      user: number;
      viewer: number;
    };
  };
  traffic: {
    totalRequestsToday: number;
    activeSessions: number;
    avgLatencyMs: number;
    telemetryThroughputMBs: number;
    virtualSensorRunsToday: number;
    errorRate: string;
  };
  maintenance: {
    activeWorkOrders: number;
    urgentTickets: number;
    scheduledCalibrations: number;
    systemHealth: string;
  };
  billing: {
    plan: string;
    monthlyRecurringRevenue: number;
    apiCreditsUsed: number;
    apiCreditsTotal: number;
    blockchainTxCount: number;
    nextInvoiceDate: string;
  };
  platformServices?: {
    service: string;
    status: string;
    uptime: string;
    latency: string;
    badge: string;
    subtext: string;
  }[];
  recentOperations?: {
    id: string;
    type: "user" | "tx" | "wo";
    badge: string;
    title: string;
    detail: string;
    timestamp: string;
  }[];
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: "admin" | "operator" | "user" | "viewer";
  status: "active" | "suspended";
  createdAt: string;
  lastLogin?: string;
  tenantId?: number | null;
  tenantName?: string | null;
  companyName?: string | null;
  onboardingCompleted?: boolean;
}

export interface TrafficAnalytics {
  summary: {
    totalRequests24h: number;
    peakRps: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    bandwidthTodayGB: number;
    activeUserSessions: number;
    errorRate?: string;
  };
  hourlyTraffic: {
    hour: string;
    requests: number;
    virtualSensorRuns: number;
    latency: number;
  }[];
  endpointBreakdown: {
    endpoint: string;
    hits: number;
    avgMs: number;
    errorRate: string;
  }[];
  clientTenants: {
    tenant: string;
    requests: number;
    share: string;
  }[];
}

export interface MaintenanceData {
  platformServices: {
    service: string;
    status: string;
    uptime: string;
    latency: string;
    cpu: string;
    memory: string;
  }[];
  fleetWorkOrders: {
    id: string;
    vehicleId: string;
    packId: string;
    issue: string;
    priority: "critical" | "urgent" | "routine";
    assignedTo: string;
    status: string;
    dueDate: string;
  }[];
  sensorCalibrations: {
    sensorId: string;
    location: string;
    lastCalibrated: string;
    status: string;
    driftError: string;
  }[];
  sla: {
    uptimeScore: string;
    uptimeHours: number;
    databaseStatus: string;
  };
}

export interface BillingData {
  subscription: {
    planName: string;
    tier: string;
    amountMonthly: number;
    billingCycle: string;
    paymentMethod: string;
    status: string;
  };
  quotas: {
    name: string;
    used: number;
    total: number;
    unit: string;
    percentage: number;
  }[];
  invoices: {
    id: string;
    date: string;
    amount: string;
    status: string;
    pdfUrl: string;
  }[];
  blockchainTransactions: {
    txId: string;
    blockHeight: number;
    type: string;
    timestamp: string;
    gasFee: string;
    status: string;
  }[];
}

export async function getAdminStats(): Promise<AdminStats> {
  const { data } = await api.get<AdminStats>("/admin/stats");
  return data;
}

export async function getAdminUsers(): Promise<{ users: AdminUser[]; total: number }> {
  const { data } = await api.get<{ users: AdminUser[]; total: number }>("/admin/users");
  return data;
}

export async function createAdminUser(payload: {
  name: string;
  email: string;
  password: string;
  role?: string;
  status?: string;
}): Promise<{ message: string; user: AdminUser }> {
  const { data } = await api.post<{ message: string; user: AdminUser }>("/admin/users", payload);
  return data;
}

export async function updateAdminUser(
  id: number,
  payload: { role?: string; status?: string; name?: string }
): Promise<{ message: string; user: AdminUser }> {
  const { data } = await api.patch<{ message: string; user: AdminUser }>(`/admin/users/${id}`, payload);
  return data;
}

export async function deleteAdminUser(id: number): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/users/${id}`);
  return data;
}

export async function getAdminTraffic(): Promise<TrafficAnalytics> {
  const { data } = await api.get<TrafficAnalytics>("/admin/traffic");
  return data;
}

export async function getAdminMaintenance(): Promise<MaintenanceData> {
  const { data } = await api.get<MaintenanceData>("/admin/maintenance");
  return data;
}

export async function getAdminBilling(): Promise<BillingData> {
  const { data } = await api.get<BillingData>("/admin/billing");
  return data;
}

export interface PlanOption {
  id: string;
  name: string;
  tier: string;
  amountMonthly: number;
  currency: string;
  billingCycle: string;
  quotas: {
    telemetryCalls: number;
    virtualSensorInferences: number;
    merkleAnchors: number;
    monitoredVehicles: number;
  };
  features: string[];
}

export async function getBillingPlans(): Promise<{ plans: PlanOption[]; config: any }> {
  const { data } = await api.get<{ plans: PlanOption[]; config: any }>("/admin/billing/plans");
  return data;
}

export async function createBillingOrder(planId: string): Promise<any> {
  const { data } = await api.post("/admin/billing/order", { planId });
  return data;
}

export async function verifyBillingPayment(
  orderId: string,
  paymentId: string,
  signature: string
): Promise<any> {
  const { data } = await api.post("/admin/billing/verify", { orderId, paymentId, signature });
  return data;
}

export async function devSimulatePayment(orderId: string): Promise<any> {
  const { data } = await api.post("/admin/billing/dev-simulate-payment", { orderId });
  return data;
}

export async function runMaintenanceDiagnostics(): Promise<{
  success: boolean;
  message: string;
  results: {
    service: string;
    status: "healthy" | "degraded" | "down";
    latencyMs: number;
    details: string;
  }[];
  timestamp: string;
}> {
  const { data } = await api.post("/admin/maintenance/diagnostics");
  return data;
}

export async function downloadAdminInvoice(invoiceId: string): Promise<void> {
  const res = await api.get(`/admin/billing/invoices/${encodeURIComponent(invoiceId)}/download`, {
    responseType: "blob",
  });
  const blob = new Blob([res.data], { type: "text/csv" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${invoiceId}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}


