import { DashboardShell } from "@/components/DashboardShell";
import {
  SubmissionsConsoleClient,
  type SubmissionRowItem,
} from "@/components/dashboard/SubmissionsConsoleClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function DashboardSubmissionsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const where = buildFormScopeFilter(session);

  const [responses, forms] = await Promise.all([
    prisma.formResponse.findMany({
      where,
      include: {
        form: { select: { id: true, title: true, slug: true } },
        answers: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            blockId: true,
            blockLabelSnapshot: true,
            blockTypeSnapshot: true,
            valueText: true,
            fileUrl: true,
          },
        },
      },
      orderBy: { submittedAt: "desc" },
      take: 100,
    }),
    prisma.form.findMany({
      where,
      select: { id: true, title: true, slug: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const serialized: SubmissionRowItem[] = responses.map((r) => ({
    id: r.id,
    formId: r.formId,
    respondentEmail: r.respondentEmail,
    totalScore: r.totalScore,
    submittedAt: r.submittedAt.toISOString(),
    form: r.form,
    answers: r.answers.map((a) => ({
      ...a,
      blockTypeSnapshot: String(a.blockTypeSnapshot),
    })),
  }));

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
