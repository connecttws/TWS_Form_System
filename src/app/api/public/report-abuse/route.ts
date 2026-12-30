import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { abuseReportSchema } from "@/lib/legal";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolveTenantByHost } from "@/lib/tenant-resolver";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit(`rl:abuse:${ip}`, 10, 300);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many abuse reports from this connection. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const parsed = abuseReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid abuse report payload." },
        { status: 400 }
      );
    }

    const host =
      request.headers.get("x-tws-host") ??
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host");
    const tenant = await resolveTenantByHost(host);

    const { accountSlug, formSlug, formUrl, reason, details, reporterEmail } = parsed.data;

    let targetForm: { id: string; accountId: string; agencyId: string | null } | null = null;
    if (accountSlug && formSlug) {
      targetForm = await prisma.form.findFirst({
        where: {
          slug: formSlug,
          account: { slug: accountSlug },
        },
        select: { id: true, accountId: true, agencyId: true },
      });
    }

    // Attach to an accountable user for SuperMan Audit Log visibility if available
    const fallbackActor = targetForm
      ? await prisma.user.findFirst({
          where: { accountId: targetForm.accountId },
          select: { id: true },
        })
      : await prisma.user.findFirst({
          where: { role: "SUPER_ADMIN" },
          select: { id: true },
        });

    if (fallbackActor) {
      await prisma.auditLog.create({
        data: {
          actorUserId: fallbackActor.id,
          agencyId: targetForm?.agencyId ?? tenant.agencyId,
          accountId: targetForm?.accountId ?? null,
          action: "ABUSE_REPORT_SUBMITTED",
          metadataJson: {
            formId: targetForm?.id ?? null,
            accountSlug: accountSlug || null,
            formSlug: formSlug || null,
            formUrl: formUrl || null,
            reason,
            details: details.slice(0, 1000),
            reporterEmail: reporterEmail || null,
            host: tenant.resolvedHost,
          },
        },
      });
    } else {
      console.warn("ABUSE_REPORT_SUBMITTED", {
        accountSlug,
        formSlug,
        formUrl,
        reason,
        host: tenant.resolvedHost,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Abuse report submission error:", error);
    return NextResponse.json(
      { error: "Unable to record abuse report right now." },
      { status: 500 }
    );
  }
}
