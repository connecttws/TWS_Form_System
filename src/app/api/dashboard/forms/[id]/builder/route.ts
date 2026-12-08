import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import {
  normalizeBuilderBlocksOrder,
  saveFormBuilderSchema,
} from "@/lib/builder-validators";
import { prisma } from "@/lib/db";
import { assertCanAccessForm, ROLE_GROUPS } from "@/lib/tenant-scope";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = saveFormBuilderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid builder payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.form.findUnique({
      where: { id },
      include: { blocks: { select: { id: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, existing);

    const input = parsed.data;
    if (input.slug !== existing.slug) {
      const slugConflict = await prisma.form.findUnique({
        where: { accountId_slug: { accountId: existing.accountId, slug: input.slug } },
      });
      if (slugConflict) {
        return NextResponse.json(
          { error: "Form slug already exists in your workspace." },
          { status: 409 }
        );
      }
    }

    const normalizedBlocks = normalizeBuilderBlocksOrder(input.blocks);
    const existingIds = new Set(existing.blocks.map((b) => b.id));
    const retainedIds = new Set(
      normalizedBlocks
        .map((b) => b.id)
        .filter((bid): bid is string => Boolean(bid && existingIds.has(bid)))
    );
    const idsToDelete = existing.blocks
      .map((b) => b.id)
      .filter((bid) => !retainedIds.has(bid));

    const updatedForm = await prisma.$transaction(async (tx) => {
      if (idsToDelete.length > 0) {
        await tx.formBlock.deleteMany({
          where: { formId: existing.id, id: { in: idsToDelete } },
        });
      }

      for (const block of normalizedBlocks) {
        const blockData = {
          pageIndex: block.pageIndex,
          sortOrder: block.sortOrder,
          type: block.type,
          label: block.label,
          description: block.description || null,
          placeholder: block.placeholder || null,
          required: block.required,
          defaultValue: block.defaultValue || null,
          optionsJson: block.optionsJson as unknown as Prisma.InputJsonValue,
          validationJson: block.validationJson as unknown as Prisma.InputJsonValue,
          logicJson: block.logicJson as unknown as Prisma.InputJsonValue,
        };

        if (block.id && existingIds.has(block.id)) {
          await tx.formBlock.update({
            where: { id: block.id },
            data: blockData,
          });
        } else {
          await tx.formBlock.create({
            data: {
              formId: existing.id,
              ...blockData,
            },
          });
        }
      }

      return tx.form.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          slug: input.slug,
          description: input.description || null,
          status: input.status,
          publishedAt:
            input.status === "PUBLISHED" && !existing.publishedAt
              ? new Date()
              : existing.publishedAt,
          themeJson: input.themeJson as unknown as Prisma.InputJsonValue,
          settingsJson: input.settingsJson as unknown as Prisma.InputJsonValue,
        },
        include: {
          account: { select: { slug: true } },
          blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
        },
      });
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: existing.agencyId,
      accountId: existing.accountId,
      action: "FORM_BUILDER_SAVED",
      metadata: {
        formId: updatedForm.id,
        blockCount: updatedForm.blocks.length,
        status: updatedForm.status,
      },
    });

    return NextResponse.json({ form: updatedForm });
  } catch (error) {
    return handleApiError(error);
  }
}
