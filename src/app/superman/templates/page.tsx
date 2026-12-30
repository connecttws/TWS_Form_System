import { DashboardShell } from "@/components/DashboardShell";
import {
  TemplatesLibraryManager,
  type MasterTemplateRow,
} from "@/components/superman/TemplatesLibraryManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { ensureCatalogTemplatesSynced } from "@/lib/templates-sync";

export default async function SuperManTemplatesPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  await ensureCatalogTemplatesSynced();

  const templates = await prisma.formTemplate.findMany({
    include: { _count: { select: { forms: true } } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Master form templates available across agencies and direct users"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <TemplatesLibraryManager initialTemplates={templates as unknown as MasterTemplateRow[]} />
    </DashboardShell>
  );
}
