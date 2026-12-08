import { DashboardShell } from "@/components/DashboardShell";
import {
  DirectUsersManager,
  type DirectCustomerRow,
} from "@/components/superman/DirectUsersManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManDirectUsersPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [customers, directPlans] = await Promise.all([
    prisma.account.findMany({
      where: { agencyId: null },
      include: {
        plan: {
          select: { id: true, name: true, priceMonthlyCents: true, currency: true },
        },
        users: {
          where: { role: "CUSTOMER_ADMIN" },
          select: { id: true, name: true, email: true },
          take: 1,
        },
        _count: { select: { forms: true, formResponses: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.plan.findMany({
      where: { scope: "PLATFORM_DIRECT", agencyId: null, isActive: true },
      select: { id: true, name: true, priceMonthlyCents: true, currency: true },
      orderBy: { priceMonthlyCents: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Direct customer workspaces registered on TWS Forms"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <DirectUsersManager
        initialCustomers={customers as DirectCustomerRow[]}
        directPlans={directPlans}
      />
    </DashboardShell>
  );
}
