"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, Phone } from "lucide-react";
import { formatTime } from "@/features/leads/io";
import { formatShort } from "@/lib/format";
import { addDays, todayIso } from "@/lib/invoice-calc";
import { leadService } from "@/services/lead.service";
import type { Lead } from "@/types/lead";
import styles from "./SiteVisits.module.css";

/** Leads with the nearest site or work date, today onwards. */
export function SiteVisits() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  useEffect(() => {
    const load = () => setLeads(leadService.list());
    load();
    window.addEventListener("hometrack:data", load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener("hometrack:data", load); window.removeEventListener("storage", load); };
  }, []);
  if (!leads) return null;

  const today = todayIso();
  const next = leads
    .filter((l) => l.siteDate >= today && l.status !== "notinterested")
    .sort((a, b) => `${a.siteDate} ${a.siteTime || "99"}`.localeCompare(`${b.siteDate} ${b.siteTime || "99"}`))
    .slice(0, 4);
  const day = (iso: string) => (iso === today ? "Today" : iso === addDays(today, 1) ? "Tomorrow" : formatShort(iso));

  return (
    <section className={styles.card}>
      <header className={styles.head}>
        <h2><CalendarClock size={16} aria-hidden /> Upcoming site visits</h2>
        <Link href="/leads">All leads</Link>
      </header>
      {next.length === 0 ? (
        <p className={styles.empty}>No site or work dates coming up. Add a date to a lead and it shows here.</p>
      ) : (
        <ul className={styles.list}>
          {next.map((l) => (
            <li key={l.id}>
              <div className={`${styles.when} ${l.siteDate === today ? styles.today : ""}`}>
                <strong>{day(l.siteDate)}</strong>
                <small>{l.siteTime ? formatTime(l.siteTime) : "Any time"}</small>
              </div>
              <div className={styles.who}>
                <strong>{l.name}</strong>
                <small>{[l.location, l.assignee].filter(Boolean).join(", ") || l.phone}</small>
              </div>
              {l.phone && <a className={styles.call} href={`tel:${l.phone}`} aria-label={`Call ${l.name}`}><Phone size={15} /></a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
