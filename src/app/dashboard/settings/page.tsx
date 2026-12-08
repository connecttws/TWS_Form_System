import { DashboardShell } from "@/components/DashboardShell";
import { WorkspaceSettingsClient } from "@/components/dashboard/WorkspaceSettingsClient";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CUSTOMER_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function DashboardSettingsPage() {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const tenant = await getRequestTenant();

  const account = session.accountId
    ? await prisma.account.findUnique({ where: { id: session.accountId } })
    : null;

  const prefs =
    account?.notificationPrefsJson && typeof account.notificationPrefsJson === "object"
      ? (account.notificationPrefsJson as {
          notifyOnSubmission?: boolean;
          notificationEmail?: string | null;
        })
      : {};

  return (
    <DashboardShell
      portalTitle="Individual Admin"
      portalSubtitle="Workspace identity, timezone, and email notification preferences"
      navItems={CUSTOMER_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      {account ? (
        <WorkspaceSettingsClient
          initialName={account.name}
          initialTimezone={account.timezone}
          initialNotifyOnSubmission={prefs.notifyOnSubmission ?? true}
          initialNotificationEmail={prefs.notificationEmail ?? account.ownerEmail}
        />
      ) : (
        <p className="text-sm text-slate-500">Workspace not found.</p>
      )}
    </DashboardShell>
  );
}
