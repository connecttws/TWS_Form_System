import { LegalDocumentLayout } from "@/components/legal/LegalDocumentLayout";
import { getLegalEntityContext } from "@/lib/legal";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function DpaPage() {
  const tenant = await getRequestTenant();
  const entity = getLegalEntityContext(tenant);

  return (
    <LegalDocumentLayout
      entity={entity}
      activePath="/dpa"
      title="Data Processing Addendum (DPA)"
      subtitle={`Processor commitments for customer and agency form submission data on ${entity.brandName}.`}
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          1. Parties &amp; Roles
        </h2>
        <p>
          Under this Data Processing Addendum, the subscribing Customer (or White-Label Agency acting
          for its end clients) is the <strong>Data Controller</strong>, and{" "}
          <strong>{entity.companyLegalName}</strong> acts as the <strong>Data Processor</strong>{" "}
          for form definitions, submission responses, and uploaded records processed through{" "}
          {entity.brandName}.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          2. Processing Instructions &amp; Confidentiality
        </h2>
        <p>
          Processor handles personal data solely to render published forms, store submitted
          answers, provide CSV exports, and execute integrations configured by the Controller (such
          as owner email alerts, webhooks, or post-submit URL handoffs).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          3. Technical &amp; Organizational Security Measures
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Multi-tenant row/account scoping enforced across APIs and queries.</li>
          <li>Encryption of sensitive integration secrets (AES-256-GCM) and password hashing (bcrypt).</li>
          <li>XSS URL sanitization, SSRF IP/DNS validation for webhooks, and rate limiting.</li>
          <li>Immutable security/audit logs for administrative actions and abuse reports.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          4. Data Subject Requests &amp; Deletion
        </h2>
        <p>
          Controllers can export (CSV) or delete individual submission records directly from the
          Submissions console. For full workspace erasure or compliance inquiries, email{" "}
          <a href={`mailto:${entity.legalEmail}`} className="underline font-medium">
            {entity.legalEmail}
          </a>
          .
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
