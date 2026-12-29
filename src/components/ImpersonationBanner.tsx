"use client";

import { ArrowLeft, Eye, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ImpersonationBannerProps {
  actingAsEmail: string;
  actingAsRole: string;
}

export function ImpersonationBanner({ actingAsEmail, actingAsRole }: ImpersonationBannerProps) {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  async function handleReturn() {
    setExiting(true);
    try {
      const res = await fetch("/api/auth/stop-impersonation", { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { redirectTo?: string };
        router.push(data.redirectTo ?? "/superman");
        router.refresh();
      }
    } finally {
      setExiting(false);
    }
  }

  return (
    <div className="bg-amber-500 text-slate-950 px-4 sm:px-6 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-3 shadow-sm">
      <div className="flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        <span>
          Support Impersonation Active: viewing as <strong>{actingAsEmail}</strong> ({actingAsRole}
          )
        </span>
      </div>
      <button
        type="button"
        onClick={handleReturn}
        disabled={exiting}
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition shadow-xs"
      >
        {exiting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ArrowLeft className="h-3.5 w-3.5" />
        )}
        {exiting ? "Returning..." : "Return to SuperMan Admin"}
      </button>
    </div>
  );
}
