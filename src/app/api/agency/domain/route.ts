import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { cacheDelete } from "@/lib/cache";
import { prisma } from "@/lib/db";
import { updateAgencyDomainSchema } from "@/lib/agency-validators";
import { ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.AGENCY);
    if (!session.agencyId) {
      throw new TenantAuthorizationError("Agency binding missing.", 403);
    }

    const body = await request.json();
    const parsed = updateAgencyDomainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid custom domain" },
        { status: 400 }
      );
    }

    const existing = await prisma.agency.findUnique({ where: { id: session.agencyId } });
    if (!existing) {
      return NextResponse.json({ error: "Agency not found." }, { status: 404 });
    }

    const nextDomain = parsed.data.customDomain ? parsed.data.customDomain.trim().toLowerCase() : null;
    if (nextDomain && nextDomain !== existing.customDomain) {
      const conflict = await prisma.agency.findUnique({ where: { customDomain: nextDomain } });
      if (conflict) {
        return NextResponse.json({ error: "Domain is already claimed by another agency." }, { status: 409 });
      }
    }

    const updated = await prisma.agency.update({
      where: { id: existing.id },
      data: {
        customDomain: nextDomain,
        domainVerified: nextDomain === existing.customDomain ? existing.domainVerified : false,
      },
    });

    await Promise.all([
      existing.customDomain ? cacheDelete(`tenant:host:${existing.customDomain}`) : Promise.resolve(),
      updated.customDomain ? cacheDelete(`tenant:host:${updated.customDomain}`) : Promise.resolve(),
    ]);

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: existing.id,
      action: "AGENCY_DOMAIN_UPDATED",
      metadata: { customDomain: updated.customDomain },
    });

    return NextResponse.json({ agency: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
