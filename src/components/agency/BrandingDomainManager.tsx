"use client";

import { CheckCircle2, Globe, Loader2, Palette, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/ToastProvider";

interface BrandingInitial {
  slug: string;
  whitelabelMode: string;
  customDomain: string | null;
  domainVerified: boolean;
  brandingJson: {
    brandName?: string;
    logoUrl?: string | null;
    faviconUrl?: string | null;
    primaryColor?: string;
    accentColor?: string;
    supportEmail?: string;
    emailSenderName?: string;
  };
}

export function BrandingDomainManager({
  initialAgency,
  rootDomain,
}: {
  initialAgency: BrandingInitial;
  rootDomain: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const b = initialAgency.brandingJson ?? {};

  const [brandName, setBrandName] = useState(b.brandName ?? "");
  const [logoUrl, setLogoUrl] = useState(b.logoUrl ?? "");
  const [faviconUrl, setFaviconUrl] = useState(b.faviconUrl ?? "");
  const [primaryColor, setPrimaryColor] = useState(b.primaryColor ?? "#4F46E5");
  const [accentColor, setAccentColor] = useState(b.accentColor ?? "#0F172A");
  const [supportEmail, setSupportEmail] = useState(b.supportEmail ?? "");
  const [emailSenderName, setEmailSenderName] = useState(b.emailSenderName ?? "");

  const [customDomain, setCustomDomain] = useState(initialAgency.customDomain ?? "");
  const [domainVerified, setDomainVerified] = useState(initialAgency.domainVerified);

  const [savingBrand, setSavingBrand] = useState(false);
  const [savingDomain, setSavingDomain] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveBranding(e: FormEvent) {
    e.preventDefault();
    setSavingBrand(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/agency/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName,
          logoUrl: logoUrl.trim() || null,
          faviconUrl: faviconUrl.trim() || null,
          primaryColor,
          accentColor,
          supportEmail,
          emailSenderName,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to update branding.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setFeedback("Agency branding saved and host cache refreshed.");
      toast.success("Agency branding saved.");
      router.refresh();
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleSaveDomain(e: FormEvent) {
    e.preventDefault();
    setSavingDomain(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/agency/domain", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customDomain: customDomain.trim() || null }),
      });
      const data = (await res.json()) as {
        error?: string;
        agency?: { domainVerified: boolean; customDomain: string | null };
      };
      if (!res.ok) {
        const msg = data.error ?? "Failed to save custom domain.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setDomainVerified(Boolean(data.agency?.domainVerified));
      setFeedback("Custom domain updated. Point your CNAME to activate DNS verification.");
      toast.success("Custom domain updated.");
      router.refresh();
    } finally {
      setSavingDomain(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {feedback ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      ) : null}

      <form
        onSubmit={handleSaveBranding}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">White-Label Branding</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            Entitlement: {initialAgency.whitelabelMode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Brand Name</label>
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Email Sender Name</label>
            <input
              required
              value={emailSenderName}
              onChange={(e) => setEmailSenderName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Support Email</label>
            <input
              type="email"
              required
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Logo URL (Optional)</label>
            <input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://cdn.youragency.com/logo.png"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Primary Brand Color</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-9 w-12 rounded border border-slate-300 cursor-pointer"
              />
              <input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Accent Color</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-9 w-12 rounded border border-slate-300 cursor-pointer"
              />
              <input
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Favicon URL (Optional)</label>
            <input
              value={faviconUrl}
              onChange={(e) => setFaviconUrl(e.target.value)}
              placeholder="https://cdn.youragency.com/favicon.ico"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingBrand}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
          >
            {savingBrand ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingBrand ? "Saving..." : "Save Branding"}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSaveDomain}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Custom Domain &amp; Subdomain</h2>
          </div>
          {domainVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              Pending Verification
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Your default agency portal URL is{" "}
          <span className="font-mono text-slate-800">
            {initialAgency.slug}.{rootDomain}
          </span>
          . To map a custom domain, add a CNAME pointing to{" "}
          <span className="font-mono text-slate-800">{rootDomain}</span>.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="forms.youragency.com"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />
          <button
            type="submit"
            disabled={savingDomain}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50"
          >
            {savingDomain ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {savingDomain ? "Updating..." : "Save Domain"}
          </button>
        </div>
      </form>
    </div>
  );
}
