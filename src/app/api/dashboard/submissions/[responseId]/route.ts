import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { ensureFormCrmIntegrationSchema } from "@/lib/crm-tokens";
import { prisma } from "@/lib/db";
import { assertCanAccessFormResponse, ROLE_GROUPS } from "@/lib/tenant-scope";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ responseId: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    await ensureFormCrmIntegrationSchema();
    const { responseId } = await context.params;

    const existing = await prisma.formResponse.findUnique({
      where: { id: responseId },
      select: { id: true, formId: true, accountId: true, agencyId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }
    assertCanAccessFormResponse(session, existing);

    await prisma.$transaction(async (tx) => {
      await tx.formResponse.delete({ where: { id: existing.id } });
      await tx.form.updateMany({
        where: { id: existing.formId, submissionCount: { gt: 0 } },
        data: { submissionCount: { decrement: 1 } },
      });
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: existing.agencyId,
      accountId: existing.accountId,
      action: "FORM_RESPONSE_DELETED",
      metadata: { responseId: existing.id, formId: existing.formId },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
