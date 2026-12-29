-- ============================================================================
-- ADDITIVE MIGRATION: Per-Form CRM Integration Tokens & Lead Matching Columns
-- Safe to run multiple times (idempotent).
-- ============================================================================

ALTER TABLE "tws_forms"."form_responses"
  ADD COLUMN IF NOT EXISTS "respondent_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "external_lead_id" TEXT;

CREATE INDEX IF NOT EXISTS "idx_form_responses_account_email"
  ON "tws_forms"."form_responses" ("account_id", "respondent_email");

CREATE INDEX IF NOT EXISTS "idx_form_responses_account_phone"
  ON "tws_forms"."form_responses" ("account_id", "respondent_phone");

CREATE INDEX IF NOT EXISTS "idx_form_responses_account_lead"
  ON "tws_forms"."form_responses" ("account_id", "external_lead_id");

CREATE TABLE IF NOT EXISTS "tws_forms"."form_crm_tokens" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "account_id"   UUID NOT NULL REFERENCES "tws_forms"."accounts"("id") ON DELETE CASCADE,
  "form_id"      UUID REFERENCES "tws_forms"."forms"("id") ON DELETE CASCADE,
  "name"         TEXT NOT NULL DEFAULT 'CRM Integration',
  "token_prefix" TEXT NOT NULL,
  "token_hash"   TEXT NOT NULL UNIQUE,
  "is_active"    BOOLEAN NOT NULL DEFAULT true,
  "last_used_at" TIMESTAMPTZ,
  "created_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "revoked_at"   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS "idx_form_crm_tokens_account"
  ON "tws_forms"."form_crm_tokens" ("account_id", "is_active");

CREATE INDEX IF NOT EXISTS "idx_form_crm_tokens_form"
  ON "tws_forms"."form_crm_tokens" ("form_id", "is_active");
