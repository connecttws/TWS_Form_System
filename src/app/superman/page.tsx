import Link from "next/link";
import { Building2, FileText, Inbox, LayoutTemplate, Users } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManOverviewPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const [agencyCount, directCustomerCount, templateCount, formCount, responseCount, recentAgencies] =
    await Promise.all([
      prisma.agency.count(),
      prisma.account.count({ where: { agencyId: null } }),
      prisma.formTemplate.count({ where: { isActive: true } }),
      prisma.form.count(),
      prisma.formResponse.count(),
      prisma.agency.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { accounts: true, forms: true } },
        },
      }),
    ]);

  const metrics = [
    { label: "White-Label Agencies", value: agencyCount, icon: Building2 },
    { label: "Direct Customers", value: directCustomerCount, icon: Users },
    { label: "Active Templates", value: templateCount, icon: LayoutTemplate },
    { label: "Total Forms", value: formCount, icon: FileText },
    { label: "Total Submissions", value: responseCount, icon: Inbox },
  ];

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Platform ownership, agencies, templates, and commercial controls"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Agencies on Platform</h2>
              <p className="text-xs text-slate-500">
                Recent white-label resellers and their active customer workspaces
              </p>
            </div>
            <Link
              href="/superman/agencies"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Manage Agencies
            </Link>
          </div>

          {recentAgencies.length === 0 ? (
            <p className="text-sm text-slate-500">No agencies created yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentAgencies.map((agency) => (
                <div key={agency.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{agency.name}</p>
                    <p className="text-xs text-slate-500">
                      Slug: <span className="font-mono">{agency.slug}</span> &bull; Mode:{" "}
                      {agency.whitelabelMode}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span>{agency._count.accounts} customers</span>
                    <span>{agency._count.forms} forms</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                      {agency.status}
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
