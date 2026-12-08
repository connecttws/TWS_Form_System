import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { createFormIntegrationSchema } from "@/lib/customer-validators";
import { prisma } from "@/lib/db";
import { assertCanAccessForm, ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

export async function GET() {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    if (!session.accountId) {
      throw new TenantAuthorizationError("Customer account binding missing.", 403);
    }

    const integrations = await prisma.formIntegration.findMany({
      where: { accountId: session.accountId },
      include: { form: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ integrations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    if (!session.accountId) {
      throw new TenantAuthorizationError("Customer account binding missing.", 403);
    }

    const body = await request.json();
    const parsed = createFormIntegrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid integration payload" },
        { status: 400 }
      );
    }

    if (parsed.data.formId) {
      const form = await prisma.form.findUnique({ where: { id: parsed.data.formId } });
      if (!form) {
        return NextResponse.json({ error: "Target form not found." }, { status: 404 });
      }
      assertCanAccessForm(session, form);
    }

    const integration = await prisma.formIntegration.create({
      data: {
        accountId: session.accountId,
        formId: parsed.data.formId ?? null,
        name: parsed.data.name,
        type: parsed.data.type,
        configJson: parsed.data.configJson as Prisma.InputJsonValue,
        isEnabled: parsed.data.isEnabled,
      },
      include: { form: { select: { id: true, title: true } } },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: session.agencyId,
      accountId: session.accountId,
      action: "FORM_INTEGRATION_CREATED",
      metadata: { integrationId: integration.id, type: integration.type },
    });

    return NextResponse.json({ integration }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    if (!session.accountId) {
      throw new TenantAuthorizationError("Customer account binding missing.", 403);
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Integration id is required." }, { status: 400 });
    }

    const existing = await prisma.formIntegration.findFirst({
      where: { id, accountId: session.accountId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Integration not found." }, { status: 404 });
    }

    await prisma.formIntegration.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
