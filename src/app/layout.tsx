import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import { NavigationProgressProvider } from "@/components/ui/NavigationProgress";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { getRequestTenant } from "@/lib/request-tenant";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getRequestTenant();
  return {
    title: `${tenant.branding.brandName} — No-Code Form Builder`,
    description: "Multi-tenant white-label SaaS form builder and response platform",
    icons: tenant.branding.faviconUrl ? { icon: tenant.branding.faviconUrl } : undefined,
  };
}

const THEME_INIT_SCRIPT = `(function(){var s=null;try{s=localStorage.getItem('tws-forms-theme');}catch(e){}var m=false;try{m=window.matchMedia('(prefers-color-scheme: dark)').matches;}catch(e){}var d=s==='dark'||(!s&&m);if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const tenant = await getRequestTenant();

  const themeVars = {
    "--brand-primary": tenant.branding.primaryColor,
    "--brand-accent": tenant.branding.accentColor,
  } as CSSProperties;

  return (
    <html lang="en" style={themeVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className="min-h-screen antialiased bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors"
        suppressHydrationWarning
      >
        <ToastProvider>
          <Suspense fallback={null}>
            <NavigationProgressProvider>{children}</NavigationProgressProvider>
          </Suspense>
        </ToastProvider>
      </body>
    </html>
  );
}
