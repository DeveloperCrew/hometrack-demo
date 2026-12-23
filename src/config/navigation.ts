import { BarChart3, FileText, LayoutDashboard, UserPlus, ReceiptText, Settings, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Section label shown above the item in the sidebar and in the breadcrumb. Items without one sit at the top. */
  group?: string;
  /** Pinned to the bottom of the sidebar. */
  bottom?: boolean;
  /** Hidden from employees once sign-in is on. */
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Leads", href: "/leads", icon: UserPlus, group: "Sales" },
  { label: "Quotation", href: "/quotation", icon: FileText, group: "Sales" },
  { label: "Billing", href: "/billing", icon: ReceiptText, group: "Sales" },
  { label: "Reports", href: "/reports", icon: BarChart3, group: "Insights" },
  { label: "Members", href: "/members", icon: Users, group: "Team", adminOnly: true },
  { label: "Settings", href: "/settings", icon: Settings, bottom: true, adminOnly: true },
];
