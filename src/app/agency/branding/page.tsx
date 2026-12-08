import { DashboardShell } from "@/components/DashboardShell";
import { BrandingDomainManager } from "@/components/agency/BrandingDomainManager";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AGENCY_NAV_ITEMS } from "@/lib/nav-items";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function AgencyBrandingPage() {
  const session = await requirePageSession(["AGENCY_ADMIN", "AGENCY_STAFF"]);
  const tenant = await getRequestTenant();

  const agency = session.agencyId
    ? await prisma.agency.findUnique({
        where: { id: session.agencyId },
        select: {
          slug: true,
          whitelabelMode: true,
          customDomain: true,
          domainVerified: true,
          brandingJson: true,
        },
      })
    : null;

  const rootDomain = process.env.PLATFORM_ROOT_DOMAIN ?? "twsforms.com";

  return (
    <DashboardShell
      portalTitle="Agency Admin"
      portalSubtitle="White-label branding, colors, emails, and custom domain"
      navItems={AGENCY_NAV_ITEMS}
      session={session}
      tenant={tenant}
    >
      {agency ? (
        <BrandingDomainManager
          initialAgency={{
            slug: agency.slug,
            whitelabelMode: agency.whitelabelMode,
            customDomain: agency.customDomain,
            domainVerified: agency.domainVerified,
            brandingJson: (agency.brandingJson ?? {}) as Record<string, string>,
          }}
          rootDomain={rootDomain}
        />
      ) : (
        <p className="text-sm text-slate-500">Agency profile not found.</p>
      )}
    </DashboardShell>
  );
}
