"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { AlertCircle, ChevronRight, LogOut } from "lucide-react";
import { NAV_ITEMS } from "@/config/navigation";
import { initials } from "@/lib/initials";
import { GlobalSearch } from "./GlobalSearch";
import { useInvoices } from "@/hooks/useInvoices";
import { useSettings } from "@/hooks/useSettings";
import { invoiceStatus, todayIso } from "@/lib/invoice-calc";
import { memberService, type CurrentUser } from "@/services/member.service";
import styles from "./Topbar.module.css";

/** Breadcrumb from the route: section, page, then the sub-page if there is one. */
function crumbs(pathname: string): { label: string; href?: string }[] {
  const item = [...NAV_ITEMS].reverse().find((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href)));
  if (!item) return [];
  const out: { label: string; href?: string }[] = [];
  if (item.group) out.push({ label: item.group });
  const rest = pathname.slice(item.href.length).split("/").filter(Boolean);
  out.push({ label: item.label, href: rest.length ? item.href : undefined });
  if (rest[0]) out.push({ label: rest[0] === "new" ? "New" : rest[1] === "receipt" ? "Receipt" : "Edit" });
  return out;
}

export function Topbar({ signedIn }: { signedIn: CurrentUser | null }) {
  const pathname = usePathname();
  const { admin } = useSettings();
  const { invoices } = useInvoices();
  const trail = useMemo(() => crumbs(pathname), [pathname]);
  const overdue = useMemo(() => { const t = todayIso(); return invoices.filter((i) => invoiceStatus(i, t) === "overdue").length; }, [invoices]);
  const employee = signedIn && !signedIn.isAdmin ? signedIn : null;
  const name = employee?.name ?? (admin.name.trim() || "Owner");
  const role = employee?.role ?? (admin.role.trim() || "Owner");

  return (
    <header className={styles.bar} data-print-hide>
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        {trail.map((c, n) => (
          <span key={n} className={styles.crumb}>
            {n > 0 && <ChevronRight size={14} aria-hidden />}
            {c.href ? <Link href={c.href}>{c.label}</Link> : <span className={n === trail.length - 1 ? styles.here : ""}>{c.label}</span>}
          </span>
        ))}
      </nav>
      <GlobalSearch />
      <div className={styles.right}>
        {overdue > 0 && (
          <Link href="/billing" className={styles.pill}><AlertCircle size={15} /> {overdue} overdue</Link>
        )}
        <div className={styles.user}>
          {employee ? (
            <span className={styles.avatar}>{initials(name)}</span>
          ) : (
            <Link href="/settings#admin" className={styles.avatar} aria-label="Admin profile settings">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {admin.photo ? <img src={admin.photo} alt="" /> : initials(name)}
            </Link>
          )}
          <span className={styles.userText}><strong>{name}</strong><small>{role}</small></span>
          {signedIn && (
            <button type="button" className={styles.signOut} onClick={() => memberService.signOut()} aria-label="Sign out" title="Sign out"><LogOut size={18} /></button>
          )}
        </div>
      </div>
    </header>
  );
}
