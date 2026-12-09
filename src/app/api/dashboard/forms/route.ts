import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { createBlankFormSchema, validatePlanFormLimit } from "@/lib/customer-validators";
import { slugifyFormTitle } from "@/lib/form-cloning";
import { buildFormScopeFilter, ROLE_GROUPS, TenantAuthorizationError } from "@/lib/tenant-scope";

async function findUniqueFormSlug(accountId: string, desiredSlug: string): Promise<string> {
  let candidate = desiredSlug;
  let suffix = 1;
  while (
    await prisma.form.findUnique({
      where: { accountId_slug: { accountId, slug: candidate } },
      select: { id: true },
    })
  ) {
    suffix += 1;
    candidate = `${desiredSlug}-${suffix}`;
  }
  return candidate;
}

export async function GET() {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const where = buildFormScopeFilter(session);

    const forms = await prisma.form.findMany({
      where,
      include: {
        template: { select: { id: true, title: true, category: true } },
        account: { select: { slug: true } },
        _count: { select: { blocks: true, responses: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ forms });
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
    const parsed = createBlankFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid form payload" },
        { status: 400 }
      );
    }

    const [account, currentCount] = await Promise.all([
      prisma.account.findUnique({
        where: { id: session.accountId },
        include: { plan: { select: { limitsJson: true } } },
      }),
      prisma.form.count({ where: { accountId: session.accountId } }),
    ]);

    if (!account) {
      return NextResponse.json({ error: "Customer account not found." }, { status: 404 });
    }

    const limitCheck = validatePlanFormLimit(currentCount, account.plan?.limitsJson);
    if (!limitCheck.ok) {
      return NextResponse.json({ error: limitCheck.error }, { status: 403 });
    }

    const desiredSlug = parsed.data.slug ?? slugifyFormTitle(parsed.data.title);
    const uniqueSlug = await findUniqueFormSlug(account.id, desiredSlug);

    const form = await prisma.form.create({
      data: {
        accountId: account.id,
        agencyId: account.agencyId,
        title: parsed.data.title,
        slug: uniqueSlug,
        description: parsed.data.description ?? null,
        status: "DRAFT",
        themeJson: {
          primaryColor: "#4F46E5",
          backgroundColor: "#F8FAFC",
          cardColor: "#FFFFFF",
          textColor: "#0F172A",
          fontFamily: "sans",
          borderRadius: "lg",
        } as Prisma.InputJsonValue,
        settingsJson: {
          layoutMode: "one_by_one",
          autoAdvance: true,
          passAnswersToRedirect: false,
          submitLabel: "Submit",
          afterSubmitAction: "thank_you",
          thankYouTitle: "Thank you!",
          thankYouMessage: "Your response has been recorded.",
          notifyOwnerOnSubmit: true,
          isAcceptingResponses: true,
        } as Prisma.InputJsonValue,
        blocks: {
          create: [
            {
              pageIndex: 0,
              sortOrder: 0,
              type: "HEADING",
              label: parsed.data.title,
              description: parsed.data.description ?? "Please fill out the fields below.",
              required: false,
            },
            {
              pageIndex: 0,
              sortOrder: 1,
              type: "SHORT_TEXT",
              label: "Full Name",
              placeholder: "Enter your name",
              required: true,
            },
            {
              pageIndex: 0,
              sortOrder: 2,
              type: "EMAIL",
              label: "Email Address",
              placeholder: "you@example.com",
              required: true,
            },
          ],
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
      action: "FORM_CREATED",
      metadata: { formId: form.id, slug: form.slug },
    });

    return NextResponse.json({ form }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
