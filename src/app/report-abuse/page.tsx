import { LegalDocumentLayout } from "@/components/legal/LegalDocumentLayout";
import { ReportAbuseForm } from "@/components/legal/ReportAbuseForm";
import { getLegalEntityContext } from "@/lib/legal";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function ReportAbusePage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; form?: string; url?: string }>;
}) {
  const [tenant, sp] = await Promise.all([getRequestTenant(), searchParams]);
  const entity = getLegalEntityContext(tenant);

  const accountSlug = (sp.account ?? "").slice(0, 80);
  const formSlug = (sp.form ?? "").slice(0, 80);
  const formUrl = (sp.url ?? "").slice(0, 500);

  return (
    <LegalDocumentLayout
      entity={entity}
      activePath="/report-abuse"
      title="Report Abuse or Phishing"
      subtitle="Flag any published form suspected of phishing, fraud, spam, or unlawful data collection."
    >
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Forms created on {entity.brandName} must comply with our Acceptable Use Policy. Never enter
        passwords, OTPs, or banking PINs into untrusted forms. Reports submitted here are logged
        for immediate Trust &amp; Safety review.
      </p>

      <ReportAbuseForm
        initialAccountSlug={accountSlug}
        initialFormSlug={formSlug}
        initialFormUrl={formUrl}
        primaryColor={entity.primaryColor}
      />
    </LegalDocumentLayout>
  );
}
