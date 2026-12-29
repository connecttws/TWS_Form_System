"use client";

import { Eye, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { formatMoney } from "@/lib/format";

export interface DirectCustomerRow {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string;
  status: "ACTIVE" | "SUSPENDED" | "PENDING";
  subscriptionStatus: string;
  planId: string | null;
  plan: {
    id: string;
    name: string;
    priceMonthlyCents: number;
    currency: string;
  } | null;
  users: Array<{ id: string; name: string; email: string }>;
  _count: { forms: number; formResponses: number };
}

export interface DirectPlanOption {
  id: string;
  name: string;
  priceMonthlyCents: number;
  currency: string;
}

interface DirectUsersManagerProps {
  initialCustomers: DirectCustomerRow[];
  directPlans: DirectPlanOption[];
}

export function DirectUsersManager({
  initialCustomers,
  directPlans,
}: DirectUsersManagerProps) {
  const router = useRouter();
  const toast = useToast();
  const [customers, setCustomers] = useState<DirectCustomerRow[]>(initialCustomers);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [password, setPassword] = useState("ChangeMe123!");
  const [planId, setPlanId] = useState(directPlans[0]?.id ?? "");

  async function reloadCustomers() {
    const res = await fetch("/api/superman/direct-users");
    if (res.ok) {
      const data = (await res.json()) as { customers: DirectCustomerRow[] };
      setCustomers(data.customers);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/superman/direct-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          ownerName,
          ownerEmail,
          password,
          planId: planId || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to create direct customer.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setName("");
      setSlug("");
      setOwnerName("");
      setOwnerEmail("");
      setShowCreate(false);
      toast.success("Direct customer created.");
      await reloadCustomers();
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handlePatch(id: string, payload: Record<string, unknown>) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/superman/direct-users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update direct customer.");
        return;
      }
      await reloadCustomers();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleImpersonate(accountId: string) {
    setError(null);
    setBusyId(accountId);
    try {
      const res = await fetch("/api/superman/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "ACCOUNT", targetId: accountId }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error ?? "Impersonation failed.");
        return;
      }
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Direct Platform Customers</h2>
          <p className="text-sm text-slate-500">
            Individual workspaces registered directly on TWS Forms (outside white-label agencies).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "Add Direct User"}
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
          <h3 className="text-sm font-semibold text-slate-900">Provision Direct Customer</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Workspace Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Studio K Design"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Account Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="studio-k"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Direct Plan</label>
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">No plan</option>
                {directPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatMoney(p.priceMonthlyCents, p.currency)}/mo)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Owner Name</label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Karan Kapoor"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Owner Email</label>
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="karan@studiok.in"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Initial Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              {creating ? "Creating..." : "Create Direct Customer"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Forms &amp; Responses</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((acc) => {
                const isBusy = busyId === acc.id;
                return (
                  <tr key={acc.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{acc.name}</p>
                      <p className="text-xs text-slate-500">
                        {acc.ownerEmail} &bull; <span className="font-mono">{acc.slug}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isBusy}
                        value={acc.planId ?? ""}
                        onChange={(e) =>
                          void handlePatch(acc.id, { planId: e.target.value || null })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="">No plan</option>
                        {directPlans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{acc._count.forms} forms</p>
                      <p>{acc._count.formResponses} responses</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          acc.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {acc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleImpersonate(acc.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                        Impersonate
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handlePatch(acc.id, {
                            status: acc.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {acc.status === "ACTIVE" ? "Suspend" : "Activate"}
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
