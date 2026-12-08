import type { NavItem } from "@/components/DashboardShell";

export const SUPERMAN_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/superman" },
  { label: "Agencies", href: "/superman/agencies" },
  { label: "Direct Users", href: "/superman/direct-users" },
  { label: "Template Library", href: "/superman/templates" },
  { label: "Plans & Billing", href: "/superman/plans" },
  { label: "White-label", href: "/superman/whitelabel" },
  { label: "Platform Analytics", href: "/superman/analytics" },
  { label: "System Settings", href: "/superman/settings" },
];

export const AGENCY_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/agency" },
  { label: "Customers", href: "/agency/customers" },
  { label: "Forms", href: "/agency/forms" },
  { label: "Submissions", href: "/agency/submissions" },
  { label: "Branding", href: "/agency/branding" },
  { label: "Plans & Billing", href: "/agency/plans" },
  { label: "Analytics", href: "/agency/analytics" },
  { label: "Settings", href: "/agency/settings" },
];

export const CUSTOMER_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "My Forms", href: "/dashboard/forms" },
  { label: "Templates", href: "/dashboard/templates" },
  { label: "Submissions", href: "/dashboard/submissions" },
  { label: "Analytics", href: "/dashboard/analytics" },
  { label: "Integrations", href: "/dashboard/integrations" },
  { label: "Settings", href: "/dashboard/settings" },
  { label: "Account", href: "/dashboard/account" },
];
