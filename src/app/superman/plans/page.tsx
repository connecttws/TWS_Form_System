import { DashboardShell } from "@/components/DashboardShell";
import { PlansManager, type PlatformPlanRow } from "@/components/superman/PlansManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManPlansPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [plans, activeAgencyMrr, activeDirectMrr] = await Promise.all([
    prisma.plan.findMany({
      where: {
        scope: { in: ["PLATFORM_AGENCY", "PLATFORM_DIRECT"] },
        agencyId: null,
      },
      include: { _count: { select: { agencies: true, accounts: true } } },
      orderBy: [{ scope: "asc" }, { priceMonthlyCents: "asc" }],
    }),
    prisma.agency.findMany({
      where: { status: "ACTIVE", planId: { not: null } },
      select: { name: true, plan: { select: { name: true, priceMonthlyCents: true, currency: true } } },
    }),
    prisma.account.findMany({
      where: { agencyId: null, status: "ACTIVE", planId: { not: null } },
      select: { name: true, plan: { select: { name: true, priceMonthlyCents: true, currency: true } } },
    }),
  ]);

  const totalAgencyMrrCents = activeAgencyMrr.reduce(
    (sum, a) => sum + (a.plan?.priceMonthlyCents ?? 0),
    0
  );
  const totalDirectMrrCents = activeDirectMrr.reduce(
    (sum, c) => sum + (c.plan?.priceMonthlyCents ?? 0),
    0
  );

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Platform subscription plans, limits, and recurring billing ledger"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Estimated Agency MRR</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatMoney(totalAgencyMrrCents)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Estimated Direct MRR</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatMoney(totalDirectMrrCents)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Total Platform MRR</p>
            <p className="mt-2 text-2xl font-bold text-indigo-600">
              {formatMoney(totalAgencyMrrCents + totalDirectMrrCents)}
            </p>
          </div>
        </div>

        <PlansManager initialPlans={plans as unknown as PlatformPlanRow[]} />
      </div>
    </DashboardShell>
  );
}
