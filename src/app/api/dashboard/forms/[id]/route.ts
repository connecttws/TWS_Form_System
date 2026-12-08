import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { updateFormMetaSchema } from "@/lib/customer-validators";
import { prisma } from "@/lib/db";
import { assertCanAccessForm, ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;

    const form = await prisma.form.findUnique({
      where: { id },
      include: {
        account: { select: { slug: true, name: true } },
        blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
      },
    });

    if (!form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, form);

    return NextResponse.json({ form });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateFormMetaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid form update" },
        { status: 400 }
      );
    }

    const existing = await prisma.form.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, existing);

    const input = parsed.data;
    if (input.slug && input.slug !== existing.slug) {
      const conflict = await prisma.form.findUnique({
        where: { accountId_slug: { accountId: existing.accountId, slug: input.slug } },
      });
      if (conflict) {
        return NextResponse.json({ error: "Form slug already exists in your workspace." }, { status: 409 });
      }
    }

    const currentTheme =
      existing.themeJson && typeof existing.themeJson === "object"
        ? (existing.themeJson as Record<string, unknown>)
        : {};
    const currentSettings =
      existing.settingsJson && typeof existing.settingsJson === "object"
        ? (existing.settingsJson as Record<string, unknown>)
        : {};

    const updated = await prisma.form.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title } : {}),
        ...(input.slug ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status
          ? {
              status: input.status,
              ...(input.status === "PUBLISHED" && !existing.publishedAt
                ? { publishedAt: new Date() }
                : {}),
            }
          : {}),
        ...(input.themeJson
          ? { themeJson: { ...currentTheme, ...input.themeJson } as Prisma.InputJsonValue }
          : {}),
        ...(input.settingsJson
          ? {
              settingsJson: {
                ...currentSettings,
                ...input.settingsJson,
              } as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: existing.agencyId,
      accountId: existing.accountId,
      action: "FORM_UPDATED",
      metadata: { formId: updated.id, status: updated.status },
    });

    return NextResponse.json({ form: updated });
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

    const existing = await prisma.form.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, existing);

    await prisma.form.delete({ where: { id } });
    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: existing.agencyId,
      accountId: existing.accountId,
      action: "FORM_DELETED",
      metadata: { formId: id, title: existing.title },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
