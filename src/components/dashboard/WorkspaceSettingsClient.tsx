"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/ToastProvider";

interface WorkspaceSettingsProps {
  initialName: string;
  initialTimezone: string;
  initialNotifyOnSubmission: boolean;
  initialNotificationEmail: string;
}

export function WorkspaceSettingsClient({
  initialName,
  initialTimezone,
  initialNotifyOnSubmission,
  initialNotificationEmail,
}: WorkspaceSettingsProps) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(initialName);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [notifyOnSubmission, setNotifyOnSubmission] = useState(initialNotifyOnSubmission);
  const [notificationEmail, setNotificationEmail] = useState(initialNotificationEmail);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/dashboard/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          timezone,
          notifyOnSubmission,
          notificationEmail: notificationEmail.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to update settings.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setFeedback("Workspace settings saved.");
      toast.success("Workspace settings saved.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 max-w-2xl"
    >
      <h2 className="text-base font-semibold text-slate-900">Workspace &amp; Notification Settings</h2>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      ) : null}
      {feedback ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {feedback}
        </div>
      ) : null}

      <div>
        <label className="block text-xs font-medium text-slate-700">Workspace / Business Name</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">Default Timezone</label>
        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
          <option value="UTC">UTC</option>
          <option value="America/New_York">America/New_York (EST)</option>
          <option value="Europe/London">Europe/London (GMT)</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
        <input
          type="checkbox"
          checked={notifyOnSubmission}
          onChange={(e) => setNotifyOnSubmission(e.target.checked)}
          className="rounded border-slate-300"
        />
        Send email notification when a new form submission arrives
      </label>

      <div>
        <label className="block text-xs font-medium text-slate-700">
          Default Notification Email (Optional)
        </label>
        <input
          type="email"
          value={notificationEmail}
          onChange={(e) => setNotificationEmail(e.target.value)}
          placeholder="notifications@yourcompany.com"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </form>
  );
}
