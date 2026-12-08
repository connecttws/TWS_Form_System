"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/components/DashboardShell";

const ROOT_HREFS = new Set(["/superman", "/agency", "/dashboard"]);

export function SidebarNav({ items }: { items: NavItem[] }) {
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
            className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive
                ? "bg-slate-900 dark:bg-indigo-600 text-white"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>{item.label}</span>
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
          </Link>
        );
      })}
    </nav>
  );
}
