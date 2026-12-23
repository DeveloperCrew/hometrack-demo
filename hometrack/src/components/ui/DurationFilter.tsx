"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import popup from "@/features/members/Members.module.css";
import { formatDate } from "@/lib/format";
import { ChoiceGroup } from "@/features/billing/components/ChoiceGroup";
import type { Duration } from "@/hooks/useDuration";
import { DURATIONS } from "@/lib/duration";
import styles from "./DurationFilter.module.css";

/** All time / Weekly / Monthly / Yearly / Custom. Custom opens a calendar popup. */
export function DurationFilter({ d }: { d: Duration }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.wrap}>
      {d.caption && <span className={styles.caption}>{d.caption}</span>}
      <ChoiceGroup label="Duration" value={d.id} options={DURATIONS} onChange={(id) => { d.setId(id); setOpen(id === "custom"); }} />
      {open && <RangePopup d={d} onClose={() => setOpen(false)} />}
    </div>
  );
}

const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;

function RangePopup({ d, onClose }: { d: Duration; onClose: () => void }) {
  const [{ from, to }, setRange] = useState(d.custom);
  const [month, setMonth] = useState(() => (d.custom.from ? new Date(`${d.custom.from}T00:00`) : new Date()));
  const y = month.getFullYear(), m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  // First click starts a range, the second ends it.
  const pick = (day: string) => setRange(!from || to || day < from ? { from: day, to: "" } : { from, to: day });

  return createPortal(
    <div className={popup.root} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${popup.dialog} ${styles.range}`} role="dialog" aria-modal="true" aria-label="Custom duration">
        <header className={popup.dialogHead}>
          <h2>Custom duration</h2>
          <button type="button" className={popup.icon} aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        <p className={styles.picked}>{from ? formatDate(from) : "Choose a start date"}{from && ` to ${to ? formatDate(to) : "…"}`}</p>
        <div className={styles.month}>
          <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(y, m - 1, 1))}><ChevronLeft size={16} /></button>
          <strong>{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</strong>
          <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(y, m + 1, 1))}><ChevronRight size={16} /></button>
        </div>
        <div className={styles.cal}>
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => <small key={w}>{w}</small>)}
          {Array.from({ length: days }, (_, i) => {
            const day = iso(new Date(y, m, i + 1));
            const end = day === from || day === to;
            return (
              <button key={day} type="button" aria-label={formatDate(day)} aria-pressed={end} style={i ? undefined : { gridColumnStart: lead + 1 }}
                className={end ? styles.end : from && to && day > from && day < to ? styles.mid : undefined} onClick={() => pick(day)}>{i + 1}</button>
            );
          })}
        </div>
        <footer className={popup.dialogFoot}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!from} onClick={() => { d.setCustom(() => ({ from, to: to || from })); onClose(); }}>Apply</Button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
