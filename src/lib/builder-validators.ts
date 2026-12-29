import { z } from "zod";
import { isSafeHttpUrl } from "@/lib/security";
import { slugRegex } from "@/lib/superman-validators";
import type { FormBlockType } from "@/types/forms";

export const formBlockTypeEnum = z.enum([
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
]);

export const builderOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(200),
  value: z.string().min(1).max(120),
  score: z.number().optional(),
  priceCents: z.number().int().optional(),
});

export const builderValidationSchema = z
  .object({
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(1).optional(),
    min: z.number().int().optional(),
    max: z.number().int().optional(),
    pattern: z.string().max(200).optional(),
    acceptedFileTypes: z.array(z.string()).optional(),
    maxFileSizeMb: z.number().int().min(1).max(100).optional(),
  })
  .default({});

export const builderLogicRuleSchema = z.object({
  id: z.string().min(1),
  sourceBlockId: z.string().min(1),
  operator: z.enum(["equals", "not_equals", "contains", "greater_than", "less_than"]),
  value: z.string(),
  action: z.enum(["show", "hide"]),
});

export const builderBlockInputSchema = z.object({
  id: z.string().uuid().optional(),
  pageIndex: z.number().int().min(0).default(0),
  sortOrder: z.number().int().min(0).default(0),
  type: formBlockTypeEnum,
  label: z.string().trim().min(1, "Block label cannot be empty").max(250),
  description: z.string().max(600).nullable().optional(),
  placeholder: z.string().max(250).nullable().optional(),
  required: z.boolean().default(false),
  defaultValue: z.string().max(300).nullable().optional(),
  optionsJson: z.array(builderOptionSchema).default([]),
  validationJson: builderValidationSchema,
  logicJson: z.array(builderLogicRuleSchema).default([]),
});

const optionalSafeHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => val === "" || isSafeHttpUrl(val), "Must be a valid http:// or https:// URL")
  .nullable()
  .optional();

export const builderThemeSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).default("#4F46E5"),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).default("#F8FAFC"),
  cardColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).default("#FFFFFF"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).default("#0F172A"),
  fontFamily: z.enum(["sans", "serif", "mono"]).default("sans"),
  borderRadius: z.enum(["sm", "md", "lg"]).default("lg"),
  coverImageUrl: optionalSafeHttpUrlSchema,
  logoUrl: optionalSafeHttpUrlSchema,
});

export const builderSettingsSchema = z.object({
  layoutMode: z.enum(["classic", "one_by_one"]).default("classic"),
  autoAdvance: z.boolean().default(true),
  passAnswersToRedirect: z.boolean().default(false),
  submitLabel: z.string().trim().min(1).max(60).default("Submit"),
  afterSubmitAction: z.enum(["thank_you", "redirect"]).default("thank_you"),
  thankYouTitle: z.string().trim().min(1).max(160).default("Thank you!"),
  thankYouMessage: z.string().trim().max(500).default("Your response has been recorded."),
  redirectUrl: optionalSafeHttpUrlSchema,
  notifyOwnerOnSubmit: z.boolean().default(true),
  notificationEmail: z.string().email().or(z.literal("")).nullable().optional(),
  isAcceptingResponses: z.boolean().default(true),
  closedMessage: z.string().max(300).optional(),
  showConsentCheckbox: z.boolean().default(false),
  consentText: z.string().trim().max(300).optional(),
  privacyPolicyUrl: optionalSafeHttpUrlSchema,
  showReportAbuse: z.boolean().default(true),
});

export const saveFormBuilderSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().max(400).nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  themeJson: builderThemeSchema,
  settingsJson: builderSettingsSchema,
  blocks: z.array(builderBlockInputSchema).min(1, "Form must have at least one block"),
});

/**
 * Computes sequential sortOrder and increments pageIndex after every PAGE_BREAK block.
 */
export function normalizeBuilderBlocksOrder<T extends { type: FormBlockType }>(
  blocks: T[]
): Array<T & { pageIndex: number; sortOrder: number }> {
  let currentPage = 0;
  return blocks.map((block, index) => {
    const normalized = {
      ...block,
      pageIndex: currentPage,
      sortOrder: index,
    };
    if (block.type === "PAGE_BREAK") {
      currentPage += 1;
    }
    return normalized;
  });
}
