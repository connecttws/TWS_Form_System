import { notFound } from "next/navigation";
import { FormBuilderWorkspace, type BuilderInitialForm } from "@/components/builder/FormBuilderWorkspace";
import { requirePageSession } from "@/lib/auth";
import type { BuilderBlockState } from "@/lib/block-catalog";
import { prisma } from "@/lib/db";
import { assertCanAccessForm } from "@/lib/tenant-scope";
import type { FormSettingsConfig, FormThemeConfig } from "@/types/forms";

export default async function FormBuilderPage(context: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePageSession(["CUSTOMER_ADMIN", "CUSTOMER_STAFF"]);
  const { id } = await context.params;

  const form = await prisma.form.findUnique({
    where: { id },
    include: {
      account: { select: { slug: true } },
      blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
    },
  });

  if (!form) {
    notFound();
  }
  assertCanAccessForm(session, form);

  const defaultTheme: FormThemeConfig = {
    primaryColor: "#4F46E5",
    backgroundColor: "#F8FAFC",
    cardColor: "#FFFFFF",
    textColor: "#0F172A",
    fontFamily: "sans",
    borderRadius: "lg",
    coverImageUrl: null,
    logoUrl: null,
  };

  const defaultSettings: FormSettingsConfig = {
    layoutMode: "one_by_one",
    autoAdvance: true,
    passAnswersToRedirect: false,
    submitLabel: "Submit",
    afterSubmitAction: "thank_you",
    thankYouTitle: "Thank you!",
    thankYouMessage: "Your response has been recorded.",
    redirectUrl: null,
    notifyOwnerOnSubmit: true,
    notificationEmail: null,
    isAcceptingResponses: true,
    showConsentCheckbox: false,
    consentText: "I agree to the Privacy Policy and consent to having my submitted data processed.",
    privacyPolicyUrl: null,
    showReportAbuse: true,
  };

  const initialForm: BuilderInitialForm = {
    id: form.id,
    title: form.title,
    slug: form.slug,
    description: form.description,
    status: form.status,
    accountSlug: form.account.slug,
    themeJson: {
      ...defaultTheme,
      ...((form.themeJson && typeof form.themeJson === "object"
        ? form.themeJson
        : {}) as Partial<FormThemeConfig>),
    },
    settingsJson: {
      ...defaultSettings,
      ...((form.settingsJson && typeof form.settingsJson === "object"
        ? form.settingsJson
        : {}) as Partial<FormSettingsConfig>),
    },
    blocks: form.blocks.map((b) => ({
      clientId: b.id,
      id: b.id,
      pageIndex: b.pageIndex,
      sortOrder: b.sortOrder,
      type: b.type,
      label: b.label,
      description: b.description ?? "",
      placeholder: b.placeholder ?? "",
      required: b.required,
      defaultValue: b.defaultValue ?? "",
      optionsJson: Array.isArray(b.optionsJson)
        ? (b.optionsJson as unknown as BuilderBlockState["optionsJson"])
        : [],
      validationJson:
        b.validationJson && typeof b.validationJson === "object"
          ? (b.validationJson as unknown as BuilderBlockState["validationJson"])
          : {},
      logicJson: Array.isArray(b.logicJson)
        ? (b.logicJson as unknown as BuilderBlockState["logicJson"])
        : [],
    })),
  };

  return <FormBuilderWorkspace initialForm={initialForm} />;
}
