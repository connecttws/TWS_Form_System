import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { buildSubmissionsCsv } from "@/lib/csv-export";
import { prisma } from "@/lib/db";
import { assertCanAccessForm, ROLE_GROUPS } from "@/lib/tenant-scope";

const NON_INPUT_TYPES = new Set(["HEADING", "PARAGRAPH", "MEDIA", "DIVIDER", "PAGE_BREAK"]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const { id } = await context.params;

    const form = await prisma.form.findUnique({
      where: { id },
      include: {
        blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
      },
    });

    if (!form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }
    assertCanAccessForm(session, form);

    const query = request.nextUrl.searchParams.get("q")?.trim() || undefined;
    const fromDate = request.nextUrl.searchParams.get("from")?.trim() || undefined;
    const toDate = request.nextUrl.searchParams.get("to")?.trim() || undefined;

    const submittedAtFilter: Prisma.DateTimeFilter = {};
    if (fromDate) {
      const parsedFrom = new Date(`${fromDate}T00:00:00.000Z`);
      if (!Number.isNaN(parsedFrom.getTime())) submittedAtFilter.gte = parsedFrom;
    }
    if (toDate) {
      const parsedTo = new Date(`${toDate}T23:59:59.999Z`);
      if (!Number.isNaN(parsedTo.getTime())) submittedAtFilter.lte = parsedTo;
    }

    const responses = await prisma.formResponse.findMany({
      where: {
        formId: form.id,
        ...(Object.keys(submittedAtFilter).length > 0 ? { submittedAt: submittedAtFilter } : {}),
        ...(query
          ? {
              OR: [
                { respondentEmail: { contains: query, mode: "insensitive" } },
                {
                  answers: {
                    some: { valueText: { contains: query, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        answers: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { submittedAt: "desc" },
    });

    const inputBlocks = form.blocks.filter((b) => !NON_INPUT_TYPES.has(b.type));
    const headers = [
      "Response ID",
      "Submitted At (UTC)",
      "Respondent Email",
      "Score",
      ...inputBlocks.map((b) => b.label),
    ];

    const rows = responses.map((resp) => {
      const byBlockId = new Map(
        resp.answers.filter((a) => a.blockId).map((a) => [a.blockId!, a])
      );
      return [
        resp.id,
        resp.submittedAt.toISOString(),
        resp.respondentEmail ?? "",
        resp.totalScore ?? "",
        ...inputBlocks.map((b) => {
          const ans = byBlockId.get(b.id);
          if (!ans) return "";
          return ans.fileUrl ? `${ans.valueText ?? "File"} (${ans.fileUrl})` : ans.valueText ?? "";
        }),
      ];
    });

    const csv = buildSubmissionsCsv({ headers, rows });
    const safeFilename = `${form.slug}-submissions.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
