"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { NavItem } from "@/components/DashboardShell";

const ROOT_HREFS = new Set(["/superman", "/agency", "/dashboard"]);

function NavItemSpinner({ isActive }: { isActive: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <Loader2
      className={`h-3.5 w-3.5 animate-spin shrink-0 ${
        isActive ? "text-white" : "text-indigo-500 dark:text-indigo-400"
      }`}
    />
  );
}

export function SidebarNav({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="p-3 space-y-1">
      {items.map((item) => {
        const isRoot = ROOT_HREFS.has(item.href);
        const isActive = isRoot
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href + item.label}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
              isActive
                ? "bg-slate-900 dark:bg-indigo-600 text-white shadow-sm shadow-slate-900/15 dark:shadow-indigo-900/40"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/90 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span className="truncate">{item.label}</span>
            <span className="flex items-center gap-1.5 shrink-0">
              {item.badge ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isActive
                      ? "bg-slate-700 dark:bg-indigo-500 text-slate-100"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
              <NavItemSpinner isActive={isActive} />
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
