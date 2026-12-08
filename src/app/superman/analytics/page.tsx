import { BarChart3, Eye, FileCheck2, Inbox, Layers } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManAnalyticsPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [formAgg, publishedFormsCount, draftFormsCount, templates, topAccounts] = await Promise.all([
    prisma.form.aggregate({
      _sum: { viewCount: true, submissionCount: true },
      _count: { id: true },
    }),
    prisma.form.count({ where: { status: "PUBLISHED" } }),
    prisma.form.count({ where: { status: "DRAFT" } }),
    prisma.formTemplate.findMany({
      include: { _count: { select: { forms: true } } },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.account.findMany({
      take: 8,
      orderBy: { formResponses: { _count: "desc" } },
      select: {
        id: true,
        name: true,
        agency: { select: { name: true } },
        _count: { select: { forms: true, formResponses: true } },
      },
    }),
  ]);

  const totalViews = formAgg._sum.viewCount ?? 0;
  const totalSubmissions = formAgg._sum.submissionCount ?? 0;
  const conversionRate =
    totalViews > 0 ? ((totalSubmissions / totalViews) * 100).toFixed(1) : "0.0";

  const kpis = [
    { label: "Total Forms", value: formAgg._count.id, icon: Layers },
    { label: "Published Forms", value: publishedFormsCount, icon: FileCheck2 },
    { label: "Total Form Views", value: totalViews, icon: Eye },
    { label: "Total Submissions", value: totalSubmissions, icon: Inbox },
    { label: "Avg Conversion Rate", value: `${conversionRate}%`, icon: BarChart3 },
  ];

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Platform-wide form adoption, conversion, and workspace activity"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Template Adoption</h2>
            <p className="text-xs text-slate-500 mb-4">
              Draft forms: {draftFormsCount} &bull; Published forms: {publishedFormsCount}
            </p>
            <div className="divide-y divide-slate-100">
              {templates.map((tpl) => (
                <div key={tpl.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{tpl.title}</p>
                    <p className="text-xs text-slate-500">{tpl.category}</p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {tpl._count.forms} clones
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Top Active Workspaces</h2>
            <p className="text-xs text-slate-500 mb-4">
              Ranked by total form submissions collected
            </p>
            <div className="divide-y divide-slate-100">
              {topAccounts.map((acc) => (
                <div key={acc.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{acc.name}</p>
                    <p className="text-xs text-slate-500">
                      {acc.agency ? `Agency: ${acc.agency.name}` : "Direct Customer"}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <p className="font-semibold text-slate-900">
                      {acc._count.formResponses} responses
                    </p>
                    <p>{acc._count.forms} forms</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
