import { LegalDocumentLayout } from "@/components/legal/LegalDocumentLayout";
import { getLegalEntityContext } from "@/lib/legal";
import { getRequestTenant } from "@/lib/request-tenant";

export default async function CookiePolicyPage() {
  const tenant = await getRequestTenant();
  const entity = getLegalEntityContext(tenant);

  return (
    <LegalDocumentLayout
      entity={entity}
      activePath="/cookies"
      title="Cookie & Local Storage Policy"
      subtitle={`Essential cookies and browser storage used by ${entity.brandName}.`}
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          1. Strictly Necessary Session Cookie
        </h2>
        <p>
          {entity.brandName} uses only a strictly necessary authentication cookie for signed-in
          administrators and workspace users. Public form respondents do not require an account and
          do not receive advertising or cross-site tracking cookies from our platform.
        </p>

        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-semibold">Key / Name</th>
                <th className="py-2 pr-4 font-semibold">Storage</th>
                <th className="py-2 pr-4 font-semibold">Purpose</th>
                <th className="py-2 font-semibold">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-4 font-mono">tws_forms_session</td>
                <td className="py-2.5 pr-4">HttpOnly Cookie</td>
                <td className="py-2.5 pr-4">
                  Authenticates signed-in workspace, agency, and platform sessions securely (SameSite=Lax).
                </td>
                <td className="py-2.5">7 days (cleared on sign-out)</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono">tws-forms-theme</td>
                <td className="py-2.5 pr-4">Browser localStorage</td>
                <td className="py-2.5 pr-4">
                  Remembers your Light / Dark mode UI preference without server tracking.
                </td>
                <td className="py-2.5">Persistent until cleared</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          2. Third-Party Embeds &amp; Tracking
        </h2>
        <p>
          If a workspace owner embeds this form inside their own landing page or configures a
          post-submission redirect URL, that external website&apos;s own cookie policy applies when
          visitors interact with the parent page or destination site.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          3. Managing Browser Cookies
        </h2>
        <p>
          You can clear or block cookies and <span className="font-mono">localStorage</span> at any
          time via your browser settings. Blocking strictly necessary cookies will prevent signing
          in to the dashboard. Contact{" "}
          <a href={`mailto:${entity.supportEmail}`} className="underline font-medium">
            {entity.supportEmail}
          </a>{" "}
          for questions.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
