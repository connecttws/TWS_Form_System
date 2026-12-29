import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  PublicFormRunner,
  type PublicFormBlock,
} from "@/components/public/PublicFormRunner";
import { prisma } from "@/lib/db";
import { getRequestTenant } from "@/lib/request-tenant";
import type { FormSettingsConfig, FormThemeConfig } from "@/types/forms";

export async function generateMetadata(context: {
  params: Promise<{ accountSlug: string; formSlug: string }>;
}): Promise<Metadata> {
  const { accountSlug, formSlug } = await context.params;
  const form = await prisma.form.findFirst({
    where: { slug: formSlug, status: "PUBLISHED", account: { slug: accountSlug } },
    select: { title: true, description: true },
  });
  return {
    title: form?.title ?? "TWS Forms",
    description: form?.description ?? "Powered by TWS Forms",
  };
}

export default async function PublicFormPage(context: {
  params: Promise<{ accountSlug: string; formSlug: string }>;
}) {
  const { accountSlug, formSlug } = await context.params;
  const tenant = await getRequestTenant();

  const form = await prisma.form.findFirst({
    where: {
      slug: formSlug,
      status: "PUBLISHED",
      account: {
        slug: accountSlug,
        status: "ACTIVE",
        ...(tenant.agencyId ? { agencyId: tenant.agencyId } : {}),
      },
    },
    include: {
      account: {
        select: {
          id: true,
          slug: true,
          agency: {
            select: {
              name: true,
              whitelabelMode: true,
              brandingJson: true,
            },
          },
        },
      },
      blocks: { orderBy: [{ pageIndex: "asc" }, { sortOrder: "asc" }] },
    },
  });

  if (!form) {
    notFound();
  }

  // Record view non-blockingly
  void prisma.form
    .update({
      where: { id: form.id },
      data: { viewCount: { increment: 1 } },
    })
    .catch(() => {});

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

  const theme: FormThemeConfig = {
    ...defaultTheme,
    ...((form.themeJson && typeof form.themeJson === "object"
      ? form.themeJson
      : {}) as Partial<FormThemeConfig>),
  };

  const settings: FormSettingsConfig = {
    ...defaultSettings,
    ...((form.settingsJson && typeof form.settingsJson === "object"
      ? form.settingsJson
      : {}) as Partial<FormSettingsConfig>),
  };

  if (settings.isAcceptingResponses === false) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-xs space-y-2">
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{form.title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {settings.closedMessage || "This form is currently closed and not accepting responses."}
          </p>
        </div>
      </main>
    );
  }

  const agency = form.account.agency;
  const agencyBrandName =
    agency?.brandingJson &&
    typeof agency.brandingJson === "object" &&
    typeof (agency.brandingJson as Record<string, unknown>).brandName === "string"
      ? ((agency.brandingJson as Record<string, unknown>).brandName as string)
      : agency?.name;

  const footerBrandText =
    agency?.whitelabelMode === "FULL"
      ? null
      : agencyBrandName
        ? `Powered by ${agencyBrandName}`
        : "Powered by TWS Forms";

  const showTwsLogoFooter = agency?.whitelabelMode !== "FULL";

  return (
    <PublicFormRunner
      formId={form.id}
      accountSlug={form.account.slug}
      formSlug={form.slug}
      title={form.title}
      theme={theme}
      settings={settings}
      blocks={form.blocks as unknown as PublicFormBlock[]}
      footerBrandText={footerBrandText}
      showTwsLogoFooter={showTwsLogoFooter}
    />
  );
}

