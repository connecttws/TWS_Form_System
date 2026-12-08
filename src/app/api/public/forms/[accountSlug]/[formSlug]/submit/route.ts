import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { dispatchSubmissionNotifications } from "@/lib/notifications";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSafeHttpUrl } from "@/lib/security";
import { validateAndNormalizeSubmission } from "@/lib/submission-engine";
import { resolveTenantByHost } from "@/lib/tenant-resolver";
import type { FormSettingsConfig } from "@/types/forms";

const submitPayloadSchema = z.object({
  answers: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ accountSlug: string; formSlug: string }> }
) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit(`rl:submit:${ip}`, 30, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many submissions from your connection. Please wait a minute." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { accountSlug, formSlug } = await context.params;
    const host =
      request.headers.get("x-tws-host") ??
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host");
    const tenant = await resolveTenantByHost(host);

    const body = await request.json();
    const parsed = submitPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid submission payload." }, { status: 400 });
    }

    const form = await prisma.form.findFirst({
      where: {
        slug: formSlug,
        status: "PUBLISHED",
        account: {
          slug: accountSlug,
          status: "ACTIVE",
          ...(tenant.agencyId ? { agencyId: tenant.agencyId } : {}),
        },
      },
      include: {
        account: { select: { id: true, agencyId: true, ownerEmail: true } },
        blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
      },
    });

    if (!form) {
      return NextResponse.json({ error: "Form not found or unavailable." }, { status: 404 });
    }

    const settings = (
      form.settingsJson && typeof form.settingsJson === "object" ? form.settingsJson : {}
    ) as Partial<FormSettingsConfig>;

    if (settings.isAcceptingResponses === false) {
      return NextResponse.json(
        { error: settings.closedMessage || "This form is no longer accepting responses." },
        { status: 403 }
      );
    }

    const validation = validateAndNormalizeSubmission(form.blocks, parsed.data.answers);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error, fieldErrors: validation.fieldErrors },
        { status: 400 }
      );
    }

    const userAgent = request.headers.get("user-agent") ?? "";
    const referer = request.headers.get("referer") ?? "";

    const response = await prisma.$transaction(async (tx) => {
      const created = await tx.formResponse.create({
        data: {
          formId: form.id,
          accountId: form.accountId,
          agencyId: form.agencyId,
          respondentEmail: validation.respondentEmail,
          totalScore: validation.totalScore,
          metadataJson: {
            host: tenant.resolvedHost,
            userAgent: userAgent.slice(0, 200),
            referer: referer.slice(0, 200),
          } as Prisma.InputJsonValue,
          answers: {
            create: validation.answers.map((ans) => ({
              blockId: ans.blockId,
              blockLabelSnapshot: ans.blockLabelSnapshot,
              blockTypeSnapshot: ans.blockTypeSnapshot,
              valueText: ans.valueText,
              valueJson: ans.valueJson,
              fileUrl: ans.fileUrl,
            })),
          },
        },
      });

      await tx.form.update({
        where: { id: form.id },
        data: { submissionCount: { increment: 1 } },
      });

      return created;
    });

    void dispatchSubmissionNotifications({
      accountId: form.accountId,
      formId: form.id,
      formTitle: form.title,
      responseId: response.id,
      respondentEmail: validation.respondentEmail,
      totalScore: validation.totalScore,
      notifyOwnerOnSubmit: settings.notifyOwnerOnSubmit ?? true,
      customNotificationEmail: settings.notificationEmail,
      ownerEmail: form.account.ownerEmail,
      answersSummary: validation.answers.map((a) => ({
        label: a.blockLabelSnapshot,
        value: a.valueText,
      })),
    });

    const safeRedirectUrl = isSafeHttpUrl(settings.redirectUrl) ? settings.redirectUrl!.trim() : null;

    return NextResponse.json(
      {
        ok: true,
        responseId: response.id,
        totalScore: validation.totalScore,
        afterSubmitAction:
          settings.afterSubmitAction === "redirect" && safeRedirectUrl
            ? "redirect"
            : "thank_you",
        thankYouTitle: settings.thankYouTitle ?? "Thank you!",
        thankYouMessage: settings.thankYouMessage ?? "Your response has been recorded.",
        redirectUrl: safeRedirectUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Public submission error:", error);
    return NextResponse.json({ error: "Unable to submit form response." }, { status: 500 });
  }
}

