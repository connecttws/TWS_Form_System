import type { IntegrationProvider } from "@prisma/client";
import { DashboardShell } from "@/components/DashboardShell";
import {
  IntegrationsManager,
  type PlatformIntegrationRow,
} from "@/components/superman/IntegrationsManager";
import { maskSecretValues } from "@/lib/audit";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

const DEFAULT_PROVIDERS: Array<{
  provider: IntegrationProvider;
  displayName: string;
  configJson: Record<string, string | boolean>;
}> = [
  {
    provider: "EMAIL_SMTP_RESEND",
    displayName: "Platform Email Delivery (Resend / SMTP)",
    configJson: { driver: "RESEND", defaultFromEmail: "notifications@twsforms.com" },
  },
  {
    provider: "FILE_STORAGE_S3",
    displayName: "Form Upload Storage (S3 / R2 / Local)",
    configJson: { driver: "LOCAL", bucket: "tws-forms-uploads", maxFileSizeMb: "25" },
  },
  {
    provider: "TWS_WHATSAPP_CONNECT",
    displayName: "TWS WhatsApp Connect Bridge",
    configJson: { baseUrl: "http://localhost:3001", dispatchSubmissionAlerts: false },
  },
  {
    provider: "BILLING_GATEWAY",
    displayName: "Platform Billing Gateway (Stripe / Razorpay)",
    configJson: { gateway: "RAZORPAY", mode: "TEST" },
  },
];

export default async function SuperManSettingsPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [existingIntegrations, auditLogs] = await Promise.all([
    prisma.platformIntegration.findMany({ orderBy: { provider: "asc" } }),
    prisma.auditLog.findMany({
      include: {
        actor: { select: { name: true, email: true } },
        impersonator: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const byProvider = new Map(existingIntegrations.map((i) => [i.provider, i]));
  const integrations: PlatformIntegrationRow[] = DEFAULT_PROVIDERS.map((def) => {
    const rec = byProvider.get(def.provider);
    return {
      provider: def.provider as PlatformIntegrationRow["provider"],
      displayName: rec?.displayName ?? def.displayName,
      isEnabled: rec?.isEnabled ?? false,
      configJson:
        ((rec?.configJson as Record<string, string | number | boolean>) ?? def.configJson),
      maskedSecrets: maskSecretValues(rec?.secretsJson),
    };
  });

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Platform integrations, storage, email settings, and audit logs"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-8">
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Platform Integrations</h2>
            <p className="text-sm text-slate-500">
              Configure email delivery, upload storage, billing gateway, and TWS WhatsApp Connect.
            </p>
          </div>
          <IntegrationsManager initialIntegrations={integrations} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Platform Audit Logs</h2>
            <p className="text-xs text-slate-500">
              Security trail for agency changes, template updates, and support impersonation.
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No audit events recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">{log.action}</p>
                    <p className="text-slate-500">
                      Actor: {log.actor.email}
                      {log.impersonator ? ` (Impersonated by ${log.impersonator.email})` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-slate-400">
                    {log.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
