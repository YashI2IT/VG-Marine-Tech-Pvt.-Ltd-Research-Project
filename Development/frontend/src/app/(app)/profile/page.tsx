"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Modal } from "@/components/ui/Overlay";
import { getProfile, UserProfileResponse } from "@/services/settings";
import { logout } from "@/services/auth";
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  Layers,
  LogOut,
  Mail,
  Shield,
  Truck,
  Wrench,
} from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    getProfile()
      .then((data) => setProfile(data))
      .catch((err) => console.error("Failed to fetch profile:", err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account & Organization Profile"
        description="Authentic user identity and tenant credentials populated directly from PostgreSQL."
        crumbs={[{ href: "/dashboard", label: "Home" }, { label: "Profile" }]}
        actions={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>PostgreSQL Identity Active</span>
            </span>
          </div>
        }
      />

      {loading ? (
        <Card className="py-16 text-center text-sm text-slate-500">
          Querying user profile and tenant records from database...
        </Card>
      ) : profile ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Col 1 & 2: User Identity & Enterprise Info */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <BrandMark size={56} />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900">{profile.user.name}</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 uppercase tracking-wide">
                        {profile.user.role}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{profile.user.email}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Member since {new Date(profile.user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                  </span>
                </div>
              </div>

              {/* Enterprise Profile */}
              <div className="pt-6 space-y-4">
                <SectionHeader
                  title="Enterprise Organization"
                  kicker="PostgreSQL Tenants & Company Profiles Table"
                />

                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Workspace / Company</span>
                    <span className="text-sm font-bold text-slate-900 block mt-0.5">
                      {profile.company?.companyName || profile.tenant.name}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Industry & Sector</span>
                    <span className="text-sm font-bold text-slate-900 block mt-0.5">
                      {profile.company?.industry || "Not specified"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Organization Type</span>
                    <span className="text-sm font-bold text-slate-900 block mt-0.5">
                      {profile.company?.organizationType || "Not specified"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">GSTIN / Business Registration</span>
                    <span className="text-sm font-mono font-bold text-slate-900 block mt-0.5">
                      {profile.company?.gstin || "Not Registered"}
                    </span>
                  </div>

                  <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Headquarters & Registered Address</span>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                      {profile.company?.address
                        ? `${profile.company.address}, ${profile.company.city}, ${profile.company.state}, ${profile.company.country} - ${profile.company.postalCode}`
                        : "No registered office address recorded."}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Fleet Capacity</span>
                    <span className="text-xs font-semibold text-slate-800 block mt-0.5">
                      {profile.company?.fleetSize || "Not specified"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Primary Application</span>
                    <span className="text-xs font-semibold text-slate-800 block mt-0.5">
                      {profile.company?.primaryApplication || "Not specified"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sign out button */}
              <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  Tenant ID: <span className="font-mono font-bold text-slate-700">TENANT-{profile.tenant.id}</span>
                </div>
                <Button
                  variant="danger"
                  type="button"
                  onClick={() => setOpen(true)}
                  className="inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </Button>
              </div>
            </Card>

            {/* Live Database Metrics Card */}
            <Card>
              <SectionHeader
                title="Operational Resource Footprint"
                kicker="Live Database Records"
              />
              <div className="grid gap-3 sm:grid-cols-4 pt-2 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <Truck className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <span className="text-lg font-bold text-slate-900">{profile.metrics.vehiclesCount}</span>
                  <p className="text-[11px] text-slate-500">Vehicles</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <Wrench className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                  <span className="text-lg font-bold text-slate-900">{profile.metrics.workOrdersCount}</span>
                  <p className="text-[11px] text-slate-500">Work Orders</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <FileText className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                  <span className="text-lg font-bold text-slate-900">{profile.metrics.reportsCount}</span>
                  <p className="text-[11px] text-slate-500">Audit Reports</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <Layers className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                  <span className="text-lg font-bold text-slate-900">{profile.metrics.anchorsCount}</span>
                  <p className="text-[11px] text-slate-500">Ledger Anchors</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Col 3: Subscription & License Card */}
          <div className="space-y-6">
            <Card className="border-blue-200 bg-gradient-to-b from-blue-50/40 to-white">
              <SectionHeader
                title="Active License"
                kicker="PostgreSQL Subscriptions Table"
              />

              <div className="space-y-4 pt-2">
                {profile.subscription ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {profile.subscription.planName}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Tier: {profile.subscription.tier}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                        {profile.subscription.status}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white border border-blue-100 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Monthly Billing</span>
                        <span className="font-bold text-slate-900">
                          ${profile.subscription.amountMonthly.toLocaleString()} {profile.subscription.currency} / mo
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Billing Cadence</span>
                        <span className="font-semibold text-slate-800">{profile.subscription.billingCycle}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Payment Gateway</span>
                        <span className="font-semibold text-slate-800">{profile.subscription.paymentMethod}</span>
                      </div>
                      {profile.subscription.razorpaySubscriptionId && (
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                          <span className="text-slate-400">Subscription Ref</span>
                          <span className="font-mono text-slate-600">{profile.subscription.razorpaySubscriptionId}</span>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800">No Active Paid Subscription</p>
                    <p>Activate a tier via Checkout to enable enterprise quotas for this tenant.</p>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Real-time thermal inference active</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Cryptographic Merkle tree provenance</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Automated thermodynamic trust gate</span>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    variant="secondary"
                    className="w-full text-xs"
                    onClick={() => router.push("/checkout")}
                  >
                    Manage / Upgrade in Checkout
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="bg-slate-50 border-slate-200">
              <div className="flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="font-bold text-slate-900">Security & Integrity</p>
                  <p>
                    All identity sessions are cryptographically signed with HMAC-SHA256 tokens and validated against PostgreSQL tables on every API invocation.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      <Modal
        open={open}
        title="Sign out?"
        confirmLabel="Sign out"
        onClose={() => setOpen(false)}
        onConfirm={async () => {
          await logout();
          router.push("/login");
        }}
      >
        This terminates the active authentication session token.
      </Modal>
    </div>
  );
}
