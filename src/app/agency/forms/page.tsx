import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";
import { buildFormScopeFilter } from "@/lib/tenant-scope";

export default async function AgencyFormsPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();
  const formWhere = buildFormScopeFilter(session);

  const forms = await prisma.form.findMany({
    where: formWhere,
    include: {
      account: { select: { name: true, slug: true } },
      template: { select: { title: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="All forms created by your agency customers"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Customer Forms</h2>
          <p className="text-sm text-slate-500">
            Visibility across all forms built inside your agency&apos;s customer workspaces.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {forms.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No forms created by your customers yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Form Title</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Template Source</th>
                    <th className="px-4 py-3">Views / Responses</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {forms.map((form) => (
                    <tr key={form.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{form.title}</p>
                        <p className="text-xs font-mono text-slate-500">
                          /f/{form.account.slug}/{form.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{form.account.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {form.template?.title ?? "Blank Form"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {form.viewCount} views &bull; {form.submissionCount} responses
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {form.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
