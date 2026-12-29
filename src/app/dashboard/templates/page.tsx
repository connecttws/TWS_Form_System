import { DashboardShell } from "@/components/DashboardShell";
import {
  TemplatesGalleryClient,
  type GalleryTemplate,
} from "@/components/dashboard/TemplatesGalleryClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { ensureCatalogTemplatesSynced } from "@/lib/templates-sync";

export default async function DashboardTemplatesPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();

  await ensureCatalogTemplatesSynced();

  const templates = await prisma.formTemplate.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle={`Select from ${templates.length} ready-made editable form templates`}
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <TemplatesGalleryClient templates={templates as unknown as GalleryTemplate[]} />
    </DashboardShell>
  );
}
