import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { SubmissionsConsoleClient } from "@/components/dashboard/SubmissionsConsoleClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { querySerializedSubmissions } from "@/lib/submissions-query";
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

  const serialized = await querySerializedSubmissions({
    where: { formId: form.id },
    take: 100,
  });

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
