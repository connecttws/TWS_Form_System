export type FormBlockType =
  | "HEADING"
  | "PARAGRAPH"
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "EMAIL"
  | "PHONE"
  | "MULTIPLE_CHOICE"
  | "CHECKBOXES"
  | "DROPDOWN"
  | "DATE_TIME"
  | "RATING"
  | "SCALE"
  | "FILE_UPLOAD"
  | "MEDIA"
  | "DIVIDER"
  | "PAGE_BREAK";

export interface FormBlockOption {
  id: string;
  label: string;
  value: string;
  score?: number;
  priceCents?: number;
}

export interface FormBlockValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  acceptedFileTypes?: string[];
  maxFileSizeMb?: number;
}

export interface FormBlockLogicRule {
  id: string;
  sourceBlockId: string;
  operator: "equals" | "not_equals" | "contains" | "greater_than" | "less_than";
  value: string;
  action: "show" | "hide";
}

export interface FormThemeConfig {
  primaryColor: string;
  backgroundColor: string;
  cardColor: string;
  textColor: string;
  fontFamily: "sans" | "serif" | "mono";
  borderRadius: "sm" | "md" | "lg";
  coverImageUrl?: string | null;
  logoUrl?: string | null;
}

export interface FormSettingsConfig {
  layoutMode?: "classic" | "one_by_one";
  autoAdvance?: boolean;
  passAnswersToRedirect?: boolean;
  submitLabel: string;
  afterSubmitAction: "thank_you" | "redirect";
  thankYouTitle: string;
  thankYouMessage: string;
  redirectUrl?: string | null;
  notifyOwnerOnSubmit: boolean;
  notificationEmail?: string | null;
  isAcceptingResponses: boolean;
  closedMessage?: string;
  showConsentCheckbox?: boolean;
  consentText?: string;
  privacyPolicyUrl?: string | null;
  showReportAbuse?: boolean;
  tags?: string[];
  implementationRecommendations?: string[];
}

export interface FormPlanLimits {
  maxForms?: number;
  maxSubmissionsPerMonth?: number;
  maxFileUploadMb?: number;
  allowsCustomDomain?: boolean;
  allowsFullWhitelabel?: boolean;
  allowsWebhooks?: boolean;
}
