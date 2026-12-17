-- ============================================================================
-- Migration: Add Control Plane SSO, Account Types & Reseller Hierarchy to "tws-forms"
-- Safe and idempotent; preserves all existing rows.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS "tws-forms";

ALTER TABLE IF EXISTS "tws-forms".agencies
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'white_label_agency',
  ADD COLUMN IF NOT EXISTS parent_agency_id         UUID;

CREATE INDEX IF NOT EXISTS idx_forms_agencies_parent ON "tws-forms".agencies(parent_agency_id);

ALTER TABLE IF EXISTS "tws-forms".accounts
  ADD COLUMN IF NOT EXISTS external_organization_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type             TEXT NOT NULL DEFAULT 'direct_customer';

ALTER TABLE IF EXISTS "tws-forms".users
  ADD COLUMN IF NOT EXISTS external_auth_user_id UUID;

CREATE INDEX IF NOT EXISTS idx_forms_users_ext_auth ON "tws-forms".users(external_auth_user_id);
