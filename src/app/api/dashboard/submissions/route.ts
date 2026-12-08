import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { buildFormScopeFilter, ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const scopeWhere = buildFormScopeFilter(session);

    const formId = request.nextUrl.searchParams.get("formId")?.trim() || undefined;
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

    const where: Prisma.FormResponseWhereInput = {
      ...scopeWhere,
      ...(formId ? { formId } : {}),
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
    };

    const responses = await prisma.formResponse.findMany({
      where,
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
      take: 100,
    });

    return NextResponse.json({ responses });
  } catch (error) {
    return handleApiError(error);
  }
}
