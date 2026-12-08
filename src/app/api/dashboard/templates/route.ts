import { NextResponse } from "next/server";
import { handleApiError, requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { ROLE_GROUPS } from "@/lib/tenant-scope";

export async function GET() {
  try {
    await requireApiSession(ROLE_GROUPS.CUSTOMER);

    const templates = await prisma.formTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ templates });
  } catch (error) {
    return handleApiError(error);
  }
}
