import Link from "next/link";
import { Eye, FileText, Inbox, LayoutTemplate } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function CustomerOverviewPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();
  const formWhere = buildFormScopeFilter(session);

  const [forms, templateCount, recentTemplates] = await Promise.all([
    prisma.form.findMany({
      where: formWhere,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        viewCount: true,
        submissionCount: true,
        updatedAt: true,
      },
    }),
    prisma.formTemplate.count({ where: { isActive: true } }),
    prisma.formTemplate.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 4,
      select: { id: true, title: true, category: true, description: true },
    }),
  ]);

  const totalViews = forms.reduce((acc, f) => acc + f.viewCount, 0);
  const totalSubmissions = forms.reduce((acc, f) => acc + f.submissionCount, 0);

  const metrics = [
    { label: "My Forms", value: forms.length, icon: FileText },
    { label: "Total Form Views", value: totalViews, icon: Eye },
    { label: "Total Submissions", value: totalSubmissions, icon: Inbox },
    { label: "Ready Templates", value: templateCount, icon: LayoutTemplate },
  ];

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Create forms from templates, customize blocks, publish & collect responses"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div
                key={metric.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">{metric.label}</span>
                  <Icon className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">{metric.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">Your Recent Forms</h2>
              <Link
                href="/dashboard/forms"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                View all forms
              </Link>
            </div>

            {forms.length === 0 ? (
              <p className="text-sm text-slate-500">
                No forms yet. Start from one of the 10 ready-made templates!
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {forms.slice(0, 5).map((form) => (
                  <div key={form.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{form.title}</p>
                      <p className="text-xs text-slate-500 font-mono">/{form.slug}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-600">
                      <span>{form.submissionCount} responses</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                        {form.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">Quick-Start Templates</h2>
              <Link
                href="/dashboard/templates"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Browse all {templateCount} templates
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recentTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                      {tpl.category}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{tpl.title}</p>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{tpl.description}</p>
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
