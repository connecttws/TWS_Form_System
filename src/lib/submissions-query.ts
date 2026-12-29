import type { Prisma } from "@prisma/client";
import { ensureFormCrmIntegrationSchema, normalizePhoneDigits } from "@/lib/crm-tokens";
import { withDbRetry } from "@/lib/db";

export interface SubmissionAnswerItem {
  id: string;
  blockId: string | null;
  blockLabelSnapshot: string;
  blockTypeSnapshot: string;
  valueText: string | null;
  fileUrl: string | null;
}

export interface SubmissionRevisionSnapshot {
  submittedAt: string;
  totalScore: number | null;
  respondentEmail: string | null;
  respondentPhone: string | null;
  answers: Array<{ label: string; value: string | null }>;
}

export interface SubmissionRowItem {
  id: string;
  formId: string;
  respondentName: string | null;
  respondentEmail: string | null;
  respondentPhone: string | null;
  externalLeadId: string | null;
  sourceReferer: string | null;
  revisionCount: number;
  revisions: SubmissionRevisionSnapshot[];
  totalScore: number | null;
  submittedAt: string;
  form: { id: string; title: string; slug: string };
  answers: SubmissionAnswerItem[];
}

export function extractSubmissionMetadata(metadataJson: unknown) {
  const meta =
    metadataJson && typeof metadataJson === "object" && !Array.isArray(metadataJson)
      ? (metadataJson as Record<string, unknown>)
      : {};

  const respondentName =
    typeof meta.respondentName === "string" && meta.respondentName.trim()
      ? meta.respondentName.trim()
      : null;

  const sourceReferer =
    typeof meta.referer === "string" && meta.referer.trim() ? meta.referer.trim() : null;

  const rawRevisions = Array.isArray(meta.revisions) ? meta.revisions : [];
  const revisions: SubmissionRevisionSnapshot[] = rawRevisions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      submittedAt: typeof item.submittedAt === "string" ? item.submittedAt : "",
      totalScore: typeof item.totalScore === "number" ? item.totalScore : null,
      respondentEmail:
        typeof item.respondentEmail === "string" ? item.respondentEmail : null,
      respondentPhone:
        typeof item.respondentPhone === "string" ? item.respondentPhone : null,
      answers: Array.isArray(item.answers)
        ? item.answers
            .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
            .map((a) => ({
              label: typeof a.label === "string" ? a.label : "Question",
              value: typeof a.value === "string" ? a.value : null,
            }))
        : [],
    }));

  const revisionCount =
    typeof meta.revisionCount === "number" && meta.revisionCount >= 1
      ? meta.revisionCount
      : revisions.length + 1;

  return {
    respondentName,
    sourceReferer,
    revisionCount,
    revisions,
  };
}

export function buildSubmissionsWhereFilter(params: {
  baseWhere: Prisma.FormResponseWhereInput;
  formId?: string;
  query?: string;
  fromDate?: string;
  toDate?: string;
}): Prisma.FormResponseWhereInput {
  const submittedAtFilter: Prisma.DateTimeFilter = {};
  if (params.fromDate) {
    const parsedFrom = new Date(`${params.fromDate}T00:00:00.000Z`);
    if (!Number.isNaN(parsedFrom.getTime())) submittedAtFilter.gte = parsedFrom;
  }
  if (params.toDate) {
    const parsedTo = new Date(`${params.toDate}T23:59:59.999Z`);
    if (!Number.isNaN(parsedTo.getTime())) submittedAtFilter.lte = parsedTo;
  }

  const query = params.query?.trim();
  const queryDigits = query ? normalizePhoneDigits(query) : null;

  const orFilters: Prisma.FormResponseWhereInput[] = [];
  if (query) {
    orFilters.push(
      { respondentEmail: { contains: query, mode: "insensitive" } },
      { respondentPhone: { contains: query } },
      { externalLeadId: { contains: query, mode: "insensitive" } },
      { metadataJson: { path: ["respondentName"], string_contains: query } },
      {
        answers: {
          some: { valueText: { contains: query, mode: "insensitive" } },
        },
      }
    );
    if (queryDigits && queryDigits !== query) {
      orFilters.push({ respondentPhone: { contains: queryDigits } });
    }
  }

  return {
    ...params.baseWhere,
    ...(params.formId ? { formId: params.formId } : {}),
    ...(Object.keys(submittedAtFilter).length > 0 ? { submittedAt: submittedAtFilter } : {}),
    ...(orFilters.length > 0 ? { OR: orFilters } : {}),
  };
}

export async function querySerializedSubmissions(params: {
  where: Prisma.FormResponseWhereInput;
  take?: number;
}): Promise<SubmissionRowItem[]> {
  await ensureFormCrmIntegrationSchema();

  const responses = await withDbRetry((client) =>
    client.formResponse.findMany({
      where: params.where,
      include: {
        form: { select: { id: true, title: true, slug: true } },
        answers: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            blockId: true,
            blockLabelSnapshot: true,
            blockTypeSnapshot: true,
            valueText: true,
            fileUrl: true,
          },
        },
      },
      orderBy: { submittedAt: "desc" },
      take: params.take ?? 100,
    })
  );

  return responses.map((r) => {
    const meta = extractSubmissionMetadata(r.metadataJson);
    return {
      id: r.id,
      formId: r.formId,
      respondentName: meta.respondentName,
      respondentEmail: r.respondentEmail,
      respondentPhone: r.respondentPhone,
      externalLeadId: r.externalLeadId,
      sourceReferer: meta.sourceReferer,
      revisionCount: meta.revisionCount,
      revisions: meta.revisions,
      totalScore: r.totalScore,
      submittedAt: r.submittedAt.toISOString(),
      form: r.form,
      answers: r.answers.map((a) => ({
        ...a,
        blockTypeSnapshot: String(a.blockTypeSnapshot),
      })),
    };
  });
}
