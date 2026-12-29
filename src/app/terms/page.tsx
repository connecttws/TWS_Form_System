import { LegalDocumentLayout } from "@/components/legal/LegalDocumentLayout";
import { getLegalEntityContext } from "@/lib/legal";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function TermsOfServicePage() {
  const tenant = await getRequestTenant();
  const entity = getLegalEntityContext(tenant);

  return (
    <LegalDocumentLayout
      entity={entity}
      activePath="/terms"
      title="Terms of Service & Acceptable Use Policy"
      subtitle={`Binding terms governing access to ${entity.brandName}, white-label portals, and hosted forms.`}
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          1. Agreement to Terms
        </h2>
        <p>
          By creating an account or operating a workspace on <strong>{entity.brandName}</strong>{" "}
          (operated by {entity.companyLegalName}), you agree to these Terms of Service, our Privacy
          Policy, Cookie Policy, and Data Processing Addendum.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          2. Accounts &amp; White-Label Agencies
        </h2>
        <p>
          Workspace owners are responsible for keeping credentials confidential and ensuring all form
          fields, redirects, and webhooks created under their account comply with applicable privacy
          and consumer protection laws. White-label agencies reselling access to sub-customers must
          maintain accurate customer billing/limits and display appropriate legal notices to their
          clients and respondents.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          3. Acceptable Use Policy (Prohibited Forms)
        </h2>
        <p>You may NOT use {entity.brandName} to create, host, or distribute forms that:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Solicit passwords, OTPs, banking PINs, payment card numbers, CVVs, or impersonate third
            parties (phishing or credential harvesting).
          </li>
          <li>
            Collect regulated health, financial, or biometric records where specialized statutory
            certification (such as HIPAA BAA or PCI-DSS) is required without written authorization.
          </li>
          <li>
            Distribute malware, spam, fraudulent sweepstakes, unlawful surveillance, or abusive/illegal content.
          </li>
        </ul>
        <p>
          We reserve the right to immediately unpublish forms or suspend accounts that violate this
          Acceptable Use Policy or trigger verified abuse reports.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          4. Intellectual Property &amp; Customer Content
        </h2>
        <p>
          Customers retain full ownership of the forms they build and the submission data they
          collect. {entity.companyLegalName} retains ownership of the underlying software,
          templates, and platform infrastructure.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          5. Disclaimers &amp; Limitation of Liability
        </h2>
        <p>
          The service is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; To the maximum
          extent permitted by law, {entity.companyLegalName} shall not be liable for indirect,
          incidental, or consequential damages arising from customer-created form content, external
          redirect targets, or third-party webhooks. Questions may be directed to{" "}
          <a href={`mailto:${entity.legalEmail}`} className="underline font-medium">
            {entity.legalEmail}
          </a>
          .
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
