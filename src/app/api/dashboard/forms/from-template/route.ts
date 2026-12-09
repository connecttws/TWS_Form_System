import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { cloneFromTemplateSchema, validatePlanFormLimit } from "@/lib/customer-validators";
import { prisma } from "@/lib/db";
import { buildClonedFormPayload } from "@/lib/form-cloning";
import { ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

async function findUniqueFormSlug(accountId: string, baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let suffix = 1;
  while (
    await prisma.form.findUnique({
      where: { accountId_slug: { accountId, slug: candidate } },
      select: { id: true },
    })
  ) {
    suffix += 1;
    candidate = `${baseSlug}-${suffix}`;
  }
  return candidate;
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    if (!session.accountId) {
      throw new TenantAuthorizationError("Customer account binding missing.", 403);
    }

    const body = await request.json();
    const parsed = cloneFromTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template clone request" },
        { status: 400 }
      );
    }

    const [account, currentCount, template] = await Promise.all([
      prisma.account.findUnique({
        where: { id: session.accountId },
        include: { plan: { select: { limitsJson: true } } },
      }),
      prisma.form.count({ where: { accountId: session.accountId } }),
      prisma.formTemplate.findFirst({
        where: { id: parsed.data.templateId, isActive: true },
      }),
    ]);

    if (!account) {
      return NextResponse.json({ error: "Customer account not found." }, { status: 404 });
    }
    if (!template) {
      return NextResponse.json({ error: "Selected template not found." }, { status: 404 });
    }

    const limitCheck = validatePlanFormLimit(currentCount, account.plan?.limitsJson);
    if (!limitCheck.ok) {
      return NextResponse.json({ error: limitCheck.error }, { status: 403 });
    }

    const cloned = buildClonedFormPayload(template, {
      title: parsed.data.title,
      slug: parsed.data.slug,
      layoutMode: parsed.data.layoutMode,
    });
    const uniqueSlug = await findUniqueFormSlug(account.id, cloned.slug);

    const createdForm = await prisma.form.create({
      data: {
        accountId: account.id,
        agencyId: account.agencyId,
        templateId: cloned.templateId,
        title: cloned.title,
        slug: uniqueSlug,
        description: cloned.description,
        status: "DRAFT",
        themeJson: cloned.themeJson,
        settingsJson: cloned.settingsJson,
        blocks: {
          create: cloned.blocks,
        },
      },
      include: {
        account: { select: { slug: true } },
        _count: { select: { blocks: true, responses: true } },
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      impersonatedBy: session.impersonatedBy,
      agencyId: account.agencyId,
      accountId: account.id,
      action: "FORM_CLONED_FROM_TEMPLATE",
      metadata: {
        formId: createdForm.id,
        templateId: template.id,
        templateSlug: template.slug,
      },
    });

    return NextResponse.json({ form: createdForm }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
