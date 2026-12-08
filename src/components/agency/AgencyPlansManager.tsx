"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AgencyCommercialRules } from "@/lib/agency-validators";
import { formatMoney } from "@/lib/format";

export interface AgencyPlanRow {
  id: string;
  name: string;
  slug: string;
  priceMonthlyCents: number;
  currency: string;
  limitsJson: Record<string, unknown>;
  isActive: boolean;
  _count: { accounts: number };
}

export function AgencyPlansManager({
  initialPlans,
  commercialRules,
}: {
  initialPlans: AgencyPlanRow[];
  commercialRules: AgencyCommercialRules;
}) {
  const router = useRouter();
  const [plans, setPlans] = useState<AgencyPlanRow[]>(initialPlans);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [priceInr, setPriceInr] = useState(
    String(Math.max(499, (commercialRules.minCustomerMonthlyPriceCents ?? 0) / 100))
  );
  const [maxForms, setMaxForms] = useState("20");
  const [maxSubmissionsPerMonth, setMaxSubmissionsPerMonth] = useState("2500");

  async function reloadPlans() {
    const res = await fetch("/api/agency/plans");
    if (res.ok) {
      const data = (await res.json()) as { plans: AgencyPlanRow[] };
      setPlans(data.plans);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/agency/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          priceMonthlyCents: Math.round(Number(priceInr || 0) * 100),
          currency: "INR",
          limitsJson: {
            maxForms: Number(maxForms) || 10,
            maxSubmissionsPerMonth: Number(maxSubmissionsPerMonth) || 1000,
          },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to create customer plan.");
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

  async function handleToggle(plan: AgencyPlanRow) {
    setBusyId(plan.id);
    setError(null);
    try {
      const res = await fetch(`/api/agency/plans/${plan.id}`, {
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
          <h2 className="text-lg font-semibold text-slate-900">Customer Plans &amp; Pricing</h2>
          <p className="text-sm text-slate-500">
            Create reseller packages for your clients. Minimum floor:{" "}
            {formatMoney(commercialRules.minCustomerMonthlyPriceCents ?? 0)}/mo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--brand-primary)" }}
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "New Customer Plan"}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Plan Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Client Growth"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="client-growth"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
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
                Max Submissions / Month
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

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Customer Plan"}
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
                <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                <p className="text-xs font-mono text-slate-500">{plan.slug}</p>
              </div>
              <p className="text-lg font-bold text-slate-900">
                {formatMoney(plan.priceMonthlyCents, plan.currency)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
            </div>
            <p className="text-xs font-mono text-slate-500 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
              {JSON.stringify(plan.limitsJson)}
            </p>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">{plan._count.accounts} subscribed customers</span>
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
