import crypto from "node:crypto";
import { extractSchemaFromUrl, prisma } from "@/lib/db";

const globalTokenSchema = globalThis as typeof globalThis & {
  __twsFormsCrmTokenSchemaEnsured?: boolean;
  __twsFormsCrmTokenSchemaPromise?: Promise<void> | null;
};

export function normalizePhoneDigits(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return digits;
}

export function normalizePhoneTail10(raw?: string | null): string | null {
  const digits = normalizePhoneDigits(raw);
  if (!digits) return null;
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export async function ensureFormCrmIntegrationSchema(): Promise<void> {
  if (globalTokenSchema.__twsFormsCrmTokenSchemaEnsured) return;
  if (globalTokenSchema.__twsFormsCrmTokenSchemaPromise) {
    return globalTokenSchema.__twsFormsCrmTokenSchemaPromise;
  }

  const p = (async () => {
    try {
      const schema = extractSchemaFromUrl(process.env.DATABASE_URL ?? "tws_forms");
      const qSchema = `"${schema.replace(/"/g, "")}"`;

      await prisma.$executeRawUnsafe(`
        ALTER TABLE ${qSchema}."form_responses"
          ADD COLUMN IF NOT EXISTS "respondent_phone" TEXT,
          ADD COLUMN IF NOT EXISTS "external_lead_id" TEXT;
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS ${qSchema}."form_crm_tokens" (
          "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "account_id"   UUID NOT NULL REFERENCES ${qSchema}."accounts"("id") ON DELETE CASCADE,
          "form_id"      UUID REFERENCES ${qSchema}."forms"("id") ON DELETE CASCADE,
          "name"         TEXT NOT NULL DEFAULT 'CRM Integration',
          "token_prefix" TEXT NOT NULL,
          "token_hash"   TEXT NOT NULL UNIQUE,
          "is_active"    BOOLEAN NOT NULL DEFAULT true,
          "last_used_at" TIMESTAMPTZ,
          "created_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          "revoked_at"   TIMESTAMPTZ
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "idx_form_crm_tokens_account"
          ON ${qSchema}."form_crm_tokens" ("account_id", "is_active");
        CREATE INDEX IF NOT EXISTS "idx_form_crm_tokens_form"
          ON ${qSchema}."form_crm_tokens" ("form_id", "is_active");
        CREATE INDEX IF NOT EXISTS "idx_form_responses_account_email"
          ON ${qSchema}."form_responses" ("account_id", "respondent_email");
        CREATE INDEX IF NOT EXISTS "idx_form_responses_account_phone"
          ON ${qSchema}."form_responses" ("account_id", "respondent_phone");
        CREATE INDEX IF NOT EXISTS "idx_form_responses_account_lead"
          ON ${qSchema}."form_responses" ("account_id", "external_lead_id");
      `);

      globalTokenSchema.__twsFormsCrmTokenSchemaEnsured = true;
    } catch (err) {
      console.warn("[Form CRM Schema Ensure]", err instanceof Error ? err.message : err);
    } finally {
      globalTokenSchema.__twsFormsCrmTokenSchemaPromise = null;
    }
  })();

  globalTokenSchema.__twsFormsCrmTokenSchemaPromise = p;
  return p;
}

export function hashFormCrmToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateFormCrmToken(): {
  rawToken: string;
  tokenPrefix: string;
  tokenHash: string;
} {
  const rawToken = `tws_frm_${crypto.randomBytes(24).toString("hex")}`;
  const tokenPrefix = `${rawToken.slice(0, 14)}...${rawToken.slice(-4)}`;
  const tokenHash = hashFormCrmToken(rawToken);
  return { rawToken, tokenPrefix, tokenHash };
}

export interface VerifiedFormCrmToken {
  tokenId: string;
  accountId: string;
  externalOrganizationId: string | null;
  accountName: string;
  accountSlug: string;
  formId: string | null;
  formTitle: string | null;
  formSlug: string | null;
}

export async function verifyFormCrmBearerToken(
  authHeader: string | null
): Promise<VerifiedFormCrmToken | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const rawToken = authHeader.slice("Bearer ".length).trim();
  if (!rawToken || !rawToken.startsWith("tws_frm_")) {
    return null;
  }

  await ensureFormCrmIntegrationSchema();
  const tokenHash = hashFormCrmToken(rawToken);

  const record = await prisma.formCrmToken.findUnique({
    where: { tokenHash },
    include: {
      account: {
        select: {
          id: true,
          externalOrganizationId: true,
          name: true,
          slug: true,
          status: true,
        },
      },
      form: {
        select: {
          id: true,
          title: true,
          slug: true,
        },
      },
    },
  });

  if (!record || !record.isActive || record.account.status !== "ACTIVE") {
    return null;
  }

  void prisma.formCrmToken
    .update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  return {
    tokenId: record.id,
    accountId: record.accountId,
    externalOrganizationId: record.account.externalOrganizationId ?? null,
    accountName: record.account.name,
    accountSlug: record.account.slug,
    formId: record.form?.id ?? record.formId ?? null,
    formTitle: record.form?.title ?? null,
    formSlug: record.form?.slug ?? null,
  };
}
