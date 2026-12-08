import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { recordAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createDirectUserSchema } from "@/lib/superman-validators";
import { ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET() {
  try {
    await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);

    const customers = await prisma.account.findMany({
      where: { agencyId: null },
      include: {
        plan: {
          select: { id: true, name: true, priceMonthlyCents: true, currency: true },
        },
        users: {
          where: { role: "CUSTOMER_ADMIN" },
          select: { id: true, name: true, email: true, lastLoginAt: true },
          take: 1,
        },
        _count: { select: { forms: true, formResponses: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ customers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.SUPER_ADMIN);
    const body = await request.json();
    const parsed = createDirectUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid direct customer payload" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const normalizedEmail = input.ownerEmail.trim().toLowerCase();

    const [existingSlug, existingEmail, selectedPlan] = await Promise.all([
      prisma.account.findFirst({ where: { agencyId: null, slug: input.slug } }),
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
      input.planId ? prisma.plan.findUnique({ where: { id: input.planId } }) : Promise.resolve(null),
    ]);

    if (existingSlug) {
      return NextResponse.json({ error: "Direct customer slug is already in use." }, { status: 409 });
    }
    if (existingEmail) {
      return NextResponse.json({ error: "Owner email is already registered." }, { status: 409 });
    }
    if (input.planId && (!selectedPlan || selectedPlan.scope !== "PLATFORM_DIRECT")) {
      return NextResponse.json({ error: "Invalid direct customer plan." }, { status: 400 });
    }

    const passwordHash = await hashPassword(input.password);

    const created = await prisma.$transaction(async (tx) => {
      const account = await tx.account.create({
        data: {
          agencyId: null,
          name: input.name.trim(),
          slug: input.slug.trim(),
          ownerEmail: normalizedEmail,
          timezone: input.timezone,
          planId: input.planId ?? null,
          status: "ACTIVE",
        },
      });

      const user = await tx.user.create({
        data: {
          name: input.ownerName.trim(),
          email: normalizedEmail,
          passwordHash,
          role: "CUSTOMER_ADMIN",
          agencyId: null,
          accountId: account.id,
        },
      });

      return { account, user };
    });

    await recordAuditLog({
      actorUserId: session.userId,
      accountId: created.account.id,
      action: "DIRECT_CUSTOMER_CREATED",
      metadata: { slug: created.account.slug, email: normalizedEmail },
    });

    return NextResponse.json({ customer: created.account }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
