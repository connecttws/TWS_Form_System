import Link from "next/link";
import { FileText } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LEGAL_DOCUMENT_VERSION, LEGAL_LAST_UPDATED_LABEL, type LegalEntityContext } from "@/lib/legal";

interface LegalDocumentLayoutProps {
  entity: LegalEntityContext;
  activePath: "/privacy" | "/terms" | "/cookies" | "/dpa" | "/report-abuse";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const LEGAL_NAV = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & AUP" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/dpa", label: "DPA" },
  { href: "/report-abuse", label: "Report Abuse" },
] as const;

export function LegalDocumentLayout({
  entity,
  activePath,
  title,
  subtitle,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="tws-app-header border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
              style={{ backgroundColor: entity.primaryColor }}
            >
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{entity.brandName}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Legal &amp; Trust Center
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              Sign In
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <nav
          aria-label="Legal documents"
          className="flex flex-wrap gap-2 pb-2 border-b border-slate-200 dark:border-slate-800"
        >
          {LEGAL_NAV.map((item) => {
            const isActive = item.href === activePath;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "text-white shadow-xs"
                    : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
                style={isActive ? { backgroundColor: entity.primaryColor } : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-xs space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Version {LEGAL_DOCUMENT_VERSION} &bull; Updated {LEGAL_LAST_UPDATED_LABEL}
              </span>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                {entity.resolvedHost}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
          </div>

          <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {children}
          </div>
        </article>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        <p>
          {entity.companyLegalName} &bull; Legal inquiries:{" "}
          <a href={`mailto:${entity.legalEmail}`} className="underline hover:text-slate-700 dark:hover:text-slate-200">
            {entity.legalEmail}
          </a>
        </p>
      </footer>
    </div>
  );
}
