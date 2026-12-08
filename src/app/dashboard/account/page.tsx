import { DashboardShell } from "@/components/DashboardShell";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function DashboardAccountPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();

  const account = session.accountId
    ? await prisma.account.findUnique({
        where: { id: session.accountId },
        include: {
          plan: true,
          agency: { select: { name: true, slug: true } },
          _count: { select: { forms: true, formResponses: true } },
        },
      })
    : null;

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Subscription plan, usage quotas, and account ownership"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      {account ? (
        <div className="space-y-6 max-w-3xl">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Account Overview</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Workspace Name</p>
                <p className="font-semibold text-slate-900">{account.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Workspace Slug</p>
                <p className="font-mono text-slate-900">{account.slug}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Owner Email</p>
                <p className="text-slate-900">{account.ownerEmail}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Account Provider</p>
                <p className="text-slate-900">
                  {account.agency ? `${account.agency.name} (White-Label Partner)` : "Direct TWS Forms"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Subscription &amp; Usage</h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {account.subscriptionStatus}
              </span>
            </div>
            <p className="text-sm text-slate-700">
              Current Plan:{" "}
              <strong>
                {account.plan
                  ? `${account.plan.name} (${formatMoney(account.plan.priceMonthlyCents, account.plan.currency)}/mo)`
                  : "Standard Workspace"}
              </strong>
            </p>
            <p className="text-xs text-slate-500">
              Active forms: <strong>{account._count.forms}</strong> &bull; Total responses:{" "}
              <strong>{account._count.formResponses}</strong>
            </p>
            {account.plan ? (
              <p className="text-xs font-mono text-slate-500 bg-slate-50 rounded-lg p-3 border border-slate-100">
                Plan Limits: {JSON.stringify(account.plan.limitsJson)}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Account details unavailable.</p>
      )}
    </DashboardShell>
  );
}
