import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import {
  buildSubmissionsWhereFilter,
  querySerializedSubmissions,
} from "@/lib/submissions-query";
import { buildFormScopeFilter, ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET(request: NextRequest) {
  try {
    const session = await requireApiSession(ROLE_GROUPS.CUSTOMER);
    const scopeWhere = buildFormScopeFilter(session);

    const formId = request.nextUrl.searchParams.get("formId")?.trim() || undefined;
    const query = request.nextUrl.searchParams.get("q")?.trim() || undefined;
    const fromDate = request.nextUrl.searchParams.get("from")?.trim() || undefined;
    const toDate = request.nextUrl.searchParams.get("to")?.trim() || undefined;

    const where = buildSubmissionsWhereFilter({
      baseWhere: scopeWhere,
      formId,
      query,
      fromDate,
      toDate,
    });

    const responses = await querySerializedSubmissions({ where, take: 100 });

    return NextResponse.json({ responses });
  } catch (error) {
    return handleApiError(error);
  }
}
