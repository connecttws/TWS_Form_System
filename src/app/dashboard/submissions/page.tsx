import { DashboardShell } from "@/components/DashboardShell";
import { SubmissionsConsoleClient } from "@/components/dashboard/SubmissionsConsoleClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { querySerializedSubmissions } from "@/lib/submissions-query";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function DashboardSubmissionsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const where = buildFormScopeFilter(session);

  const [serialized, forms] = await Promise.all([
    querySerializedSubmissions({ where, take: 100 }),
    prisma.form.findMany({
      where,
      select: { id: true, title: true, slug: true },
      orderBy: { title: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Search, inspect, and export collected form submissions"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <SubmissionsConsoleClient initialResponses={serialized} forms={forms} />
    </DashboardShell>
  );
}
