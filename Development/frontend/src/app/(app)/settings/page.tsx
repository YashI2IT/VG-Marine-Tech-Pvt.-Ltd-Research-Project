"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Field, Select, TextInput } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs } from "@/components/ui/Tabs";
import { useActionLock } from "@/hooks/useActionLock";
import { extractApiErrorMessage } from "@/lib/api";
import { PERSON_NAME_REGEX, WORKSPACE_NAME_REGEX } from "@/lib/constants";
import { getSettings, updateSettings, UserSettingsResponse } from "@/services/settings";
import { CheckCircle2, Database, Save, ShieldCheck } from "lucide-react";

export default function SettingsPage() {
  const [tab, setTab] = useState("account");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form states initialized from DB
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [criticalAlerts, setCriticalAlerts] = useState("email");
  const [watchBandNotifications, setWatchBandNotifications] = useState("digest");
  const [temperatureUnit, setTemperatureUnit] = useState("c");
  const [theme, setTheme] = useState("light");
  const { run } = useActionLock();
  const [companyDetails, setCompanyDetails] = useState<UserSettingsResponse["company"]>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    try {
      setLoading(true);
      const data = await getSettings();
      setDisplayName(data.preferences.displayName || data.user.name || "");
      setEmail(data.user.email || "");
      setRole(data.user.role || "user");
      setWorkspaceName(data.tenant.name || data.company?.companyName || "");
      setCriticalAlerts(data.preferences.criticalAlerts || "email");
      setWatchBandNotifications(data.preferences.watchBandNotifications || "digest");
      setTemperatureUnit(data.preferences.temperatureUnit || "c");
      setTheme(data.preferences.theme || "light");
      setCompanyDetails(data.company);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load settings from database."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    const trimmedName = displayName.trim();
    const trimmedWorkspace = workspaceName.trim();
    if (trimmedName && !PERSON_NAME_REGEX.test(trimmedName)) {
      setError("Display name must start with a letter and cannot contain digits or invalid symbols.");
      return;
    }
    if (trimmedWorkspace && !WORKSPACE_NAME_REGEX.test(trimmedWorkspace)) {
      setError("Workspace name must be 2-120 valid alphanumeric or business characters.");
      return;
    }

    await run("save-settings", async () => {
      try {
        setSaving(true);
        setError(null);
        setSaveSuccess(null);
        const res = await updateSettings({
          displayName: trimmedName || undefined,
          workspaceName: trimmedWorkspace || undefined,
          criticalAlerts,
          watchBandNotifications,
          temperatureUnit,
          theme,
        });
        setSaveSuccess(res.message || "Preferences permanently stored in PostgreSQL database.");
        setTimeout(() => setSaveSuccess(null), 4000);
      } catch (err) {
        setError(extractApiErrorMessage(err, "Failed to save settings to database."));
      } finally {
        setSaving(false);
      }
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Enterprise tenant and user configurations stored persistently in PostgreSQL."
        crumbs={[{ href: "/dashboard", label: "Home" }, { label: "Settings" }]}
        actions={
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>PostgreSQL Synced</span>
            </span>
            <Button
              type="button"
              disabled={loading || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving to DB..." : "Save Changes"}</span>
            </Button>
          </div>
        }
      />

      <Tabs
        tabs={[
          { id: "account", label: "Account" },
          { id: "tenant", label: "Tenant & Company" },
          { id: "alerts", label: "Alert Preferences" },
          { id: "display", label: "Display & Units" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {saveSuccess && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      <Card className="mt-4">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Querying configuration from database...
          </div>
        ) : (
          <>
            {tab === "account" && (
              <div className="max-w-xl space-y-5">
                <SectionHeader
                  title="Account Profile"
                  kicker="PostgreSQL Users Table"
                />
                <Field label="Display Name">
                  <TextInput
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter display name"
                  />
                </Field>
                <Field label="Email Address">
                  <TextInput value={email} disabled />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Primary login email registered in system database.
                  </p>
                </Field>
                <Field label="System Role">
                  <TextInput
                    value={
                      role === "admin"
                        ? "System Administrator (Full Privileges)"
                        : "Fleet Operator (Operational Privileges)"
                    }
                    disabled
                  />
                </Field>
              </div>
            )}

            {tab === "tenant" && (
              <div className="max-w-xl space-y-5">
                <SectionHeader
                  title="Tenant & Organization Profile"
                  kicker="Enterprise Workspace"
                />
                <Field label="Workspace Name">
                  <TextInput
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Enter workspace name"
                  />
                </Field>

                {companyDetails && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100">
                    <div>
                      <span className="block text-xs font-semibold text-slate-700">Industry</span>
                      <p className="text-sm text-slate-900 mt-0.5 font-medium">{companyDetails.industry}</p>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-700">Organization Type</span>
                      <p className="text-sm text-slate-900 mt-0.5 font-medium">{companyDetails.organizationType}</p>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-700">Fleet Size</span>
                      <p className="text-sm text-slate-900 mt-0.5 font-medium">{companyDetails.fleetSize}</p>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-700">GSTIN / Tax ID</span>
                      <p className="text-sm text-slate-900 mt-0.5 font-mono">{companyDetails.gstin || "Not Registered"}</p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block text-xs font-semibold text-slate-700">Registered Address</span>
                      <p className="text-sm text-slate-700 mt-0.5">
                        {companyDetails.address}, {companyDetails.city}, {companyDetails.state}, {companyDetails.country} - {companyDetails.postalCode}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "alerts" && (
              <div className="max-w-xl space-y-5">
                <SectionHeader
                  title="Alert Preferences"
                  kicker="Telemetry & Diagnostic Notifications"
                />
                <Field label="Critical Thermal Alerts">
                  <Select
                    value={criticalAlerts}
                    onChange={(e) => setCriticalAlerts(e.target.value)}
                  >
                    <option value="email">Email + In-App Push Notification</option>
                    <option value="inapp">In-App Banner Only</option>
                  </Select>
                </Field>
                <Field label="Watch-Band & Gradient Notifications">
                  <Select
                    value={watchBandNotifications}
                    onChange={(e) => setWatchBandNotifications(e.target.value)}
                  >
                    <option value="digest">Daily Operational Digest</option>
                    <option value="instant">Instant per Divergence Event</option>
                    <option value="off">Disabled</option>
                  </Select>
                </Field>
              </div>
            )}

            {tab === "display" && (
              <div className="max-w-xl space-y-5">
                <SectionHeader
                  title="Display & Telemetry Units"
                  kicker="UI Formatting"
                />
                <Field label="Temperature Measurement Unit">
                  <Select
                    value={temperatureUnit}
                    onChange={(e) => setTemperatureUnit(e.target.value)}
                  >
                    <option value="c">Celsius (°C - Standard SI)</option>
                    <option value="f">Fahrenheit (°F - Display Only)</option>
                  </Select>
                </Field>
                <Field label="Interface Theme">
                  <Select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  >
                    <option value="light">Modern Light (Product Default)</option>
                    <option value="system">System Synchronized</option>
                  </Select>
                </Field>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
