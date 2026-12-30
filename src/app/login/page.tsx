import { ExternalLink, FileText, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/app/login/LoginForm";
import { LegalFooterLinks } from "@/components/legal/LegalFooterLinks";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TwsLogo } from "@/components/TwsLogo";
import { getCurrentSession } from "@/lib/auth";
import { getRequestTenant } from "@/lib/request-tenant";
import { getDashboardPathForRole } from "@/lib/tenant-scope";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getCurrentSession();
  if (session) {
    redirect(getDashboardPathForRole(session.role));
  }

  const [tenant, query] = await Promise.all([getRequestTenant(), searchParams]);
  const showPoweredBy =
    tenant.scopeType === "PLATFORM" || tenant.whitelabelMode === "POWERED_BY_TWS";
  const showTwsLogo = !tenant.branding.logoUrl && tenant.whitelabelMode !== "FULL";
  const agencyPortalUrl = process.env.NEXT_PUBLIC_AGENCY_PORTAL_URL?.trim().replace(/\/+$/, "");

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-10 relative overflow-hidden">
      {/* Subtle Ambient Accent Glow */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full opacity-15 dark:opacity-20 blur-3xl"
        style={{ backgroundColor: "var(--brand-primary)" }}
      />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 dark:bg-cyan-500/10 blur-3xl" />

      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle className="shadow-sm" />
      </div>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 tws-elevated-card">
        <div className="flex flex-col items-center text-center mb-6">
          {tenant.branding.logoUrl ? (
            <TwsLogo
              logoUrl={tenant.branding.logoUrl}
              brandName={tenant.branding.brandName}
              size="lg"
              className="mb-4"
            />
          ) : showTwsLogo ? (
            <TwsLogo brandName="TWS Forms" size="lg" className="mb-4" />
          ) : (
            <div
              className="h-12 w-12 rounded-xl flex items-center justify-center text-white mb-3 shadow-md overflow-hidden"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              <FileText className="h-6 w-6" />
            </div>
          )}

          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {tenant.branding.brandName}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {tenant.scopeType === "AGENCY"
              ? "Sign in to your white-label form builder portal"
              : "Sign in to TWS Forms"}
          </p>
        </div>

        {query.error ? (
          <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
            {query.error}
          </div>
        ) : null}

        {agencyPortalUrl ? (
          <div className="mb-4">
            <a
              href={`${agencyPortalUrl}/api/auth/sso-launch?product=tws-form-system`}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs transition"
            >
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              Sign in with TWS Agency Portal SSO
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
            <div className="my-3 text-center text-xs text-slate-400">or use workspace login</div>
          </div>
        ) : null}

        <LoginForm brandName={tenant.branding.brandName} />

        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center space-y-2">
          <LegalFooterLinks />
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Resolved host: <span className="font-mono">{tenant.resolvedHost}</span>
          </p>
          {showPoweredBy ? (
            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
              <span>Powered by</span>
              <TwsLogo size="sm" className="h-5 px-1.5 py-0.5 rounded-md" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
