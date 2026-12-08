import { DashboardShell } from "@/components/DashboardShell";
import {
  WhiteLabelManager,
  type WhiteLabelAgencyRow,
} from "@/components/superman/WhiteLabelManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SUPERMAN_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function SuperManWhiteLabelPage() {
  const session = await requirePageSession(["SUPER_ADMIN"]);
  const tenant = await getRequestTenant();

  const agencies = await prisma.agency.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      whitelabelMode: true,
      customDomain: true,
      domainVerified: true,
      brandingJson: true,
      plan: { select: { name: true, allowsFullWhitelabel: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rootDomain = process.env.PLATFORM_ROOT_DOMAIN ?? "twsforms.com";

  return (
    <DashboardShell
      portalTitle="SuperMan Admin"
      portalSubtitle="Agency custom domains, DNS verification, and branding modes"
      navItems={SUPERMAN_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      <WhiteLabelManager
        initialAgencies={agencies as unknown as WhiteLabelAgencyRow[]}
        rootDomain={rootDomain}
      />
    </DashboardShell>
  );
}
