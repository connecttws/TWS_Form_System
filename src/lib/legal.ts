import { z } from "zod";
import type { ResolvedTenantContext } from "@/types/tenant";

export const LEGAL_DOCUMENT_VERSION = "2026-12";
export const LEGAL_LAST_UPDATED_LABEL = "December 2026";
export const DEFAULT_FORM_CONSENT_TEXT =
  "I agree to the Privacy Policy and consent to having my submitted data processed.";

export interface LegalEntityContext {
  brandName: string;
  platformBrand: string;
  companyLegalName: string;
  companyAddress: string;
  legalEmail: string;
  supportEmail: string;
  primaryColor: string;
  isFullWhitelabel: boolean;
  isAgencyContext: boolean;
  resolvedHost: string;
}

/**
 * Resolves tenant- and white-label-aware legal entity details for Privacy, Terms, Cookies, and DPA pages.
 */
export function getLegalEntityContext(tenant: ResolvedTenantContext): LegalEntityContext {
  const isAgencyContext = tenant.scopeType === "AGENCY";
  const isFullWhitelabel = isAgencyContext && tenant.whitelabelMode === "FULL";

  const envCompanyName = process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME?.trim();
  const envAddress = process.env.NEXT_PUBLIC_COMPANY_ADDRESS?.trim();
  const envLegalEmail = process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL?.trim();
  const envSupportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

  const brandName = tenant.branding.brandName || "TWS Forms";
  const supportEmail = tenant.branding.supportEmail || envSupportEmail || "support@twsforms.com";

  return {
    brandName,
    platformBrand: isFullWhitelabel ? brandName : "TWS Forms",
    companyLegalName: isFullWhitelabel
      ? brandName
      : envCompanyName || "TWS (Tech With Strategy)",
    companyAddress:
      isFullWhitelabel
        ? `Published on ${tenant.resolvedHost} (contact ${supportEmail} for registered entity details)`
        : envAddress || "India (Configure NEXT_PUBLIC_COMPANY_ADDRESS for full street address)",
    legalEmail: isFullWhitelabel ? supportEmail : envLegalEmail || supportEmail,
    supportEmail,
    primaryColor: tenant.branding.primaryColor || "#4F46E5",
    isFullWhitelabel,
    isAgencyContext,
    resolvedHost: tenant.resolvedHost,
  };
}

export const registerComplianceSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  workspaceName: z.string().trim().min(2, "Workspace or business name is required").max(100),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: "You must accept the Terms of Service, Privacy Policy, and Cookie Policy.",
  }),
});

export const abuseReportSchema = z.object({
  accountSlug: z.string().trim().max(80).optional().default(""),
  formSlug: z.string().trim().max(80).optional().default(""),
  formUrl: z.string().trim().max(500).optional().default(""),
  reason: z.enum([
    "phishing",
    "spam",
    "malware",
    "sensitive_data",
    "harassment",
    "other",
  ]),
  details: z
    .string()
    .trim()
    .min(10, "Please describe the issue (at least 10 characters)")
    .max(2000),
  reporterEmail: z.string().trim().email("Valid email required").or(z.literal("")).optional(),
});
