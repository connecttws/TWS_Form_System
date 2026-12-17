-- ============================================================================
-- Migration: Add Control Plane SSO, Account Types & Reseller Hierarchy to `tws_forms`
-- Safe and idempotent; preserves all existing rows on both `tws_forms` and legacy `tws-forms`.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS "tws_forms";

ALTER TABLE IF EXISTS "tws_forms".agencies
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'white_label_agency',
  ADD COLUMN IF NOT EXISTS parent_agency_id         UUID;

ALTER TABLE IF EXISTS "tws_forms".accounts
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'direct_customer';

ALTER TABLE IF EXISTS "tws_forms".users
  ADD COLUMN IF NOT EXISTS external_auth_user_id UUID;

DO $$
BEGIN
  IF to_regclass('"tws_forms".agencies') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_forms_agencies_parent ON "tws_forms".agencies(parent_agency_id);
  END IF;
  IF to_regclass('"tws_forms".users') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_forms_users_ext_auth ON "tws_forms".users(external_auth_user_id);
  END IF;
END $$;

-- Legacy schema `"tws-forms"` fallback
ALTER TABLE IF EXISTS "tws-forms".agencies
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'white_label_agency',
  ADD COLUMN IF NOT EXISTS parent_agency_id         UUID;

ALTER TABLE IF EXISTS "tws-forms".accounts
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'direct_customer';

ALTER TABLE IF EXISTS "tws-forms".users
  ADD COLUMN IF NOT EXISTS external_auth_user_id UUID;
