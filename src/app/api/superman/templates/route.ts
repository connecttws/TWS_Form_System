import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { createTemplateSchema } from "@/lib/superman-validators";
import { ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET() {
  try {
    await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);

    const templates = await prisma.formTemplate.findMany({
      include: { _count: { select: { forms: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ templates });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);
    const body = await request.json();
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template payload" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const existing = await prisma.formTemplate.findUnique({ where: { slug: input.slug } });
    if (existing) {
      return NextResponse.json({ error: "Template slug already exists." }, { status: 409 });
    }

    const template = await prisma.formTemplate.create({
      data: {
        title: input.title.trim(),
        slug: input.slug.trim(),
        category: input.category.trim(),
        useCase: input.useCase.trim(),
        description: input.description.trim(),
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        blocksJson: input.blocksJson as unknown as Prisma.InputJsonValue,
        themeJson: {
          primaryColor: "#4F46E5",
          backgroundColor: "#F8FAFC",
          cardColor: "#FFFFFF",
          textColor: "#0F172A",
          fontFamily: "sans",
          borderRadius: "lg",
        },
        settingsJson: {
          submitLabel: "Submit",
          afterSubmitAction: "thank_you",
          thankYouTitle: "Thank you!",
          thankYouMessage: "Your response has been recorded.",
          notifyOwnerOnSubmit: true,
          isAcceptingResponses: true,
        },
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "TEMPLATE_CREATED",
      metadata: { templateId: template.id, slug: template.slug, title: template.title },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
