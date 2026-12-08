import type { Prisma } from "@prisma/client";
import { tryDecryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";

interface RecordAuditInput {
  actorUserId: string;
  impersonatedBy?: string | null;
  agencyId?: string | null;
  accountId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: RecordAuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      impersonatedBy: input.impersonatedBy ?? null,
      agencyId: input.agencyId ?? null,
      accountId: input.accountId ?? null,
      action: input.action,
      metadataJson: (input.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export function maskSecretValues(secrets: unknown): Record<string, string> {
  const obj = (secrets && typeof secrets === "object" ? secrets : {}) as Record<string, unknown>;
  const masked: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(obj)) {
    if (typeof rawValue === "string" && rawValue.trim().length > 0) {
      const plain = tryDecryptSecret(rawValue.trim());
      const tail = plain.length > 4 ? plain.slice(-4) : "****";
      masked[key] = `••••••••${tail}`;
    } else {
      masked[key] = "";
    }
  }
  return masked;
}
