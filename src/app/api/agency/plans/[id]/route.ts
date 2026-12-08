import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import {
  updateAgencyCustomerPlanSchema,
  validateCustomerPriceAgainstCommercialRules,
  type AgencyCommercialRules,
} from "@/lib/agency-validators";
import { ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.AGENCY);
    if (!session.agencyId) {
      throw new TenantAuthorizationError("Agency binding missing.", 403);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateAgencyCustomerPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid plan update" },
        { status: 400 }
      );
    }

    const [agency, existing] = await Promise.all([
      prisma.agency.findUnique({ where: { id: session.agencyId } }),
      prisma.plan.findFirst({
        where: { id, agencyId: session.agencyId, scope: "AGENCY_CUSTOMER" },
      }),
    ]);

    if (!agency || !existing) {
      return NextResponse.json({ error: "Customer plan not found." }, { status: 404 });
    }

    const input = parsed.data;
    if (input.priceMonthlyCents !== undefined) {
      const priceCheck = validateCustomerPriceAgainstCommercialRules(
        input.priceMonthlyCents,
        agency.commercialRulesJson as AgencyCommercialRules
      );
      if (!priceCheck.ok) {
        return NextResponse.json({ error: priceCheck.error }, { status: 400 });
      }
    }

    const currentLimits =
      existing.limitsJson && typeof existing.limitsJson === "object"
        ? (existing.limitsJson as Record<string, unknown>)
        : {};

    const updated = await prisma.plan.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.priceMonthlyCents !== undefined
          ? { priceMonthlyCents: input.priceMonthlyCents }
          : {}),
        ...(input.currency ? { currency: input.currency.toUpperCase() } : {}),
        ...(input.limitsJson
          ? { limitsJson: { ...currentLimits, ...input.limitsJson } as Prisma.InputJsonValue }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: session.agencyId,
      action: "AGENCY_CUSTOMER_PLAN_UPDATED",
      metadata: { planId: updated.id, isActive: updated.isActive },
    });

    return NextResponse.json({ plan: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
