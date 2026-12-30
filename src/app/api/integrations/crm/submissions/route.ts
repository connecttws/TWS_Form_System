import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  normalizePhoneDigits,
  normalizePhoneTail10,
  verifyFormCrmBearerToken,
} from "@/lib/crm-tokens";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const token = await verifyFormCrmBearerToken(request.headers.get("authorization"));
    if (!token) {
      return NextResponse.json(
        { error: "Invalid or revoked Form System API token." },
        { status: 401 }
      );
    }

    const sp = request.nextUrl.searchParams;
    const isVerify = sp.get("verify") === "true" || sp.get("verify") === "1";

    if (isVerify) {
      const formsCount = await prisma.form.count({
        where: {
          accountId: token.accountId,
          ...(token.formId ? { id: token.formId } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        verified: true,
        accountId: token.accountId,
        externalOrganizationId: token.externalOrganizationId,
        accountName: token.accountName,
        accountSlug: token.accountSlug,
        formId: token.formId,
        formTitle: token.formTitle,
        formSlug: token.formSlug,
        formsCount,
      });
    }

    const isSummary = sp.get("summary") === "true" || sp.get("summary") === "1";
    const leadId = sp.get("leadId")?.trim() || null;
    const email = sp.get("email")?.trim().toLowerCase() || null;
    const phoneRaw = sp.get("phone")?.trim() || null;
    const phoneDigits = normalizePhoneDigits(phoneRaw);
    const phoneTail10 = normalizePhoneTail10(phoneRaw);

    if (!isSummary && !leadId && !email && !phoneTail10) {
      return NextResponse.json(
        { error: "Provide at least one lead identifier (leadId, email, or phone)." },
        { status: 400 }
      );
    }

    const matchFilters: Prisma.FormResponseWhereInput[] = [];
    if (!isSummary) {
      if (leadId) {
        matchFilters.push({ externalLeadId: leadId });
      }
      if (email) {
        matchFilters.push({
          respondentEmail: { equals: email, mode: "insensitive" },
        });
        matchFilters.push({
          answers: {
            some: {
              blockTypeSnapshot: "EMAIL",
              valueText: { equals: email, mode: "insensitive" },
            },
          },
        });
      }
      if (phoneDigits || phoneTail10) {
        const phoneCandidates = Array.from(
          new Set([phoneDigits, phoneTail10].filter((x): x is string => Boolean(x)))
        );
        for (const candidate of phoneCandidates) {
          matchFilters.push({
            respondentPhone: { endsWith: candidate },
          });
          matchFilters.push({
            answers: {
              some: {
                blockTypeSnapshot: "PHONE",
                valueText: { contains: candidate },
              },
            },
          });
        }
      }
    }

    const responses = await prisma.formResponse.findMany({
      where: {
        accountId: token.accountId,
        ...(token.formId ? { formId: token.formId } : {}),
        ...(matchFilters.length > 0 ? { OR: matchFilters } : {}),
      },
      include: {
        form: {
          select: { id: true, title: true, slug: true },
        },
        answers: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            blockId: true,
            blockLabelSnapshot: true,
            blockTypeSnapshot: true,
            valueText: true,
            valueJson: true,
            fileUrl: true,
          },
        },
      },
      orderBy: { submittedAt: "desc" },
      take: isSummary ? 200 : 25,
    });

    return NextResponse.json({
      success: true,
      accountId: token.accountId,
      externalOrganizationId: token.externalOrganizationId,
      formId: token.formId,
      formTitle: token.formTitle,
      submissions: responses.map((r) => {
        const meta =
          r.metadataJson && typeof r.metadataJson === "object" && !Array.isArray(r.metadataJson)
            ? (r.metadataJson as Record<string, unknown>)
            : {};
        return {
          responseId: r.id,
          formId: r.form.id,
          formTitle: r.form.title,
          formSlug: r.form.slug,
          submittedAt: r.submittedAt.toISOString(),
          totalScore: r.totalScore,
          respondentName: typeof meta.respondentName === "string" ? meta.respondentName : null,
          respondentEmail: r.respondentEmail,
          respondentPhone: r.respondentPhone,
          externalLeadId: r.externalLeadId,
          revisionCount:
            typeof meta.revisionCount === "number" ? meta.revisionCount : 1,
          answers: r.answers.map((a) => ({
            id: a.id,
            blockId: a.blockId,
            label: a.blockLabelSnapshot,
            type: a.blockTypeSnapshot,
            valueText: a.valueText,
            valueJson: a.valueJson,
            fileUrl: a.fileUrl,
          })),
        };
      }),
    });
  } catch (error) {
    console.error("[GET /api/integrations/crm/submissions] Error:", error);
    return NextResponse.json(
      { error: "Unable to load form submissions." },
      { status: 500 }
    );
  }
}
