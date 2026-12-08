import { DashboardShell } from "@/components/DashboardShell";
import { AgenciesManager, type AgencyRow } from "@/components/superman/AgenciesManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManAgenciesPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [agencies, agencyPlans] = await Promise.all([
    prisma.agency.findMany({
      include: {
        plan: {
          select: {
            id: true,
            name: true,
            priceMonthlyCents: true,
            currency: true,
            allowsFullWhitelabel: true,
          },
        },
        users: {
          where: { role: "AGENCY_ADMIN" },
          select: { id: true, name: true, email: true },
          take: 1,
        },
        _count: { select: { accounts: true, forms: true, formResponses: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.plan.findMany({
      where: { scope: "PLATFORM_AGENCY", agencyId: null, isActive: true },
      select: {
        id: true,
        name: true,
        scope: true,
        priceMonthlyCents: true,
        currency: true,
        allowsFullWhitelabel: true,
      },
      orderBy: { priceMonthlyCents: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="White-label agency provisioning and tenant controls"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <AgenciesManager
        initialAgencies={agencies as AgencyRow[]}
        agencyPlans={agencyPlans}
      />
    </DashboardShell>
  );
}
