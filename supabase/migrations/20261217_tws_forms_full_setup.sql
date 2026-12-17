-- ============================================================================
-- Full Idempotent Setup: TWS Form System in dedicated schema `"tws-forms"`
-- Matches prisma/schema.prisma for fresh Production DB1 or new environments.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS "tws-forms";
SET search_path TO "tws-forms", public;

DO $$ BEGIN CREATE TYPE "tws-forms"."role_type" AS ENUM ('SUPER_ADMIN', 'AGENCY_ADMIN', 'AGENCY_STAFF', 'CUSTOMER_ADMIN', 'CUSTOMER_STAFF'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."account_status" AS ENUM ('ACTIVE', 'SUSPENDED', 'PENDING'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."white_label_mode" AS ENUM ('FULL', 'POWERED_BY_TWS'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."plan_scope" AS ENUM ('PLATFORM_AGENCY', 'PLATFORM_DIRECT', 'AGENCY_CUSTOMER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."integration_provider" AS ENUM ('EMAIL_SMTP_RESEND', 'FILE_STORAGE_S3', 'TWS_WHATSAPP_CONNECT', 'BILLING_GATEWAY'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."form_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."form_block_type" AS ENUM ('HEADING', 'PARAGRAPH', 'SHORT_TEXT', 'LONG_TEXT', 'EMAIL', 'PHONE', 'MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN', 'DATE_TIME', 'RATING', 'SCALE', 'FILE_UPLOAD', 'MEDIA', 'DIVIDER', 'PAGE_BREAK'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "tws-forms"."form_integration_type" AS ENUM ('WEBHOOK', 'EMAIL_NOTIFY', 'TWS_WHATSAPP_CONNECT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "tws-forms"."plans" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "scope" "tws-forms"."plan_scope" NOT NULL,
    "agency_id" UUID,
    "price_monthly_cents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "limits_json" JSONB NOT NULL DEFAULT '{}',
    "allows_full_whitelabel" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."agencies" (
    "id" UUID NOT NULL,
    "external_organization_id" UUID,
    "account_type" TEXT NOT NULL DEFAULT 'white_label_agency',
    "parent_agency_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "tws-forms"."account_status" NOT NULL DEFAULT 'ACTIVE',
    "whitelabel_mode" "tws-forms"."white_label_mode" NOT NULL DEFAULT 'POWERED_BY_TWS',
    "custom_domain" TEXT,
    "domain_verified" BOOLEAN NOT NULL DEFAULT false,
    "branding_json" JSONB NOT NULL DEFAULT '{}',
    "commercial_rules_json" JSONB NOT NULL DEFAULT '{}',
    "plan_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "agencies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."accounts" (
    "id" UUID NOT NULL,
    "external_organization_id" UUID,
    "account_type" TEXT NOT NULL DEFAULT 'direct_customer',
    "agency_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "owner_email" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "notification_prefs_json" JSONB NOT NULL DEFAULT '{}',
    "status" "tws-forms"."account_status" NOT NULL DEFAULT 'ACTIVE',
    "plan_id" UUID,
    "subscription_status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."users" (
    "id" UUID NOT NULL,
    "external_auth_user_id" UUID,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "tws-forms"."role_type" NOT NULL,
    "agency_id" UUID,
    "account_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."form_templates" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "use_case" TEXT NOT NULL,
    "preview_image_url" TEXT,
    "blocks_json" JSONB NOT NULL DEFAULT '[]',
    "theme_json" JSONB NOT NULL DEFAULT '{}',
    "settings_json" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "form_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."forms" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "agency_id" UUID,
    "template_id" UUID,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "status" "tws-forms"."form_status" NOT NULL DEFAULT 'DRAFT',
    "theme_json" JSONB NOT NULL DEFAULT '{}',
    "settings_json" JSONB NOT NULL DEFAULT '{}',
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "submission_count" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "forms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."form_blocks" (
    "id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "page_index" INTEGER NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "type" "tws-forms"."form_block_type" NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "placeholder" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "default_value" TEXT,
    "options_json" JSONB NOT NULL DEFAULT '[]',
    "validation_json" JSONB NOT NULL DEFAULT '{}',
    "logic_json" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "form_blocks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."form_responses" (
    "id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "agency_id" UUID,
    "respondent_email" TEXT,
    "total_score" INTEGER,
    "calculated_total_cents" INTEGER,
    "metadata_json" JSONB NOT NULL DEFAULT '{}',
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "form_responses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."response_answers" (
    "id" UUID NOT NULL,
    "response_id" UUID NOT NULL,
    "block_id" UUID,
    "block_label_snapshot" TEXT NOT NULL,
    "block_type_snapshot" "tws-forms"."form_block_type" NOT NULL,
    "value_text" TEXT,
    "value_json" JSONB,
    "file_url" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "response_answers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."form_integrations" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "form_id" UUID,
    "type" "tws-forms"."form_integration_type" NOT NULL,
    "name" TEXT NOT NULL,
    "config_json" JSONB NOT NULL DEFAULT '{}',
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "form_integrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "impersonated_by" UUID,
    "agency_id" UUID,
    "account_id" UUID,
    "action" TEXT NOT NULL,
    "metadata_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tws-forms"."platform_integrations" (
    "id" UUID NOT NULL,
    "provider" "tws-forms"."integration_provider" NOT NULL,
    "display_name" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "config_json" JSONB NOT NULL DEFAULT '{}',
    "secrets_configured_map" JSONB NOT NULL DEFAULT '{}',
    "secrets_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_integrations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "plans_scope_slug_agency_id_key" ON "tws-forms"."plans"("scope", "slug", "agency_id");
CREATE UNIQUE INDEX IF NOT EXISTS "agencies_external_organization_id_key" ON "tws-forms"."agencies"("external_organization_id");
CREATE UNIQUE INDEX IF NOT EXISTS "agencies_slug_key" ON "tws-forms"."agencies"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "agencies_custom_domain_key" ON "tws-forms"."agencies"("custom_domain");
CREATE INDEX IF NOT EXISTS "agencies_custom_domain_idx" ON "tws-forms"."agencies"("custom_domain");
CREATE INDEX IF NOT EXISTS "agencies_parent_agency_id_idx" ON "tws-forms"."agencies"("parent_agency_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounts_external_organization_id_key" ON "tws-forms"."accounts"("external_organization_id");
CREATE INDEX IF NOT EXISTS "accounts_agency_id_idx" ON "tws-forms"."accounts"("agency_id");
CREATE INDEX IF NOT EXISTS "accounts_slug_idx" ON "tws-forms"."accounts"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "accounts_agency_id_slug_key" ON "tws-forms"."accounts"("agency_id", "slug");
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "tws-forms"."users"("email");
CREATE INDEX IF NOT EXISTS "users_agency_id_idx" ON "tws-forms"."users"("agency_id");
CREATE INDEX IF NOT EXISTS "users_account_id_idx" ON "tws-forms"."users"("account_id");
CREATE INDEX IF NOT EXISTS "users_external_auth_user_id_idx" ON "tws-forms"."users"("external_auth_user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "form_templates_slug_key" ON "tws-forms"."form_templates"("slug");
CREATE INDEX IF NOT EXISTS "form_templates_is_active_sort_order_idx" ON "tws-forms"."form_templates"("is_active", "sort_order");
CREATE INDEX IF NOT EXISTS "forms_agency_id_idx" ON "tws-forms"."forms"("agency_id");
CREATE INDEX IF NOT EXISTS "forms_account_id_status_idx" ON "tws-forms"."forms"("account_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "forms_account_id_slug_key" ON "tws-forms"."forms"("account_id", "slug");
CREATE INDEX IF NOT EXISTS "form_blocks_form_id_page_index_sort_order_idx" ON "tws-forms"."form_blocks"("form_id", "page_index", "sort_order");
CREATE INDEX IF NOT EXISTS "form_responses_form_id_submitted_at_idx" ON "tws-forms"."form_responses"("form_id", "submitted_at");
CREATE INDEX IF NOT EXISTS "form_responses_account_id_submitted_at_idx" ON "tws-forms"."form_responses"("account_id", "submitted_at");
CREATE INDEX IF NOT EXISTS "form_responses_agency_id_submitted_at_idx" ON "tws-forms"."form_responses"("agency_id", "submitted_at");
CREATE INDEX IF NOT EXISTS "response_answers_response_id_idx" ON "tws-forms"."response_answers"("response_id");
CREATE INDEX IF NOT EXISTS "response_answers_block_id_idx" ON "tws-forms"."response_answers"("block_id");
CREATE INDEX IF NOT EXISTS "form_integrations_account_id_idx" ON "tws-forms"."form_integrations"("account_id");
CREATE INDEX IF NOT EXISTS "form_integrations_form_id_idx" ON "tws-forms"."form_integrations"("form_id");
CREATE INDEX IF NOT EXISTS "audit_logs_agency_id_created_at_idx" ON "tws-forms"."audit_logs"("agency_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_account_id_created_at_idx" ON "tws-forms"."audit_logs"("account_id", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "platform_integrations_provider_key" ON "tws-forms"."platform_integrations"("provider");

DO $$ BEGIN ALTER TABLE "tws-forms"."plans" ADD CONSTRAINT "plans_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."agencies" ADD CONSTRAINT "agencies_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "tws-forms"."plans"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."accounts" ADD CONSTRAINT "accounts_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."accounts" ADD CONSTRAINT "accounts_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "tws-forms"."plans"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."users" ADD CONSTRAINT "users_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."users" ADD CONSTRAINT "users_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tws-forms"."accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."forms" ADD CONSTRAINT "forms_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tws-forms"."accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."forms" ADD CONSTRAINT "forms_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."forms" ADD CONSTRAINT "forms_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "tws-forms"."form_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_blocks" ADD CONSTRAINT "form_blocks_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "tws-forms"."forms"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_responses" ADD CONSTRAINT "form_responses_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "tws-forms"."forms"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_responses" ADD CONSTRAINT "form_responses_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tws-forms"."accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_responses" ADD CONSTRAINT "form_responses_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."response_answers" ADD CONSTRAINT "response_answers_response_id_fkey" FOREIGN KEY ("response_id") REFERENCES "tws-forms"."form_responses"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."response_answers" ADD CONSTRAINT "response_answers_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "tws-forms"."form_blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_integrations" ADD CONSTRAINT "form_integrations_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tws-forms"."accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."form_integrations" ADD CONSTRAINT "form_integrations_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "tws-forms"."forms"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "tws-forms"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."audit_logs" ADD CONSTRAINT "audit_logs_impersonated_by_fkey" FOREIGN KEY ("impersonated_by") REFERENCES "tws-forms"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."audit_logs" ADD CONSTRAINT "audit_logs_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "tws-forms"."agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "tws-forms"."audit_logs" ADD CONSTRAINT "audit_logs_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tws-forms"."accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
