import { LegalDocumentLayout } from "@/components/legal/LegalDocumentLayout";
import { getLegalEntityContext } from "@/lib/legal";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function PrivacyPolicyPage() {
  const tenant = await getRequestTenant();
  const entity = getLegalEntityContext(tenant);

  return (
    <LegalDocumentLayout
      entity={entity}
      activePath="/privacy"
      title="Privacy Policy"
      subtitle={`How ${entity.brandName} collects, processes, and safeguards workspace and form submission data.`}
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          1. Scope &amp; Roles (Controller vs. Processor)
        </h2>
        <p>
          This Privacy Policy explains how <strong>{entity.companyLegalName}</strong> (&ldquo;{entity.brandName}&rdquo;)
          handles personal information across dashboards, form builders, and hosted public forms on{" "}
          <span className="font-mono">{entity.resolvedHost}</span>.
        </p>
        <p>
          For workspace registration, account billing, and platform security logs,{" "}
          {entity.companyLegalName} acts as a Data Controller. For responses collected through forms
          created by our customers or white-label agencies, the workspace owner/agency acts as the
          Data Controller and {entity.platformBrand} processes submissions strictly on their behalf
          under our Data Processing Addendum.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          2. Information We Process
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Account &amp; Workspace Data:</strong> Name, work email, workspace/agency name,
            hashed password credentials, branding preferences, and Terms acceptance timestamps.
          </li>
          <li>
            <strong>Form Respondent Submissions:</strong> Field answers, optional contact email/phone,
            quiz/audit scores, consent status, and any files attached to a published form.
          </li>
          <li>
            <strong>Technical &amp; Abuse-Prevention Metadata:</strong> Host header, browser{" "}
            <span className="font-mono">userAgent</span>, referring page (<span className="font-mono">referer</span>),
            and transient IP address counters used strictly for rate limiting and spam/abuse protection.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          3. How Data Is Used &amp; Shared
        </h2>
        <p>
          We do not sell personal data. Information is used exclusively to operate the form builder,
          deliver submissions to the workspace owner, send configured email notifications or outbound
          webhooks, redirect respondents to owner-configured destinations (such as booking calendars
          when enabled), and enforce platform security.
        </p>
        <p>
          Infrastructure sub-processors may include managed cloud hosting, PostgreSQL database
          providers, Redis rate-limit/cache providers, and transactional email delivery providers
          (such as Resend) configured for the workspace.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          4. Security &amp; Retention
        </h2>
        <p>
          Integration secrets are encrypted at rest, outbound webhooks are protected against SSRF
          and unsafe URL schemes, session cookies are marked <span className="font-mono">HttpOnly</span>,
          and tenant records are isolated per agency and customer account. Workspace administrators
          can export or delete individual submissions from their dashboard at any time.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          5. Your Rights &amp; Contact
        </h2>
        <p>
          Depending on applicable law (including India&apos;s DPDP Act, GDPR, or CCPA), you may
          request access, correction, export, or deletion of personal data. If you submitted a public
          form, please contact the organization that published the form first; for platform or
          account privacy inquiries, contact{" "}
          <a href={`mailto:${entity.legalEmail}`} className="underline font-medium">
            {entity.legalEmail}
          </a>
          .
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
