import { DashboardShell } from "@/components/DashboardShell";
import {
  FormIntegrationsClient,
  type CustomerIntegrationRow,
} from "@/components/dashboard/FormIntegrationsClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function DashboardIntegrationsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const where = buildFormScopeFilter(session);

  const [integrations, forms] = await Promise.all([
    prisma.formIntegration.findMany({
      where: { accountId: session.accountId ?? "__none__" },
      include: { form: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.form.findMany({
      where,
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Connect webhooks, email alerts, and TWS WhatsApp Connect"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <FormIntegrationsClient
        initialIntegrations={integrations as unknown as CustomerIntegrationRow[]}
        forms={forms}
      />
    </DashboardShell>
  );
}
