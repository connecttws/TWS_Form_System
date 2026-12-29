"use client";

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

interface ReportAbuseFormProps {
  initialAccountSlug: string;
  initialFormSlug: string;
  initialFormUrl: string;
  primaryColor: string;
}

export function ReportAbuseForm({
  initialAccountSlug,
  initialFormSlug,
  initialFormUrl,
  primaryColor,
}: ReportAbuseFormProps) {
  const [accountSlug, setAccountSlug] = useState(initialAccountSlug);
  const [formSlug, setFormSlug] = useState(initialFormSlug);
  const [formUrl, setFormUrl] = useState(initialFormUrl);
  const [reason, setReason] = useState<
    "phishing" | "spam" | "malware" | "sensitive_data" | "harassment" | "other"
  >("phishing");
  const [details, setDetails] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/report-abuse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSlug,
          formSlug,
          formUrl,
          reason,
          details,
          reporterEmail,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to submit report. Please try again.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error submitting abuse report.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-6 text-center space-y-2">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Abuse Report Received
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Thank you for alerting our trust &amp; safety team. We review phishing and acceptable-use
          violations promptly.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Workspace Slug (optional)
          </label>
          <input
            value={accountSlug}
            onChange={(e) => setAccountSlug(e.target.value)}
            placeholder="e.g. acme"
            className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Form Slug (optional)
          </label>
          <input
            value={formSlug}
            onChange={(e) => setFormSlug(e.target.value)}
            placeholder="e.g. contact-us"
            className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Form URL (if known)
        </label>
        <input
          value={formUrl}
          onChange={(e) => setFormUrl(e.target.value)}
          placeholder="https://.../f/account/form-slug"
          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Violation Category
        </label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value as typeof reason)}
          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
        >
          <option value="phishing">Phishing / Password or Banking Credential Theft</option>
          <option value="spam">Unsolicited Spam or Scam</option>
          <option value="malware">Malware or Malicious Links</option>
          <option value="sensitive_data">Unauthorized Sensitive Data Collection</option>
          <option value="harassment">Harassment or Illegal Content</option>
          <option value="other">Other Policy Violation</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Details <span className="text-red-500">*</span>
        </label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Describe why this form violates our Acceptable Use Policy..."
          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Your Email (optional, for follow-up)
        </label>
        <input
          type="email"
          value={reporterEmail}
          onChange={(e) => setReporterEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
        style={{ backgroundColor: primaryColor }}
      >
        {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <AlertTriangle className="h-3.5 w-3.5" />}
        {submitting ? "Submitting Report..." : "Submit Abuse Report"}
      </button>
    </form>
  );
}
