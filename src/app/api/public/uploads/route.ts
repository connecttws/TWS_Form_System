import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".doc",
  ".docx",
  ".csv",
  ".xlsx",
  ".txt",
  ".zip",
]);

const BLOCKED_MIME_TYPES = new Set([
  "image/svg+xml",
  "text/html",
  "application/xhtml+xml",
  "application/javascript",
  "text/javascript",
  "application/x-msdownload",
]);

function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 80) || "upload.bin";
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit(`rl:upload:${ip}`, 30, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many file uploads. Please wait a minute." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const formId = String(formData.get("formId") ?? "").trim();
    const blockId = String(formData.get("blockId") ?? "").trim();

    if (!(file instanceof File) || !formId || !blockId) {
      return NextResponse.json(
        { error: "File, formId, and blockId are required." },
        { status: 400 }
      );
    }

    const block = await prisma.formBlock.findFirst({
      where: {
        id: blockId,
        formId,
        type: "FILE_UPLOAD",
        form: {
          status: "PUBLISHED",
          account: { status: "ACTIVE" },
        },
      },
      select: { id: true, validationJson: true },
    });

    if (!block) {
      return NextResponse.json(
        { error: "Upload target is unavailable or form is not published." },
        { status: 404 }
      );
    }

    const validation = (
      block.validationJson && typeof block.validationJson === "object"
        ? block.validationJson
        : {}
    ) as { maxFileSizeMb?: number; acceptedFileTypes?: string[] };

    const maxMb = Math.min(25, Math.max(1, validation.maxFileSizeMb ?? 10));
    if (file.size <= 0 || file.size > maxMb * 1024 * 1024) {
      return NextResponse.json(
        { error: `File size must be under ${maxMb} MB.` },
        { status: 400 }
      );
    }

    const safeName = sanitizeFilename(file.name);
    const ext = path.extname(safeName).toLowerCase();
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: "Unsupported file extension." },
        { status: 400 }
      );
    }

    const mime = (file.type || "").toLowerCase();
    if (mime && BLOCKED_MIME_TYPES.has(mime)) {
      return NextResponse.json(
        { error: "Blocked file content type." },
        { status: 400 }
      );
    }

    const uniqueName = `${crypto.randomUUID()}-${safeName}`;
    const targetDir = path.join(process.cwd(), "public", "uploads", "forms", formId);
    await mkdir(targetDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(targetDir, uniqueName), buffer);

    const fileUrl = `/uploads/forms/${formId}/${uniqueName}`;
    return NextResponse.json(
      {
        fileUrl,
        fileName: safeName,
        sizeBytes: file.size,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Public upload error:", error);
    return NextResponse.json({ error: "Unable to process file upload." }, { status: 500 });
  }
}

