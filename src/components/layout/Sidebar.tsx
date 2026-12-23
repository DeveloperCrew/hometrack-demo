"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { NAV_ITEMS, type NavItem } from "@/config/navigation";
import styles from "./Sidebar.module.css";

export function Sidebar({ employee }: { employee: boolean }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const link = ({ label, href, icon: Icon }: NavItem) => (
    <li key={href}>
      <Link href={href} className={`${styles.link} ${isActive(href) ? styles.active : ""}`} aria-current={isActive(href) ? "page" : undefined}>
        <Icon size={18} strokeWidth={1.8} />
        <span>{label}</span>
      </Link>
    </li>
  );

  const items = NAV_ITEMS.filter((i) => !(employee && i.adminOnly));
  // Items keep their order; a section label appears wherever the group changes.
  const main = items.filter((i) => !i.bottom);
  const bottom = items.filter((i) => i.bottom);

  return (
    <aside className={styles.sidebar} data-print-hide>
      <Link href="/" className={styles.brand} aria-label="Hometrack home">
        <span className={styles.logo}>Home<b>track</b></span>
      </Link>
      <nav aria-label="Main" className={styles.nav}>
        <ul className={styles.list}>
          {main.map((item, n) => (
            <Fragment key={item.href}>
              {item.group && item.group !== main[n - 1]?.group && <li className={styles.section} aria-hidden>{item.group}</li>}
              {link(item)}
            </Fragment>
          ))}
        </ul>
      </nav>
      <ul className={`${styles.list} ${styles.foot}`}>{bottom.map(link)}</ul>
    </aside>
  );
}
