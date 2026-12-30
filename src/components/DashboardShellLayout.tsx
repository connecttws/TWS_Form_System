"use client";

import { Menu, X } from "lucide-react";
import React, { useState } from "react";
import { LegalFooterLinks } from "@/components/legal/LegalFooterLinks";
import { SidebarNav } from "@/components/SidebarNav";
import { SignOutButton } from "@/components/SignOutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { NavItem } from "@/components/DashboardShell";

interface DashboardShellLayoutProps {
  portalTitle: string;
  portalSubtitle: string;
  navItems: NavItem[];
  accountTypeLabel: string;
  primaryColor: string;
  resolvedHost: string;
  brandHeader: React.ReactNode;
  sidebarFooter: React.ReactNode;
  impersonationBanner?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShellLayout({
  portalTitle,
  portalSubtitle,
  navItems,
  accountTypeLabel,
  primaryColor,
  resolvedHost,
  brandHeader,
  sidebarFooter,
  impersonationBanner,
  children,
}: DashboardShellLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {impersonationBanner}

      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col justify-between shadow-[4px_0_24px_-14px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_24px_-12px_rgba(0,0,0,0.45)] z-10">
          <div>
            {brandHeader}
            <SidebarNav items={navItems} />
          </div>
          {sidebarFooter}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between h-full z-10 shadow-2xl">
              <div>
                <div className="flex items-center justify-between pr-3">
                  <div className="flex-1 min-w-0">{brandHeader}</div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close navigation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <SidebarNav items={navItems} onNavigate={() => setMobileOpen(false)} />
              </div>
              {sidebarFooter}
            </aside>
          </div>
        ) : null}

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 border-b border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.06)] dark:shadow-[0_1px_14px_-4px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {portalTitle}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                  {portalSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <span
                className="hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border dark:border-slate-700 shadow-2xs"
                style={{
                  color: primaryColor || "var(--brand-primary)",
                  borderColor: "rgba(148, 163, 184, 0.35)",
                  backgroundColor: "rgba(79, 70, 229, 0.06)",
                }}
              >
                {accountTypeLabel}
              </span>
              <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                Host: {resolvedHost}
              </span>
              <ThemeToggle />
              <SignOutButton />
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto tws-dark-surface">
            {children}
          </main>

          <footer className="border-t border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 py-3 bg-white/60 dark:bg-slate-900/60">
            <LegalFooterLinks includeAbuse />
          </footer>
        </div>
      </div>
    </div>
  );
}
