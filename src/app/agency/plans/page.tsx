import { DashboardShell } from "@/components/DashboardShell";
import { AgencyPlansManager, type AgencyPlanRow } from "@/components/agency/AgencyPlansManager";
import type { AgencyCommercialRules } from "@/lib/agency-validators";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function AgencyPlansPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();

  const [agency, plans, activeAccounts] = await Promise.all([
    session.agencyId
      ? prisma.agency.findUnique({
          where: { id: session.agencyId },
          select: { commercialRulesJson: true },
        })
      : null,
    prisma.plan.findMany({
      where: { scope: "AGENCY_CUSTOMER", agencyId: session.agencyId ?? "__none__" },
      include: { _count: { select: { accounts: true } } },
      orderBy: { priceMonthlyCents: "asc" },
    }),
    prisma.account.findMany({
      where: { agencyId: session.agencyId ?? "__none__", status: "ACTIVE", planId: { not: null } },
      select: { plan: { select: { priceMonthlyCents: true } } },
    }),
  ]);

  const estimatedMrrCents = activeAccounts.reduce(
    (sum, a) => sum + (a.plan?.priceMonthlyCents ?? 0),
    0
  );

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="Reseller pricing tiers and customer billing overview"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Active Billed Customers</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{activeAccounts.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Estimated Agency Customer MRR</p>
            <p className="mt-2 text-2xl font-bold text-indigo-600">
              {formatMoney(estimatedMrrCents)}
            </p>
          </div>
        </div>

        <AgencyPlansManager
          initialPlans={plans as unknown as AgencyPlanRow[]}
          commercialRules={(agency?.commercialRulesJson ?? {}) as AgencyCommercialRules}
        />
      </div>
    </DashboardShell>
  );
}
