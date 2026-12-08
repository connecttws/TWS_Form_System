import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { updateTemplateSchema } from "@/lib/superman-validators";
import { ROLE_GROUPS } from "@/lib/tenant-scope";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template update" },
        { status: 400 }
      );
    }

    const existing = await prisma.formTemplate.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Template not found." }, { status: 404 });
    }

    const input = parsed.data;
    const updated = await prisma.formTemplate.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title.trim() } : {}),
        ...(input.category ? { category: input.category.trim() } : {}),
        ...(input.useCase ? { useCase: input.useCase.trim() } : {}),
        ...(input.description ? { description: input.description.trim() } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.blocksJson
          ? { blocksJson: input.blocksJson as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "TEMPLATE_UPDATED",
      metadata: { templateId: updated.id, slug: updated.slug, isActive: updated.isActive },
    });

    return NextResponse.json({ template: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);
    const { id } = await context.params;

    const existing = await prisma.formTemplate.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Template not found." }, { status: 404 });
    }

    // Soft-archive if forms reference it, or delete if unused
    const usageCount = await prisma.form.count({ where: { templateId: id } });
    if (usageCount > 0) {
      const archived = await prisma.formTemplate.update({
        where: { id },
        data: { isActive: false },
      });
      await recordAuditLog({
        actorUserId: session.userId,
        action: "TEMPLATE_ARCHIVED",
        metadata: { templateId: id, usageCount },
      });
      return NextResponse.json({ template: archived, archived: true });
    }

    await prisma.formTemplate.delete({ where: { id } });
    await recordAuditLog({
      actorUserId: session.userId,
      action: "TEMPLATE_DELETED",
      metadata: { templateId: id, slug: existing.slug },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
