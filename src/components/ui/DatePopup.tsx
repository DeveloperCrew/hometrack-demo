"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import popup from "@/features/members/Members.module.css";
import { formatDate } from "@/lib/format";
import styles from "./DatePopup.module.css";

const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;

interface Props {
  title: string;
  /** Pick a start and end date instead of one day. */
  range?: boolean;
  from: string;
  to?: string;
  onApply: (from: string, to: string) => void;
  onClose: () => void;
}

/** The app's calendar. A single date applies on click; a range applies with the button. */
export function DatePopup({ title, range, from: start, to: end = "", onApply, onClose }: Props) {
  const [{ from, to }, setPicked] = useState({ from: start, to: end });
  const [month, setMonth] = useState(() => (start ? new Date(`${start}T00:00`) : new Date()));
  const y = month.getFullYear(), m = month.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const today = iso(new Date());
  const closeFn = useRef(onClose);
  closeFn.current = onClose;
  // Escape closes the calendar only, not the form behind it.
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); closeFn.current(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);

  const done = (a: string, b: string) => { onApply(a, b); onClose(); };
  const pick = (day: string) => {
    if (!range) return done(day, "");
    setPicked(!from || to || day < from ? { from: day, to: "" } : { from, to: day });
  };
  const jump = (by: number, label: string, Icon: typeof X) => (
    <button type="button" aria-label={label} onClick={() => setMonth(new Date(y, m + by, 1))}><Icon size={15} /></button>
  );

  return createPortal(
    <div className={popup.root} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${popup.dialog} ${styles.sheet}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className={popup.dialogHead}>
          <h2>{title}</h2>
          <button type="button" className={popup.icon} aria-label="Close" onClick={onClose} autoFocus><X size={18} /></button>
        </header>
        <p className={styles.picked}>{from ? formatDate(from) : range ? "Choose a start date" : "Choose a date"}{range && from && ` to ${to ? formatDate(to) : "…"}`}</p>
        <div className={styles.month}>
          <span>{jump(-12, "Previous year", ChevronsLeft)}{jump(-1, "Previous month", ChevronLeft)}</span>
          <strong>{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</strong>
          <span>{jump(1, "Next month", ChevronRight)}{jump(12, "Next year", ChevronsRight)}</span>
        </div>
        <div className={styles.cal}>
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => <small key={w}>{w}</small>)}
          {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
            const day = iso(new Date(y, m, i + 1));
            const on = day === from || day === to;
            const mid = from && to && day > from && day < to;
            return (
              <button key={day} type="button" aria-label={formatDate(day)} aria-pressed={on} style={i ? undefined : { gridColumnStart: offset + 1 }}
                className={`${on ? styles.on : mid ? styles.mid : ""} ${day === today ? styles.today : ""}`} onClick={() => pick(day)}>{i + 1}</button>
            );
          })}
        </div>
        <footer className={popup.dialogFoot}>
          {range ? (
            <>
              <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
              <Button type="button" disabled={!from} onClick={() => done(from, to || from)}>Apply</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => done("", "")}>Clear</Button>
              <Button type="button" onClick={() => done(today, "")}>Today</Button>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** A form field that opens the calendar. */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.field}>
      <span>{label}</span>
      <button type="button" aria-label={`${label}: ${value ? formatDate(value) : "not set"}`} onClick={() => setOpen(true)}>
        {value ? formatDate(value) : <em>Choose date</em>}
        <CalendarDays size={15} aria-hidden />
      </button>
      {open && <DatePopup title={label} from={value} onApply={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}
