import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { updateAgencyCustomerSchema } from "@/lib/agency-validators";
import { assertCanAccessAccount, ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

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
    const parsed = updateAgencyCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer update" },
        { status: 400 }
      );
    }

    const target = await prisma.account.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }
    assertCanAccessAccount(session, target);

    const input = parsed.data;
    if (input.planId) {
      const plan = await prisma.plan.findFirst({
        where: { id: input.planId, scope: "AGENCY_CUSTOMER", agencyId: session.agencyId },
      });
      if (!plan) {
        return NextResponse.json(
          { error: "Selected plan does not belong to your agency." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.account.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.timezone ? { timezone: input.timezone } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.planId !== undefined ? { planId: input.planId } : {}),
        ...(input.subscriptionStatus ? { subscriptionStatus: input.subscriptionStatus } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: session.agencyId,
      accountId: updated.id,
      action: "AGENCY_CUSTOMER_UPDATED",
      metadata: { status: updated.status, planId: updated.planId },
    });

    return NextResponse.json({ account: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
