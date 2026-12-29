import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import {
  ensureFormCrmIntegrationSchema,
  generateFormCrmToken,
} from "@/lib/crm-tokens";
import { prisma } from "@/lib/db";
import { assertCanAccessForm, ROLE_GROUPS } from "@/lib/tenant-scope";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;
    await ensureFormCrmIntegrationSchema();

    const form = await prisma.form.findUnique({
      where: { id },
      include: {
        account: {
          select: { id: true, externalOrganizationId: true, name: true, slug: true },
        },
      },
    });
    if (!form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, form);

    const activeToken = await prisma.formCrmToken.findFirst({
      where: { formId: form.id, accountId: form.accountId, isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        tokenPrefix: true,
        lastUsedAt: true,
        createdAt: true,
      },
    });

    const baseUrl = request.nextUrl.origin.replace(/\/+$/, "");

    return NextResponse.json({
      form: {
        id: form.id,
        title: form.title,
        slug: form.slug,
        status: form.status,
      },
      account: {
        id: form.account.id,
        externalOrganizationId: form.account.externalOrganizationId,
        name: form.account.name,
        slug: form.account.slug,
      },
      connection: {
        baseUrl,
        submissionsEndpoint: `${baseUrl}/api/integrations/crm/submissions`,
        publicFormUrl: `${baseUrl}/f/${form.account.slug}/${form.slug}`,
      },
      activeToken,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;
    await ensureFormCrmIntegrationSchema();

    const form = await prisma.form.findUnique({
      where: { id },
      include: {
        account: {
          select: { id: true, externalOrganizationId: true, name: true, slug: true },
        },
      },
    });
    if (!form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, form);

    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const tokenName = body.name?.trim() || `CRM · ${form.title.slice(0, 48)}`;
    const { rawToken, tokenPrefix, tokenHash } = generateFormCrmToken();

    const created = await prisma.$transaction(async (tx) => {
      await tx.formCrmToken.updateMany({
        where: { formId: form.id, accountId: form.accountId, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      });

      return tx.formCrmToken.create({
        data: {
          accountId: form.accountId,
          formId: form.id,
          name: tokenName,
          tokenPrefix,
          tokenHash,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          tokenPrefix: true,
          lastUsedAt: true,
          createdAt: true,
        },
      });
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: form.agencyId,
      accountId: form.accountId,
      action: "form.crm_token_generated",
      metadata: { formId: form.id, tokenId: created.id },
    });

    const baseUrl = request.nextUrl.origin.replace(/\/+$/, "");

    return NextResponse.json(
      {
        rawToken,
        activeToken: created,
        connection: {
          baseUrl,
          submissionsEndpoint: `${baseUrl}/api/integrations/crm/submissions`,
          publicFormUrl: `${baseUrl}/f/${form.account.slug}/${form.slug}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;
    await ensureFormCrmIntegrationSchema();

    const form = await prisma.form.findUnique({ where: { id } });
    if (!form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, form);

    await prisma.formCrmToken.updateMany({
      where: { formId: form.id, accountId: form.accountId, isActive: true },
      data: { isActive: false, revokedAt: new Date() },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: form.agencyId,
      accountId: form.accountId,
      action: "form.crm_token_revoked",
      metadata: { formId: form.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
