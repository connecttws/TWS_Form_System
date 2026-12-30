import { NextRequest, NextResponse } from "next/server";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { slugifyFormTitle } from "@/lib/form-cloning";
import { LEGAL_DOCUMENT_VERSION, registerComplianceSchema } from "@/lib/legal";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolveTenantByHost } from "@/lib/tenant-resolver";
import { getDashboardPathForRole } from "@/lib/tenant-scope";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit(`rl:register:${ip}`, 10, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const parsed = registerComplianceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const host =
      request.headers.get("x-tws-host") ??
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host");
    const tenant = await resolveTenantByHost(host);

    const passwordHash = await hashPassword(parsed.data.password);
    const baseSlug = slugifyFormTitle(parsed.data.workspaceName);

    // Find unique account slug within this tenant scope (agencyId or platform null)
    let candidateSlug = baseSlug;
    let suffix = 1;
    while (
      await prisma.account.findFirst({
        where: { agencyId: tenant.agencyId, slug: candidateSlug },
        select: { id: true },
      })
    ) {
      suffix += 1;
      candidateSlug = `${baseSlug}-${suffix}`;
    }

    // Assign default plan for this scope if available
    const defaultPlan = tenant.agencyId
      ? await prisma.plan.findFirst({
          where: { agencyId: tenant.agencyId, scope: "AGENCY_CUSTOMER", isActive: true },
          orderBy: { priceMonthlyCents: "asc" },
        })
      : await prisma.plan.findFirst({
          where: { agencyId: null, scope: "PLATFORM_DIRECT", isActive: true },
          orderBy: { priceMonthlyCents: "asc" },
        });

    const acceptedAt = new Date().toISOString();

    const created = await prisma.$transaction(async (tx) => {
      const account = await tx.account.create({
        data: {
          agencyId: tenant.agencyId,
          name: parsed.data.workspaceName,
          slug: candidateSlug,
          ownerEmail: email,
          notificationPrefsJson: {
            notifyOnSubmission: true,
            termsAcceptedAt: acceptedAt,
            termsVersion: LEGAL_DOCUMENT_VERSION,
          },
          status: "ACTIVE",
          planId: defaultPlan?.id ?? null,
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          name: parsed.data.name,
          passwordHash,
          role: "CUSTOMER_ADMIN",
          agencyId: tenant.agencyId,
          accountId: account.id,
          lastLoginAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          agencyId: tenant.agencyId,
          accountId: account.id,
          action: "CUSTOMER_SELF_REGISTERED",
          metadataJson: {
            host: tenant.resolvedHost,
            scopeType: tenant.scopeType,
            termsAccepted: true,
            termsAcceptedAt: acceptedAt,
            termsVersion: LEGAL_DOCUMENT_VERSION,
          },
        },
      });

      return { account, user };
    });

    const sessionPayload = {
      userId: created.user.id,
      email: created.user.email,
      name: created.user.name,
      role: "CUSTOMER_ADMIN" as const,
      agencyId: created.user.agencyId,
      accountId: created.user.accountId,
      impersonatedBy: null,
    };

    await setSessionCookie(sessionPayload);

    return NextResponse.json(
      {
        user: sessionPayload,
        redirectTo: getDashboardPathForRole("CUSTOMER_ADMIN"),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Unable to complete registration." }, { status: 500 });
  }
}
