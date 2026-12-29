"use client";

import React, { createContext, useCallback, useContext, useState, useTransition } from "react";
import Link, { type LinkProps, useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

interface NavContextValue {
  isNavigating: boolean;
  pendingHref: string | null;
  navigate: (href: string) => void;
}

const NavigationContext = createContext<NavContextValue>({
  isNavigating: false,
  pendingHref: null,
  navigate: () => {},
});

export function NavigationProgressProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [isPending, startTransition] = useTransition();
  const [pendingTarget, setPendingTarget] = useState<{ href: string; routeKey: string } | null>(
    null
  );

  const navigate = useCallback(
    (href: string) => {
      setPendingTarget({ href, routeKey });
      startTransition(() => {
        router.push(href);
      });
    },
    [router, routeKey]
  );

  const activePendingHref =
    pendingTarget && pendingTarget.routeKey === routeKey ? pendingTarget.href : null;
  const isNavigating = isPending || Boolean(activePendingHref);

  return (
    <NavigationContext.Provider value={{ isNavigating, pendingHref: activePendingHref, navigate }}>
      {isNavigating ? (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-[120] h-[3px] bg-indigo-500/20 overflow-hidden pointer-events-none"
        >
          <div
            className="h-full w-full animate-tws-progress origin-left"
            style={{
              background: "linear-gradient(90deg, var(--brand-primary, #4f46e5), #06b6d4, #6366f1)",
            }}
          />
        </div>
      ) : null}
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigationFeedback() {
  return useContext(NavigationContext);
}

function LinkSpinner({ className = "w-3.5 h-3.5" }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <Loader2 className={`${className} animate-spin shrink-0`} />;
}

export function PendingLink({
  children,
  className = "",
  showSpinner = true,
  spinnerClassName,
  ...props
}: LinkProps & {
  children: React.ReactNode;
  className?: string;
  showSpinner?: boolean;
  spinnerClassName?: string;
  title?: string;
  target?: string;
}) {
  return (
    <Link {...props} className={className}>
      {children}
      {showSpinner ? <LinkSpinner className={spinnerClassName} /> : null}
    </Link>
  );
}
