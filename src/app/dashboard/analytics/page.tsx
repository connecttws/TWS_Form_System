import { BarChart3, Eye, FileText, Inbox } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function DashboardAnalyticsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const where = buildFormScopeFilter(session);

  const forms = await prisma.form.findMany({
    where,
    orderBy: { submissionCount: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      viewCount: true,
      submissionCount: true,
    },
  });

  const totalViews = forms.reduce((acc, f) => acc + f.viewCount, 0);
  const totalSubmissions = forms.reduce((acc, f) => acc + f.submissionCount, 0);
  const convRate = totalViews > 0 ? ((totalSubmissions / totalViews) * 100).toFixed(1) : "0.0";

  const kpis = [
    { label: "Total Forms", value: forms.length, icon: FileText },
    { label: "Total Views", value: totalViews, icon: Eye },
    { label: "Total Submissions", value: totalSubmissions, icon: Inbox },
    { label: "Conversion Rate", value: `${convRate}%`, icon: BarChart3 },
  ];

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Form conversion and submission metrics"
      navItems={CUSTOMER_NAV_ITEMS}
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
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Performance by Form</h2>
          {forms.length === 0 ? (
            <p className="text-sm text-slate-500">No forms yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {forms.map((form) => {
                const rate =
                  form.viewCount > 0
                    ? ((form.submissionCount / form.viewCount) * 100).toFixed(1)
                    : "0.0";
                return (
                  <div key={form.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900">{form.title}</p>
                      <p className="text-xs text-slate-500">{form.status}</p>
                    </div>
                    <div className="text-xs text-slate-600 space-x-4">
                      <span>{form.viewCount} views</span>
                      <span>{form.submissionCount} responses</span>
                      <span className="font-semibold text-indigo-600">{rate}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
