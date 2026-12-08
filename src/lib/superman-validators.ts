import { z } from "zod";
import type { WhiteLabelMode } from "@/types/tenant";

export const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const commercialRulesSchema = z.object({
  minCustomerMonthlyPriceCents: z.number().int().min(0).default(0),
  maxDiscountPercent: z.number().int().min(0).max(100).default(20),
  maxCustomers: z.number().int().min(1).max(10000).default(50),
});

export const agencyBrandingSchema = z.object({
  brandName: z.string().min(2).max(80).optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{3,8}$/)
    .optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{3,8}$/)
    .optional(),
  supportEmail: z.string().email().optional(),
  emailSenderName: z.string().min(2).max(80).optional(),
  logoUrl: z.string().url().nullable().optional(),
  faviconUrl: z.string().url().nullable().optional(),
});

export const createAgencySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  whitelabelMode: z.enum(["FULL", "POWERED_BY_TWS"]).default("POWERED_BY_TWS"),
  customDomain: z.string().trim().min(3).max(120).nullable().optional(),
  domainVerified: z.boolean().optional().default(false),
  planId: z.string().uuid().nullable().optional(),
  adminName: z.string().min(2).max(100),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8).max(100),
  branding: agencyBrandingSchema.optional(),
  commercialRules: commercialRulesSchema.optional(),
});

export const updateAgencySchema = z.object({
  name: z.string().min(2).max(100).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING"]).optional(),
  whitelabelMode: z.enum(["FULL", "POWERED_BY_TWS"]).optional(),
  customDomain: z.string().trim().min(3).max(120).nullable().optional(),
  domainVerified: z.boolean().optional(),
  planId: z.string().uuid().nullable().optional(),
  branding: agencyBrandingSchema.optional(),
  commercialRules: commercialRulesSchema.optional(),
});

export const createDirectUserSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  ownerName: z.string().min(2).max(100),
  ownerEmail: z.string().email(),
  password: z.string().min(8).max(100),
  timezone: z.string().min(2).max(60).default("Asia/Kolkata"),
  planId: z.string().uuid().nullable().optional(),
});

export const updateDirectUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  timezone: z.string().min(2).max(60).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING"]).optional(),
  planId: z.string().uuid().nullable().optional(),
  subscriptionStatus: z.enum(["ACTIVE", "PAST_DUE", "CANCELLED", "TRIALING"]).optional(),
});

const planLimitsSchema = z.object({
  maxCustomers: z.number().int().min(0).optional(),
  maxForms: z.number().int().min(1).optional(),
  maxFormsPerCustomer: z.number().int().min(1).optional(),
  maxSubmissionsPerMonth: z.number().int().min(1).optional(),
  maxFileUploadMb: z.number().int().min(1).optional(),
  allowsCustomDomain: z.boolean().optional(),
  allowsWebhooks: z.boolean().optional(),
});

export const createPlanSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(50).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  scope: z.enum(["PLATFORM_AGENCY", "PLATFORM_DIRECT"]),
  priceMonthlyCents: z.number().int().min(0),
  currency: z.string().min(3).max(5).default("INR"),
  allowsFullWhitelabel: z.boolean().default(false),
  limitsJson: planLimitsSchema.default({}),
  isActive: z.boolean().default(true),
});

export const updatePlanSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  priceMonthlyCents: z.number().int().min(0).optional(),
  currency: z.string().min(3).max(5).optional(),
  allowsFullWhitelabel: z.boolean().optional(),
  limitsJson: planLimitsSchema.optional(),
  isActive: z.boolean().optional(),
});

export const templateBlockSeedSchema = z.object({
  pageIndex: z.number().int().min(0).default(0),
  sortOrder: z.number().int().min(0).default(0),
  type: z.enum([
    "HEADING",
    "PARAGRAPH",
    "SHORT_TEXT",
    "LONG_TEXT",
    "EMAIL",
    "PHONE",
    "MULTIPLE_CHOICE",
    "CHECKBOXES",
    "DROPDOWN",
    "DATE_TIME",
    "RATING",
    "SCALE",
    "FILE_UPLOAD",
    "MEDIA",
    "DIVIDER",
    "PAGE_BREAK",
  ]),
  label: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  placeholder: z.string().max(200).optional(),
  required: z.boolean().default(false),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        value: z.string().min(1),
        score: z.number().optional(),
        priceCents: z.number().int().optional(),
      })
    )
    .optional(),
});

export const createTemplateSchema = z.object({
  title: z.string().min(2).max(120),
  slug: z.string().min(2).max(60).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  category: z.string().min(2).max(60),
  useCase: z.string().min(2).max(120),
  description: z.string().min(4).max(400),
  sortOrder: z.number().int().min(0).default(11),
  isActive: z.boolean().default(true),
  blocksJson: z.array(templateBlockSeedSchema).min(1, "Template requires at least one block"),
});

export const updateTemplateSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  category: z.string().min(2).max(60).optional(),
  useCase: z.string().min(2).max(120).optional(),
  description: z.string().min(4).max(400).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  blocksJson: z.array(templateBlockSeedSchema).min(1).optional(),
});

export const updateIntegrationSchema = z.object({
  provider: z.enum([
    "EMAIL_SMTP_RESEND",
    "FILE_STORAGE_S3",
    "TWS_WHATSAPP_CONNECT",
    "BILLING_GATEWAY",
  ]),
  displayName: z.string().min(2).max(80).optional(),
  isEnabled: z.boolean(),
  configJson: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  secrets: z.record(z.string(), z.string()).optional(),
});

export function validateAgencyPlanEntitlement(
  requestedMode: WhiteLabelMode,
  plan: { allowsFullWhitelabel: boolean } | null
): { ok: true } | { ok: false; error: string } {
  if (requestedMode === "FULL" && plan && !plan.allowsFullWhitelabel) {
    return {
      ok: false,
      error: "Selected agency plan does not permit FULL white-label mode.",
    };
  }
  return { ok: true };
}
