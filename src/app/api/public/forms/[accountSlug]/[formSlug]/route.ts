import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { resolveTenantByHost } from "@/lib/tenant-resolver";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ accountSlug: string; formSlug: string }> }
) {
  try {
    const { accountSlug, formSlug } = await context.params;
    const host =
      request.headers.get("x-tws-host") ??
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host");
    const tenant = await resolveTenantByHost(host);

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
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        themeJson: true,
        settingsJson: true,
        blocks: {
          orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }],
          select: {
            id: true,
            pageIndex: true,
            sortOrder: true,
            type: true,
            label: true,
            description: true,
            placeholder: true,
            required: true,
            defaultValue: true,
            optionsJson: true,
            validationJson: true,
          },
        },
      },
    });

    if (!form) {
      return NextResponse.json(
        { error: "Form not found or not published." },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json({ form }, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Public form schema error:", error);
    return NextResponse.json(
      { error: "Unable to load form schema." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
