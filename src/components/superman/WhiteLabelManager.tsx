"use client";

import { CheckCircle2, Globe, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export interface WhiteLabelAgencyRow {
  id: string;
  name: string;
  slug: string;
  whitelabelMode: "FULL" | "POWERED_BY_TWS";
  customDomain: string | null;
  domainVerified: boolean;
  brandingJson: {
    brandName?: string;
    primaryColor?: string;
    supportEmail?: string;
  };
  plan: { name: string; allowsFullWhitelabel: boolean } | null;
}

export function WhiteLabelManager({
  initialAgencies,
  rootDomain,
}: {
  initialAgencies: WhiteLabelAgencyRow[];
  rootDomain: string;
}) {
  const router = useRouter();
  const [agencies, setAgencies] = useState<WhiteLabelAgencyRow[]>(initialAgencies);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateAgency(id: string, payload: Record<string, unknown>) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/superman/agencies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        agency?: {
          whitelabelMode: "FULL" | "POWERED_BY_TWS";
          domainVerified: boolean;
          customDomain: string | null;
        };
      };
      if (!res.ok) {
        setError(data.error ?? "Failed to update white-label configuration.");
        return;
      }

      if (data.agency) {
        setAgencies((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  whitelabelMode: data.agency!.whitelabelMode,
                  domainVerified: data.agency!.domainVerified,
                  customDomain: data.agency!.customDomain,
                }
              : row
          )
        );
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">White-Label &amp; Domain Controls</h2>
        <p className="text-sm text-slate-500">
          Review agency branding entitlements, custom domains, and CNAME routing on{" "}
          <span className="font-mono text-slate-700">{rootDomain}</span>.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agencies.map((agency) => {
          const isBusy = busyId === agency.id;
          return (
            <div
              key={agency.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="h-9 w-9 rounded-lg shrink-0"
                    style={{ backgroundColor: agency.brandingJson?.primaryColor ?? "#4F46E5" }}
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {agency.brandingJson?.brandName || agency.name}
                    </h3>
                    <p className="text-xs text-slate-500 font-mono">
                      {agency.slug}.{rootDomain}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                  {agency.plan?.name ?? "No Plan"}
                </span>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Custom Domain</span>
                  <span className="font-mono text-slate-800 flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    {agency.customDomain ?? "Not configured"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Domain Verification</span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      agency.domainVerified ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {agency.domainVerified ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Pending
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Branding Mode</span>
                  <span className="font-semibold text-slate-900">{agency.whitelabelMode}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                {agency.customDomain ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void updateAgency(agency.id, { domainVerified: !agency.domainVerified })
                    }
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {agency.domainVerified ? "Revoke Domain" : "Verify Domain"}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    void updateAgency(agency.id, {
                      whitelabelMode:
                        agency.whitelabelMode === "FULL" ? "POWERED_BY_TWS" : "FULL",
                    })
                  }
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Switch to {agency.whitelabelMode === "FULL" ? "POWERED_BY_TWS" : "FULL"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
