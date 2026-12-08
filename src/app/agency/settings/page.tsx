import { DashboardShell } from "@/components/DashboardShell";
import type { AgencyCommercialRules } from "@/lib/agency-validators";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function AgencySettingsPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();

  const [agency, auditLogs] = await Promise.all([
    session.agencyId
      ? prisma.agency.findUnique({
          where: { id: session.agencyId },
          include: { plan: true },
        })
      : null,
    session.agencyId
      ? prisma.auditLog.findMany({
          where: { agencyId: session.agencyId },
          include: { actor: { select: { email: true } } },
          orderBy: { createdAt: "desc" },
          take: 15,
        })
      : [],
  ]);

  const rules = (agency?.commercialRulesJson ?? {}) as AgencyCommercialRules;

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="Agency plan, commercial guardrails, and activity history"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Commercial Entitlements</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
              <p className="text-slate-500">Subscribed Platform Plan</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {agency?.plan?.name ?? "Custom / Unassigned"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
              <p className="text-slate-500">Customer Price Floor</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {formatMoney(rules.minCustomerMonthlyPriceCents ?? 0)} / mo
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
              <p className="text-slate-500">Max Customers Allowed</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {rules.maxCustomers ?? "Unlimited"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent Agency Activity</h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No agency audit logs yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">{log.action}</p>
                    <p className="text-slate-500">Actor: {log.actor.email}</p>
                  </div>
                  <span className="font-mono text-slate-400">
                    {log.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
