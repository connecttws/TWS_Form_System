"use client";

import { Loader2, Plus, Trash2, Webhook } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/ToastProvider";

export interface CustomerIntegrationRow {
  id: string;
  name: string;
  type: "WEBHOOK" | "EMAIL_NOTIFY" | "TWS_WHATSAPP_CONNECT";
  isEnabled: boolean;
  configJson: Record<string, unknown>;
  form: { id: string; title: string } | null;
}

export function FormIntegrationsClient({
  initialIntegrations,
  forms,
}: {
  initialIntegrations: CustomerIntegrationRow[];
  forms: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState<CustomerIntegrationRow[]>(initialIntegrations);
  const [name, setName] = useState("");
  const [type, setType] = useState<"WEBHOOK" | "EMAIL_NOTIFY" | "TWS_WHATSAPP_CONNECT">("WEBHOOK");
  const [formId, setFormId] = useState("");
  const [endpointOrEmail, setEndpointOrEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const res = await fetch("/api/dashboard/integrations");
    if (res.ok) {
      const data = (await res.json()) as { integrations: CustomerIntegrationRow[] };
      setItems(data.integrations);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const configJson =
        type === "EMAIL_NOTIFY"
          ? { recipientEmail: endpointOrEmail }
          : { url: endpointOrEmail };

      const res = await fetch("/api/dashboard/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          formId: formId || null,
          configJson,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to add integration.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setName("");
      setEndpointOrEmail("");
      toast.success("Integration added.");
      await reload();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await fetch(`/api/dashboard/integrations?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      toast.success("Integration removed.");
      await reload();
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Add Notification or Webhook</h2>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="CRM Lead Webhook"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as "WEBHOOK" | "EMAIL_NOTIFY" | "TWS_WHATSAPP_CONNECT")
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="WEBHOOK">Outbound Webhook</option>
            <option value="EMAIL_NOTIFY">Email Notification</option>
            <option value="TWS_WHATSAPP_CONNECT">TWS WhatsApp Connect</option>
          </select>
          <select
            value={formId}
            onChange={(e) => setFormId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Forms</option>
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
          <input
            required
            value={endpointOrEmail}
            onChange={(e) => setEndpointOrEmail(e.target.value)}
            placeholder={type === "EMAIL_NOTIFY" ? "team@company.com" : "https://hooks.example.com/..."}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {saving ? "Adding..." : "Add Integration"}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No form integrations configured yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.type} &bull; {item.form ? item.form.title : "All workspace forms"} &bull;{" "}
                    <span className="font-mono">{JSON.stringify(item.configJson)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => void handleDelete(item.id)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-red-600 disabled:opacity-50"
                >
                  {deletingId === item.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
