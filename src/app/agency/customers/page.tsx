import { DashboardShell } from "@/components/DashboardShell";
import {
  AgencyCustomersManager,
  type AgencyCustomerRow,
} from "@/components/agency/AgencyCustomersManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildAccountScopeFilter } from "@/lib/tenant-scope";

export default async function AgencyCustomersPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();
  const accountWhere = buildAccountScopeFilter(session);

  const [customers, plans] = await Promise.all([
    prisma.account.findMany({
      where: accountWhere,
      include: {
        plan: { select: { id: true, name: true, priceMonthlyCents: true, currency: true } },
        _count: { select: { forms: true, formResponses: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.plan.findMany({
      where: {
        scope: "AGENCY_CUSTOMER",
        agencyId: session.agencyId ?? "__none__",
        isActive: true,
      },
      select: { id: true, name: true, priceMonthlyCents: true, currency: true },
      orderBy: { priceMonthlyCents: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="Onboard and manage isolated customer accounts"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <AgencyCustomersManager
        initialCustomers={customers as AgencyCustomerRow[]}
        agencyPlans={plans}
      />
    </DashboardShell>
  );
}
