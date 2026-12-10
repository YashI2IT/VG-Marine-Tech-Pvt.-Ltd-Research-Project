import { api } from "@/lib/api";

export interface UserSettingsResponse {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
    status: string;
    createdAt: string;
  };
  tenant: {
    id: number;
    name: string;
  };
  company: {
    id: number;
    companyName: string;
    industry: string;
    website?: string;
    contactEmail: string;
    organizationType: string;
    gstin?: string;
    isGstRegistered: boolean;
    country: string;
    state?: string;
    city: string;
    postalCode: string;
    address: string;
    fleetSize: string;
    primaryApplication: string;
    description?: string;
    isCompleted: boolean;
    createdAt: string;
    updatedAt: string;
  } | null;
  preferences: {
    displayName: string;
    criticalAlerts: string;
    watchBandNotifications: string;
    temperatureUnit: string;
    theme: string;
  };
}

export interface UserProfileResponse {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
    status: string;
    onboardingCompleted: boolean;
    createdAt: string;
  };
  tenant: {
    id: number;
    name: string;
    createdAt: string;
  };
  company: {
    id: number;
    companyName: string;
    industry: string;
    website?: string;
    contactEmail: string;
    organizationType: string;
    gstin?: string;
    isGstRegistered: boolean;
    country: string;
    state?: string;
    city: string;
    postalCode: string;
    address: string;
    fleetSize: string;
    primaryApplication: string;
    description?: string;
    isCompleted: boolean;
  } | null;
  subscription: {
    id?: string;
    planName: string;
    tier: string;
    amountMonthly: number;
    currency: string;
    billingCycle: string;
    status: string;
    paymentMethod: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    razorpaySubscriptionId?: string;
  } | null;
  metrics: {
    vehiclesCount: number;
    workOrdersCount: number;
    reportsCount: number;
    anchorsCount: number;
  };
}

export interface CheckoutDataResponse {
  customer: {
    name: string;
    email: string;
    phone: string;
    companyName: string;
  };
  activeSubscription: {
    id: string;
    planName: string;
    tier: string;
    amountMonthly: number;
    currency: string;
    billingCycle: string;
    status: string;
    paymentMethod: string;
    currentPeriodEnd?: string;
  } | null;
  recentOrders: Array<{
    id: string;
    planId: string;
    amount: number;
    currency: string;
    status: string;
    mode: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    createdAt: string;
  }>;
  plans: Array<{
    id: string;
    name: string;
    tier: string;
    amountMonthly: number;
    currency: string;
    billingCycle: string;
    features: string;
  }>;
  razorpayKeyId: string;
  mode: string;
}

export async function getSettings(): Promise<UserSettingsResponse> {
  const { data } = await api.get<UserSettingsResponse>("/settings");
  return data;
}

export async function updateSettings(payload: {
  displayName?: string;
  workspaceName?: string;
  criticalAlerts?: string;
  watchBandNotifications?: string;
  temperatureUnit?: string;
  theme?: string;
}): Promise<{ success: boolean; message: string; settings: any }> {
  const { data } = await api.put<{ success: boolean; message: string; settings: any }>(
    "/settings",
    payload
  );
  return data;
}

export async function getProfile(): Promise<UserProfileResponse> {
  const { data } = await api.get<UserProfileResponse>("/settings/profile");
  return data;
}

export async function getCheckoutData(): Promise<CheckoutDataResponse> {
  const { data } = await api.get<CheckoutDataResponse>("/settings/checkout");
  return data;
}
