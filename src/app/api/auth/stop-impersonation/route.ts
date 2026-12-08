import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { getCurrentSession, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDashboardPathForRole } from "@/lib/tenant-scope";
import type { UserRole } from "@/types/tenant";

export async function POST() {
  const session = await getCurrentSession();
  if (!session || !session.impersonatedBy) {
    return NextResponse.json({ error: "No active impersonation session." }, { status: 400 });
  }

  const originalActor = await prisma.user.findUnique({
    where: { id: session.impersonatedBy },
  });

  if (
    !originalActor ||
    !originalActor.isActive ||
    (originalActor.role !== "SUPER_ADMIN" && originalActor.role !== "AGENCY_ADMIN")
  ) {
    return NextResponse.json(
      { error: "Original administrator account unavailable." },
      { status: 403 }
    );
  }

  const role = originalActor.role as UserRole;
  await setSessionCookie({
    userId: originalActor.id,
    email: originalActor.email,
    name: originalActor.name,
    role,
    agencyId: originalActor.agencyId,
    accountId: originalActor.accountId,
    impersonatedBy: null,
  });

  await recordAuditLog({
    actorUserId: originalActor.id,
    impersonatedBy: originalActor.id,
    agencyId: session.agencyId,
    accountId: session.accountId,
    action: "IMPERSONATION_ENDED",
    metadata: { exitedEmail: session.email },
  });

  return NextResponse.json({ redirectTo: getDashboardPathForRole(role) });
}
