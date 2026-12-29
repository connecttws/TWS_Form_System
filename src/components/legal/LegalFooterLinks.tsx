import Link from "next/link";

interface LegalFooterLinksProps {
  className?: string;
  includeAbuse?: boolean;
}

export function LegalFooterLinks({
  className = "",
  includeAbuse = false,
}: LegalFooterLinksProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 ${className}`}
    >
      <Link href="/privacy" className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline">
        Privacy Policy
      </Link>
      <span aria-hidden="true">&bull;</span>
      <Link href="/terms" className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline">
        Terms of Service
      </Link>
      <span aria-hidden="true">&bull;</span>
      <Link href="/cookies" className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline">
        Cookie Policy
      </Link>
      <span aria-hidden="true">&bull;</span>
      <Link href="/dpa" className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline">
        DPA
      </Link>
      {includeAbuse ? (
        <>
          <span aria-hidden="true">&bull;</span>
          <Link
            href="/report-abuse"
            className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
          >
            Report Abuse
          </Link>
        </>
      ) : null}
    </div>
  );
}
