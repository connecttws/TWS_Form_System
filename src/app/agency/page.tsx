import Link from "next/link";
import { FileText, Globe, Inbox, Users } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildAccountScopeFilter, buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function AgencyOverviewPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();

  const accountWhere = buildAccountScopeFilter(session);
  const formWhere = buildFormScopeFilter(session);

  const [agency, customerCount, formCount, responseCount, customers] = await Promise.all([
    session.agencyId
      ? prisma.agency.findUnique({
          where: { id: session.agencyId },
          select: { name: true, slug: true, customDomain: true, domainVerified: true, whitelabelMode: true },
        })
      : null,
    prisma.account.count({ where: accountWhere }),
    prisma.form.count({ where: formWhere }),
    prisma.formResponse.count({ where: formWhere }),
    prisma.account.findMany({
      where: accountWhere,
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { forms: true, formResponses: true } } },
    }),
  ]);

  const metrics = [
    { label: "Agency Customers", value: customerCount, icon: Users },
    { label: "Customer Forms", value: formCount, icon: FileText },
    { label: "Total Submissions", value: responseCount, icon: Inbox },
    {
      label: "White-Label Mode",
      value: agency?.whitelabelMode === "FULL" ? "Full" : "Powered by TWS",
      icon: Globe,
    },
  ];

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle={agency ? `${agency.name} — White-label reseller portal` : "Agency workspace"}
      navItems={AGENCY_NAV_ITEMS}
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

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Your Agency Customers</h2>
              <p className="text-xs text-slate-500">
                Isolated customer workspaces managed under your agency
              </p>
            </div>
            <Link
              href="/agency/customers"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Manage Customers
            </Link>
          </div>

          {customers.length === 0 ? (
            <p className="text-sm text-slate-500">No customers onboarded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {customers.map((acc) => (
                <div key={acc.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{acc.name}</p>
                    <p className="text-xs text-slate-500">{acc.ownerEmail}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span>{acc._count.forms} forms</span>
                    <span>{acc._count.formResponses} responses</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                      {acc.status}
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
