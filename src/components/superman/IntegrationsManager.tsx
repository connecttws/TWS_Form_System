"use client";

import { Save } from "lucide-react";
import { useState } from "react";

export interface PlatformIntegrationRow {
  provider: "EMAIL_SMTP_RESEND" | "FILE_STORAGE_S3" | "TWS_WHATSAPP_CONNECT" | "BILLING_GATEWAY";
  displayName: string;
  isEnabled: boolean;
  configJson: Record<string, string | number | boolean>;
  maskedSecrets: Record<string, string>;
}

const SECRET_FIELDS: Record<PlatformIntegrationRow["provider"], string[]> = {
  EMAIL_SMTP_RESEND: ["apiKey"],
  FILE_STORAGE_S3: ["accessKeyId", "secretAccessKey"],
  TWS_WHATSAPP_CONNECT: ["apiToken"],
  BILLING_GATEWAY: ["keyId", "keySecret"],
};

export function IntegrationsManager({
  initialIntegrations,
}: {
  initialIntegrations: PlatformIntegrationRow[];
}) {
  const [items, setItems] = useState<PlatformIntegrationRow[]>(initialIntegrations);
  const [secretInputs, setSecretInputs] = useState<Record<string, Record<string, string>>>({});
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  function updateField(
    provider: PlatformIntegrationRow["provider"],
    updater: (row: PlatformIntegrationRow) => PlatformIntegrationRow
  ) {
    setItems((prev) => prev.map((row) => (row.provider === provider ? updater(row) : row)));
  }

  async function handleSave(row: PlatformIntegrationRow) {
    setSavingProvider(row.provider);
    setFeedback(null);
    try {
      const res = await fetch("/api/superman/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: row.provider,
          displayName: row.displayName,
          isEnabled: row.isEnabled,
          configJson: row.configJson,
          secrets: secretInputs[row.provider] ?? {},
        }),
      });
      const data = (await res.json()) as { error?: string; integration?: PlatformIntegrationRow };
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to save integration.");
        return;
      }
      if (data.integration) {
        updateField(row.provider, () => data.integration!);
      }
      setSecretInputs((prev) => ({ ...prev, [row.provider]: {} }));
      setFeedback(`Saved ${row.displayName}.`);
    } finally {
      setSavingProvider(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-medium text-indigo-800">
          {feedback}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((row) => {
          const secretKeys = SECRET_FIELDS[row.provider] ?? [];
          return (
            <div
              key={row.provider}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{row.displayName}</h3>
                  <p className="text-xs font-mono text-slate-400">{row.provider}</p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={row.isEnabled}
                    onChange={(e) =>
                      updateField(row.provider, (cur) => ({ ...cur, isEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  Enabled
                </label>
              </div>

              <div className="space-y-2.5">
                {Object.entries(row.configJson).map(([key, val]) => (
                  <div key={key}>
                    <label className="block text-[11px] font-medium text-slate-600">{key}</label>
                    {typeof val === "boolean" ? (
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={(e) =>
                          updateField(row.provider, (cur) => ({
                            ...cur,
                            configJson: { ...cur.configJson, [key]: e.target.checked },
                          }))
                        }
                        className="mt-1 rounded border-slate-300"
                      />
                    ) : (
                      <input
                        value={String(val)}
                        onChange={(e) =>
                          updateField(row.provider, (cur) => ({
                            ...cur,
                            configJson: { ...cur.configJson, [key]: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    )}
                  </div>
                ))}

                {secretKeys.map((secKey) => (
                  <div key={secKey}>
                    <label className="block text-[11px] font-medium text-slate-600">
                      {secKey} (Secret)
                    </label>
                    <input
                      type="password"
                      value={secretInputs[row.provider]?.[secKey] ?? ""}
                      placeholder={row.maskedSecrets[secKey] || "Enter secret value"}
                      onChange={(e) =>
                        setSecretInputs((prev) => ({
                          ...prev,
                          [row.provider]: {
                            ...(prev[row.provider] ?? {}),
                            [secKey]: e.target.value,
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingProvider === row.provider}
                  onClick={() => void handleSave(row)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingProvider === row.provider ? "Saving..." : "Save Provider"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
