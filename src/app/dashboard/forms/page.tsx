import { DashboardShell } from "@/components/DashboardShell";
import { MyFormsManager, type CustomerFormRow } from "@/components/dashboard/MyFormsManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function DashboardFormsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const where = buildFormScopeFilter(session);

  const forms = await prisma.form.findMany({
    where,
    include: {
      account: { select: { slug: true } },
      template: { select: { id: true, title: true, category: true } },
      _count: { select: { blocks: true, responses: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const serialized: CustomerFormRow[] = forms.map((f) => ({
    id: f.id,
    title: f.title,
    slug: f.slug,
    description: f.description,
    status: f.status,
    viewCount: f.viewCount,
    submissionCount: f.submissionCount,
    updatedAt: f.updatedAt.toISOString(),
    account: f.account,
    template: f.template,
    _count: f._count,
  }));

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Create, customize, publish, and manage your forms"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <MyFormsManager initialForms={serialized} />
    </DashboardShell>
  );
}
