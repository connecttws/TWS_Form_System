import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { updateAccountSettingsSchema } from "@/lib/customer-validators";
import { prisma } from "@/lib/db";
import { ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    if (!session.accountId) {
      throw new TenantAuthorizationError("Customer account binding missing.", 403);
    }

    const body = await request.json();
    const parsed = updateAccountSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workspace settings" },
        { status: 400 }
      );
    }

    const updated = await prisma.account.update({
      where: { id: session.accountId },
      data: {
        name: parsed.data.name,
        timezone: parsed.data.timezone,
        notificationPrefsJson: {
          notifyOnSubmission: parsed.data.notifyOnSubmission,
          notificationEmail: parsed.data.notificationEmail || null,
        } as Prisma.InputJsonValue,
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: updated.agencyId,
      accountId: updated.id,
      action: "WORKSPACE_SETTINGS_UPDATED",
      metadata: { name: updated.name, timezone: updated.timezone },
    });

    return NextResponse.json({ account: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
