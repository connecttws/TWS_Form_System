import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  ensureFormCrmIntegrationSchema,
  normalizePhoneDigits,
  normalizePhoneTail10,
} from "@/lib/crm-tokens";
import { dispatchSubmissionNotifications } from "@/lib/notifications";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSafeHttpUrl } from "@/lib/security";
import { validateAndNormalizeSubmission } from "@/lib/submission-engine";
import { resolveTenantByHost } from "@/lib/tenant-resolver";
import type { FormSettingsConfig } from "@/types/forms";

const submitPayloadSchema = z.object({
  answers: z.record(z.string(), z.unknown()).default({}),
  externalLeadId: z.string().trim().max(128).optional().nullable(),
  respondentEmail: z.string().trim().max(320).optional().nullable(),
  respondentPhone: z.string().trim().max(64).optional().nullable(),
  respondentName: z.string().trim().max(160).optional().nullable(),
  consentAccepted: z.boolean().optional(),
});

function parseContextHintsFromReferer(referer: string) {
  if (!referer) return { email: null, phone: null, name: null, leadId: null };
  try {
    const sp = new URL(referer).searchParams;
    return {
      email: (sp.get("email") || sp.get("respondent_email"))?.trim() || null,
      phone:
        (
          sp.get("phone") ||
          sp.get("whatsapp") ||
          sp.get("mobile") ||
          sp.get("respondent_phone")
        )?.trim() || null,
      name:
        (sp.get("name") || sp.get("full_name") || sp.get("respondent_name"))?.trim() || null,
      leadId:
        (sp.get("lead_id") || sp.get("leadId") || sp.get("crm_lead_id"))?.trim() || null,
    };
  } catch {
    return { email: null, phone: null, name: null, leadId: null };
  }
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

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
        {
          status: 429,
          headers: { ...CORS_HEADERS, "Retry-After": String(limit.retryAfterSeconds) },
        }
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
      return NextResponse.json(
        { error: "Invalid submission payload." },
        { status: 400, headers: CORS_HEADERS }
      );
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
      return NextResponse.json(
        { error: "Form not found or unavailable." },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const settings = (
      form.settingsJson && typeof form.settingsJson === "object" ? form.settingsJson : {}
    ) as Partial<FormSettingsConfig>;

    if (settings.isAcceptingResponses === false) {
      return NextResponse.json(
        { error: settings.closedMessage || "This form is currently closed." },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    if (settings.showConsentCheckbox && parsed.data.consentAccepted !== true) {
      return NextResponse.json(
        { error: "Please accept the privacy and data processing notice before submitting." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const validation = validateAndNormalizeSubmission(form.blocks, parsed.data.answers);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error, fieldErrors: validation.fieldErrors },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const userAgent = request.headers.get("user-agent") ?? "";
    const referer = request.headers.get("referer") ?? "";
    const refererHints = parseContextHintsFromReferer(referer);

    const externalLeadId =
      parsed.data.externalLeadId?.trim() || refererHints.leadId?.slice(0, 128) || null;
    const rawEmailHint =
      parsed.data.respondentEmail?.trim() || refererHints.email?.slice(0, 320) || null;
    const fallbackEmail =
      rawEmailHint && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmailHint)
        ? rawEmailHint.toLowerCase()
        : null;
    const rawPhoneHint =
      parsed.data.respondentPhone?.trim() || refererHints.phone?.slice(0, 64) || null;
    const fallbackPhone = rawPhoneHint ? normalizePhoneDigits(rawPhoneHint) : null;
    const fallbackName =
      parsed.data.respondentName?.trim() || refererHints.name?.slice(0, 160) || null;

    const finalRespondentEmail = validation.respondentEmail ?? fallbackEmail;
    const finalRespondentPhone = validation.respondentPhone ?? fallbackPhone;
    const finalRespondentName = validation.respondentName ?? fallbackName;
    const phoneTail10 = normalizePhoneTail10(finalRespondentPhone);

    await ensureFormCrmIntegrationSchema();

    const { response, updatedExisting } = await prisma.$transaction(async (tx) => {
      const dedupOr: Prisma.FormResponseWhereInput[] = [];
      if (externalLeadId) {
        dedupOr.push({ externalLeadId });
      }
      if (finalRespondentEmail) {
        dedupOr.push({
          respondentEmail: { equals: finalRespondentEmail, mode: "insensitive" },
        });
      }
      if (phoneTail10) {
        dedupOr.push({
          respondentPhone: { endsWith: phoneTail10 },
        });
      }

      const existing =
        dedupOr.length > 0
          ? await tx.formResponse.findFirst({
              where: {
                formId: form.id,
                accountId: form.accountId,
                OR: dedupOr,
              },
              include: {
                answers: {
                  orderBy: { createdAt: "asc" },
                  select: {
                    blockLabelSnapshot: true,
                    valueText: true,
                  },
                },
              },
              orderBy: { submittedAt: "desc" },
            })
          : null;

      if (existing) {
        const prevMeta =
          existing.metadataJson &&
          typeof existing.metadataJson === "object" &&
          !Array.isArray(existing.metadataJson)
            ? (existing.metadataJson as Record<string, unknown>)
            : {};
        const prevRevisions = Array.isArray(prevMeta.revisions)
          ? (prevMeta.revisions as unknown[])
          : [];
        const snapshot = {
          submittedAt: existing.submittedAt.toISOString(),
          totalScore: existing.totalScore,
          respondentEmail: existing.respondentEmail,
          respondentPhone: existing.respondentPhone,
          answers: existing.answers.map((a) => ({
            label: a.blockLabelSnapshot,
            value: a.valueText,
          })),
        };
        const revisions = [...prevRevisions, snapshot].slice(-10);

        await tx.responseAnswer.deleteMany({
          where: { responseId: existing.id },
        });

        const updated = await tx.formResponse.update({
          where: { id: existing.id },
          data: {
            respondentEmail: finalRespondentEmail ?? existing.respondentEmail,
            respondentPhone: finalRespondentPhone ?? existing.respondentPhone,
            externalLeadId: externalLeadId ?? existing.externalLeadId,
            totalScore: validation.totalScore,
            submittedAt: new Date(),
            metadataJson: {
              ...prevMeta,
              host: tenant.resolvedHost,
              userAgent: userAgent.slice(0, 200),
              referer: referer.slice(0, 200),
              revisionCount: revisions.length + 1,
              revisions,
              ...(externalLeadId || existing.externalLeadId
                ? { externalLeadId: externalLeadId ?? existing.externalLeadId }
                : {}),
              ...(finalRespondentName || prevMeta.respondentName
                ? { respondentName: finalRespondentName ?? prevMeta.respondentName }
                : {}),
              ...(validation.alternateEmails.length > 0
                ? { alternateEmails: validation.alternateEmails }
                : {}),
              ...(validation.alternatePhones.length > 0
                ? { alternatePhones: validation.alternatePhones }
                : {}),
              ...(settings.showConsentCheckbox
                ? {
                    consentAccepted: true,
                    consentAcceptedAt: new Date().toISOString(),
                  }
                : {}),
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

        return { response: updated, updatedExisting: true };
      }

      const created = await tx.formResponse.create({
        data: {
          formId: form.id,
          accountId: form.accountId,
          agencyId: form.agencyId,
          respondentEmail: finalRespondentEmail,
          respondentPhone: finalRespondentPhone,
          externalLeadId,
          totalScore: validation.totalScore,
          metadataJson: {
            host: tenant.resolvedHost,
            userAgent: userAgent.slice(0, 200),
            referer: referer.slice(0, 200),
            revisionCount: 1,
            ...(externalLeadId ? { externalLeadId } : {}),
            ...(finalRespondentName ? { respondentName: finalRespondentName } : {}),
            ...(validation.alternateEmails.length > 0
              ? { alternateEmails: validation.alternateEmails }
              : {}),
            ...(validation.alternatePhones.length > 0
              ? { alternatePhones: validation.alternatePhones }
              : {}),
            ...(settings.showConsentCheckbox
              ? {
                  consentAccepted: true,
                  consentAcceptedAt: new Date().toISOString(),
                }
              : {}),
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

      return { response: created, updatedExisting: false };
    });

    void dispatchSubmissionNotifications({
      accountId: form.accountId,
      formId: form.id,
      formTitle: form.title,
      responseId: response.id,
      respondentEmail: finalRespondentEmail,
      totalScore: validation.totalScore,
      notifyOwnerOnSubmit: settings.notifyOwnerOnSubmit ?? true,
      customNotificationEmail: settings.notificationEmail,
      ownerEmail: form.account.ownerEmail,
      answersSummary: validation.answers.map((a) => ({
        label: a.blockLabelSnapshot,
        value: a.valueText,
      })),
    });

    let safeRedirectUrl = isSafeHttpUrl(settings.redirectUrl) ? settings.redirectUrl!.trim() : null;
    if (safeRedirectUrl && settings.passAnswersToRedirect) {
      try {
        const u = new URL(safeRedirectUrl);
        if (finalRespondentEmail) u.searchParams.set("email", finalRespondentEmail);
        if (finalRespondentPhone) u.searchParams.set("phone", finalRespondentPhone);
        if (validation.totalScore !== null) u.searchParams.set("score", String(validation.totalScore));
        u.searchParams.set("responseId", response.id);
        const firstText = validation.answers.find((a) => a.blockTypeSnapshot === "SHORT_TEXT");
        const redirectName = finalRespondentName || firstText?.valueText;
        if (redirectName) u.searchParams.set("name", redirectName);
        if (externalLeadId) u.searchParams.set("lead_id", externalLeadId);
        safeRedirectUrl = u.toString();
      } catch {
        // Keep base safeRedirectUrl
      }
    }

    return NextResponse.json(
      {
        ok: true,
        responseId: response.id,
        updatedExisting,
        totalScore: validation.totalScore,
        afterSubmitAction:
          settings.afterSubmitAction === "redirect" && safeRedirectUrl
            ? "redirect"
            : "thank_you",
        thankYouTitle: settings.thankYouTitle ?? "Thank you!",
        thankYouMessage: settings.thankYouMessage ?? "Your response has been recorded.",
        redirectUrl: safeRedirectUrl,
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Public submission error:", error);
    return NextResponse.json({ error: "Unable to submit form response." }, { status: 500 });
  }
}

