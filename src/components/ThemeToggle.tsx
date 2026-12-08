"use client";

import { Moon, Sun } from "lucide-react";

const THEME_STORAGE_KEY = "tws-forms-theme";

export function resolveNextTheme(current: "light" | "dark"): "light" | "dark" {
  return current === "dark" ? "light" : "dark";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  function handleToggle() {
    const isCurrentlyDark = document.documentElement.classList.contains("dark");
    const next = resolveNextTheme(isCurrentlyDark ? "dark" : "light");

    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Toggle color theme"
      title="Toggle Light / Dark mode"
      className={`inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition ${className}`}
    >
      <Sun className="h-4 w-4 text-amber-400 hidden dark:block" />
      <Moon className="h-4 w-4 text-slate-600 block dark:hidden" />
    </button>
  );
}
