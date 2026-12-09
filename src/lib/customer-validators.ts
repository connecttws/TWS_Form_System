import { z } from "zod";
import { isSafeWebhookUrl } from "@/lib/security";
import { slugRegex } from "@/lib/superman-validators";

export const createBlankFormSchema = z.object({
  title: z.string().trim().min(2, "Form title must be at least 2 characters").max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  description: z.string().trim().max(400).optional(),
});

export const cloneFromTemplateSchema = z.object({
  templateId: z.string().uuid(),
  title: z.string().trim().min(2).max(120).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  layoutMode: z.enum(["classic", "one_by_one"]).optional(),
});

export const updateFormMetaSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  description: z.string().trim().max(400).nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  themeJson: z.record(z.string(), z.unknown()).optional(),
  settingsJson: z.record(z.string(), z.unknown()).optional(),
});

export const updateAccountSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  timezone: z.string().trim().min(2).max(60),
  notifyOnSubmission: z.boolean().default(true),
  notificationEmail: z.string().trim().email().or(z.literal("")).optional(),
});

export const createFormIntegrationSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    formId: z.string().uuid().nullable().optional(),
    type: z.enum(["WEBHOOK", "EMAIL_NOTIFY", "TWS_WHATSAPP_CONNECT"]),
    configJson: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    isEnabled: z.boolean().default(true),
  })
  .superRefine((val, ctx) => {
    if (val.type === "WEBHOOK") {
      const url = typeof val.configJson.url === "string" ? val.configJson.url : "";
      if (!isSafeWebhookUrl(url)) {
        ctx.addIssue({
          code: "custom",
          message: "Webhook URL must be a public HTTP(S) address (private/loopback targets blocked).",
        });
      }
    }
  });

export function validatePlanFormLimit(
  currentFormCount: number,
  limitsJson: unknown
): { ok: true } | { ok: false; error: string } {
  const limits = (limitsJson && typeof limitsJson === "object" ? limitsJson : {}) as {
    maxForms?: number;
    maxFormsPerCustomer?: number;
  };
  const cap = limits.maxForms ?? limits.maxFormsPerCustomer;
  if (typeof cap === "number" && currentFormCount >= cap) {
    return {
      ok: false,
      error: `Your current plan allows up to ${cap} forms. Upgrade your plan to create more.`,
    };
  }
  return { ok: true };
}
