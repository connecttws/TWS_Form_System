"use client";

import { Eye, Globe, Loader2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { formatMoney } from "@/lib/format";

export interface AgencyRow {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED" | "PENDING";
  whitelabelMode: "FULL" | "POWERED_BY_TWS";
  customDomain: string | null;
  domainVerified: boolean;
  planId: string | null;
  plan: {
    id: string;
    name: string;
    priceMonthlyCents: number;
    currency: string;
    allowsFullWhitelabel: boolean;
  } | null;
  users: Array<{ id: string; name: string; email: string }>;
  _count: { accounts: number; forms: number; formResponses: number };
}

export interface PlatformPlanOption {
  id: string;
  name: string;
  scope: string;
  priceMonthlyCents: number;
  currency: string;
  allowsFullWhitelabel: boolean;
}

interface AgenciesManagerProps {
  initialAgencies: AgencyRow[];
  agencyPlans: PlatformPlanOption[];
}

export function AgenciesManager({ initialAgencies, agencyPlans }: AgenciesManagerProps) {
  const router = useRouter();
  const toast = useToast();
  const [agencies, setAgencies] = useState<AgencyRow[]>(initialAgencies);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("ChangeMe123!");
  const [planId, setPlanId] = useState(agencyPlans[0]?.id ?? "");
  const [whitelabelMode, setWhitelabelMode] = useState<"FULL" | "POWERED_BY_TWS">("POWERED_BY_TWS");
  const [customDomain, setCustomDomain] = useState("");

  async function reloadAgencies() {
    const res = await fetch("/api/superman/agencies");
    if (res.ok) {
      const data = (await res.json()) as { agencies: AgencyRow[] };
      setAgencies(data.agencies);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/superman/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          adminName,
          adminEmail,
          adminPassword,
          planId: planId || null,
          whitelabelMode,
          customDomain: customDomain.trim() || null,
          domainVerified: Boolean(customDomain.trim()),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to create agency.";
        setError(msg);
        toast.error(msg);
        return;
      }

      setName("");
      setSlug("");
      setAdminName("");
      setAdminEmail("");
      setCustomDomain("");
      setShowCreate(false);
      toast.success("Agency provisioned.");
      await reloadAgencies();
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handlePatch(agencyId: string, payload: Record<string, unknown>) {
    setError(null);
    setBusyId(agencyId);
    try {
      const res = await fetch(`/api/superman/agencies/${agencyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update agency.");
        return;
      }
      await reloadAgencies();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleImpersonate(agencyId: string) {
    setError(null);
    setBusyId(agencyId);
    try {
      const res = await fetch("/api/superman/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "AGENCY", targetId: agencyId }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error ?? "Impersonation failed.");
        return;
      }
      router.push(data.redirectTo ?? "/agency");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">White-Label Agencies</h2>
          <p className="text-sm text-slate-500">
            Provision reseller agencies, control white-label entitlements, and impersonate for support.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "New Agency"}
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">Create Reseller Agency</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Agency Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Apex Digital Agency"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Subdomain Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="apex-digital"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Platform Plan</label>
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">No plan assigned</option>
                {agencyPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatMoney(p.priceMonthlyCents, p.currency)}/mo)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Primary Admin Name</label>
              <input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Priya Nair"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Primary Admin Email</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="priya@apexdigital.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Initial Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">White-Label Mode</label>
              <select
                value={whitelabelMode}
                onChange={(e) => setWhitelabelMode(e.target.value as "FULL" | "POWERED_BY_TWS")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="POWERED_BY_TWS">Powered by TWS</option>
                <option value="FULL">Full White-Label</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Custom Domain (Optional)
              </label>
              <input
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="forms.apexdigital.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {creating ? "Provisioning..." : "Create Agency"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Agency</th>
                <th className="px-4 py-3">Plan &amp; Branding</th>
                <th className="px-4 py-3">Custom Domain</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agencies.map((agency) => {
                const admin = agency.users[0];
                const isBusy = busyId === agency.id;
                return (
                  <tr key={agency.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{agency.name}</p>
                      <p className="text-xs text-slate-500 font-mono">{agency.slug}</p>
                      {admin ? (
                        <p className="text-xs text-slate-500">{admin.email}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <select
                        disabled={isBusy}
                        value={agency.planId ?? ""}
                        onChange={(e) =>
                          void handlePatch(agency.id, { planId: e.target.value || null })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="">No plan</option>
                        {agencyPlans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handlePatch(agency.id, {
                              whitelabelMode:
                                agency.whitelabelMode === "FULL" ? "POWERED_BY_TWS" : "FULL",
                            })
                          }
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Mode: {agency.whitelabelMode}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {agency.customDomain ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-mono text-slate-800">
                            <Globe className="h-3.5 w-3.5 text-slate-400" />
                            <span>{agency.customDomain}</span>
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handlePatch(agency.id, {
                                domainVerified: !agency.domainVerified,
                              })
                            }
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              agency.domainVerified
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {agency.domainVerified ? "Verified" : "Unverified (Verify)"}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Subdomain only</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{agency._count.accounts} customers</p>
                      <p>{agency._count.forms} forms</p>
                      <p>{agency._count.formResponses} responses</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          agency.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {agency.status === "ACTIVE" ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        {agency.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleImpersonate(agency.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                        Impersonate
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handlePatch(agency.id, {
                            status: agency.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {agency.status === "ACTIVE" ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
