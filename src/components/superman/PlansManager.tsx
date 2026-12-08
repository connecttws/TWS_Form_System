"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatMoney } from "@/lib/format";

export interface PlatformPlanRow {
  id: string;
  name: string;
  slug: string;
  scope: "PLATFORM_AGENCY" | "PLATFORM_DIRECT";
  priceMonthlyCents: number;
  currency: string;
  allowsFullWhitelabel: boolean;
  limitsJson: Record<string, unknown>;
  isActive: boolean;
  _count: { agencies: number; accounts: number };
}

interface PlansManagerProps {
  initialPlans: PlatformPlanRow[];
}

export function PlansManager({ initialPlans }: PlansManagerProps) {
  const router = useRouter();
  const [plans, setPlans] = useState<PlatformPlanRow[]>(initialPlans);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [scope, setScope] = useState<"PLATFORM_AGENCY" | "PLATFORM_DIRECT">("PLATFORM_DIRECT");
  const [priceInr, setPriceInr] = useState("1999");
  const [allowsFullWhitelabel, setAllowsFullWhitelabel] = useState(false);
  const [maxForms, setMaxForms] = useState("25");
  const [maxSubmissionsPerMonth, setMaxSubmissionsPerMonth] = useState("5000");

  async function reloadPlans() {
    const res = await fetch("/api/superman/plans");
    if (res.ok) {
      const data = (await res.json()) as { plans: PlatformPlanRow[] };
      setPlans(data.plans);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/superman/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          scope,
          priceMonthlyCents: Math.round(Number(priceInr || 0) * 100),
          currency: "INR",
          allowsFullWhitelabel,
          limitsJson: {
            maxForms: Number(maxForms) || 10,
            maxSubmissionsPerMonth: Number(maxSubmissionsPerMonth) || 1000,
          },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to create plan.");
        return;
      }
      setName("");
      setSlug("");
      setShowCreate(false);
      await reloadPlans();
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(plan: PlatformPlanRow) {
    setBusyId(plan.id);
    setError(null);
    try {
      const res = await fetch(`/api/superman/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update plan.");
        return;
      }
      await reloadPlans();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Platform Plans &amp; Limits</h2>
          <p className="text-sm text-slate-500">
            Configure commercial tiers for white-label agencies and direct TWS Forms customers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "New Plan"}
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
          <h3 className="text-sm font-semibold text-slate-900">Create Commercial Plan</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Plan Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Direct Scale"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="direct-scale"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Scope</label>
              <select
                value={scope}
                onChange={(e) =>
                  setScope(e.target.value as "PLATFORM_AGENCY" | "PLATFORM_DIRECT")
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PLATFORM_DIRECT">Direct Customers</option>
                <option value="PLATFORM_AGENCY">White-Label Agencies</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Monthly Price (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Forms</label>
              <input
                type="number"
                min={1}
                value={maxForms}
                onChange={(e) => setMaxForms(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Max Monthly Submissions
              </label>
              <input
                type="number"
                min={1}
                value={maxSubmissionsPerMonth}
                onChange={(e) => setMaxSubmissionsPerMonth(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={allowsFullWhitelabel}
              onChange={(e) => setAllowsFullWhitelabel(e.target.checked)}
              className="rounded border-slate-300"
            />
            Allows FULL white-label mode (hide Powered by TWS Forms)
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Plan"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  {plan.scope === "PLATFORM_AGENCY" ? "Agency Tier" : "Direct Tier"}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{plan.name}</h3>
                <p className="text-xs font-mono text-slate-500">{plan.slug}</p>
              </div>
              <p className="text-lg font-bold text-slate-900">
                {formatMoney(plan.priceMonthlyCents, plan.currency)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 space-y-1">
              <p>
                Full White-Label:{" "}
                <strong className="text-slate-900">
                  {plan.allowsFullWhitelabel ? "Allowed" : "No"}
                </strong>
              </p>
              <p>
                Limits:{" "}
                <span className="font-mono text-[11px]">{JSON.stringify(plan.limitsJson)}</span>
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">
                {plan._count.agencies} agencies &bull; {plan._count.accounts} accounts
              </span>
              <button
                type="button"
                disabled={busyId === plan.id}
                onClick={() => void handleToggle(plan)}
                className={`rounded-lg border px-2.5 py-1 font-medium ${
                  plan.isActive
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }`}
              >
                {plan.isActive ? "Active (Disable)" : "Disabled (Enable)"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
