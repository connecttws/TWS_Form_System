import { BarChart3, Eye, FileText, Inbox } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildAccountScopeFilter, buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function AgencyAnalyticsPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();
  const formWhere = buildFormScopeFilter(session);
  const accountWhere = buildAccountScopeFilter(session);

  const [formAgg, customerBreakdown] = await Promise.all([
    prisma.form.aggregate({
      where: formWhere,
      _sum: { viewCount: true, submissionCount: true },
      _count: { id: true },
    }),
    prisma.account.findMany({
      where: accountWhere,
      select: {
        id: true,
        name: true,
        status: true,
        _count: { select: { forms: true, formResponses: true } },
      },
      orderBy: { formResponses: { _count: "desc" } },
    }),
  ]);

  const views = formAgg._sum.viewCount ?? 0;
  const submissions = formAgg._sum.submissionCount ?? 0;
  const conv = views > 0 ? ((submissions / views) * 100).toFixed(1) : "0.0";

  const kpis = [
    { label: "Total Customer Forms", value: formAgg._count.id, icon: FileText },
    { label: "Total Form Views", value: views, icon: Eye },
    { label: "Total Submissions", value: submissions, icon: Inbox },
    { label: "Conversion Rate", value: `${conv}%`, icon: BarChart3 },
  ];

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="Agency-wide form views, submissions, and client performance"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">{kpi.label}</span>
                  <Icon className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">{kpi.value}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Customer Performance</h2>
          {customerBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500">No customers yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {customerBreakdown.map((acc) => (
                <div key={acc.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{acc.name}</p>
                    <p className="text-xs text-slate-500">{acc.status}</p>
                  </div>
                  <div className="text-xs text-slate-600 space-x-4">
                    <span>{acc._count.forms} forms</span>
                    <span className="font-semibold text-slate-900">
                      {acc._count.formResponses} responses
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
