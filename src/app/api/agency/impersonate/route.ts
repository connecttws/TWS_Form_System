import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  assertCanAccessAccount,
  getDashboardPathForRole,
  ROLE_GROUPS,
  TenantAuthorizationError,
} from "@/lib/tenant-scope";
import type { UserRole } from "@/types/tenant";

const schema = z.object({
  accountId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.AGENCY);
    if (!session.agencyId) {
      throw new TenantAuthorizationError("Agency binding missing.", 403);
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid customer accountId." }, { status: 400 });
    }

    const targetAccount = await prisma.account.findUnique({
      where: { id: parsed.data.accountId },
    });
    if (!targetAccount) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }
    assertCanAccessAccount(session, targetAccount);

    const targetUser = await prisma.user.findFirst({
      where: {
        accountId: targetAccount.id,
        agencyId: session.agencyId,
        role: "CUSTOMER_ADMIN",
        isActive: true,
      },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "No active customer admin user found." }, { status: 404 });
    }

    const role = targetUser.role as UserRole;
    await setSessionCookie({
      userId: targetUser.id,
      email: targetUser.email,
      name: targetUser.name,
      role,
      agencyId: targetUser.agencyId,
      accountId: targetUser.accountId,
      impersonatedBy: session.impersonatedBy ?? session.userId,
    });

    await recordAuditLog({
      actorUserId: targetUser.id,
      impersonatedBy: session.impersonatedBy ?? session.userId,
      agencyId: session.agencyId,
      accountId: targetAccount.id,
      action: "AGENCY_IMPERSONATION_STARTED",
      metadata: { targetEmail: targetUser.email },
    });

    return NextResponse.json({ redirectTo: getDashboardPathForRole(role) });
  } catch (error) {
    return handleApiError(error);
  }
}
