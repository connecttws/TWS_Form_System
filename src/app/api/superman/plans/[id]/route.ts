import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { updatePlanSchema } from "@/lib/superman-validators";
import { ROLE_GROUPS } from "@/lib/tenant-scope";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid plan update" },
        { status: 400 }
      );
    }

    const existing = await prisma.plan.findFirst({
      where: { id, agencyId: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Platform plan not found." }, { status: 404 });
    }

    const input = parsed.data;
    const currentLimits =
      existing.limitsJson && typeof existing.limitsJson === "object"
        ? (existing.limitsJson as Record<string, unknown>)
        : {};

    const updated = await prisma.plan.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.priceMonthlyCents !== undefined
          ? { priceMonthlyCents: input.priceMonthlyCents }
          : {}),
        ...(input.currency ? { currency: input.currency.toUpperCase() } : {}),
        ...(input.allowsFullWhitelabel !== undefined
          ? { allowsFullWhitelabel: input.allowsFullWhitelabel }
          : {}),
        ...(input.limitsJson
          ? {
              limitsJson: { ...currentLimits, ...input.limitsJson } as Prisma.InputJsonValue,
            }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "PLATFORM_PLAN_UPDATED",
      metadata: { planId: updated.id, isActive: updated.isActive },
    });

    return NextResponse.json({ plan: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
