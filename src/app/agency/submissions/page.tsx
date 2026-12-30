import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { ensureFormCrmIntegrationSchema } from "@/lib/crm-tokens";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function AgencySubmissionsPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();
  const scopeWhere = buildFormScopeFilter(session);
  await ensureFormCrmIntegrationSchema();

  const responses = await prisma.formResponse.findMany({
    where: scopeWhere,
    include: {
      form: { select: { title: true, slug: true } },
      account: { select: { name: true } },
      answers: {
        take: 3,
        orderBy: { createdAt: "asc" },
        select: { blockLabelSnapshot: true, valueText: true },
      },
    },
    orderBy: { submittedAt: "desc" },
    take: 50,
  });

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="Recent form submissions across your agency customers"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Agency Submissions Feed</h2>
          <p className="text-sm text-slate-500">
            Latest responses collected across your agency&apos;s customer workspaces.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {responses.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No submissions received yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {responses.map((resp) => (
                <div key={resp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {resp.form.title}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        &bull; {resp.account.name}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {resp.answers
                        .map((a) => `${a.blockLabelSnapshot}: ${a.valueText ?? "—"}`)
                        .join(" | ") || resp.respondentEmail || "Submission recorded"}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 shrink-0">
                    {resp.totalScore !== null ? (
                      <span className="mr-2 rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                        Score: {resp.totalScore}
                      </span>
                    ) : null}
                    <span className="font-mono">
                      {resp.submittedAt.toISOString().slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
