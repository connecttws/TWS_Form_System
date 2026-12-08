import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import {
  SubmissionsConsoleClient,
  type SubmissionRowItem,
} from "@/components/dashboard/SubmissionsConsoleClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { assertCanAccessForm } from "@/lib/tenant-scope";

export default async function FormSubmissionsDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const { id } = await context.params;

  const form = await prisma.form.findUnique({
    where: { id },
    select: { id: true, title: true, slug: true, accountId: true, agencyId: true },
  });
  if (!form) {
    notFound();
  }
  assertCanAccessForm(session, form);

  const responses = await prisma.formResponse.findMany({
    where: { formId: form.id },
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
  });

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
      portalTitle="Form Submissions"
      portalSubtitle={`${form.title} — Responses & CSV export`}
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <Link
            href="/dashboard/forms"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My Forms
          </Link>
          <Link
            href={`/dashboard/forms/${form.id}/builder`}
            className="text-indigo-600 hover:underline"
          >
            Open in Builder
          </Link>
        </div>

        <SubmissionsConsoleClient
          initialResponses={serialized}
          forms={[{ id: form.id, title: form.title, slug: form.slug }]}
          lockedFormId={form.id}
        />
      </div>
    </DashboardShell>
  );
}
