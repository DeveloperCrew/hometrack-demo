"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Pencil, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import popup from "@/features/members/Members.module.css";
import { formatCurrency, formatDate } from "@/lib/format";
import { LEAD_FIELDS, type Lead, type LeadStatus } from "@/types/lead";
import { formatTime } from "./io";
import { STATUS_CHOICES } from "./status";
import { leadService } from "@/services/lead.service";
import { useTeamOptions } from "./team";
import styles from "./Leads.module.css";

interface Props { lead: Lead; onStatus: (next: LeadStatus) => void; onEdit: () => void; onClose: () => void }

const show = (l: Lead, f: (typeof LEAD_FIELDS)[number]) => {
  const v = l[f.key];
  if (!v) return "—";
  if (f.type === "date") return formatDate(v);
  if (f.type === "time") return formatTime(v);
  if (f.key === "value") return formatCurrency(Number(v));
  if (f.key === "phone") return <a href={`tel:${v}`}>{v}</a>;
  if (f.key === "email") return <a href={`mailto:${v}`}>{v}</a>;
  return v;
};

const GROUPS: [string, string[]][] = [
  ["Contact", ["phone", "email", "location"]],
  ["Enquiry", ["requirement", "value", "source", "campaign"]],
  ["Conversation", ["callResponse", "notes"]],
];
const WIDE = ["requirement", "callResponse", "notes"];

export function LeadView({ lead, onStatus, onEdit, onClose }: Props) {
  const team = useTeamOptions(lead.assignee);
  const closeFn = useRef(onClose);
  closeFn.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFn.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <div className={popup.root} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={`${popup.dialog} ${styles.wideDialog}`} role="dialog" aria-modal="true" aria-label={`Lead ${lead.name}`}>
        <header className={popup.dialogHead}>
          <div>
            <h2>{lead.name || "Unnamed lead"}</h2>
            <p className={styles.meta}>{[lead.date && `Added ${formatDate(lead.date)}`, lead.location, lead.source].filter(Boolean).join(", ")}</p>
          </div>
          <button type="button" className={popup.icon} aria-label="Close" onClick={onClose} autoFocus><X size={18} /></button>
        </header>
        <div className={styles.columns}>
          <div className={styles.main}>
            {GROUPS.map(([title, keys]) => (
              <section key={title}>
                <h3>{title}</h3>
                <dl className={styles.details}>
                  {LEAD_FIELDS.filter((f) => keys.includes(f.key)).map((f) => (
                    <div key={f.key} className={WIDE.includes(f.key) ? styles.full : undefined}>
                      <dt>{f.label}</dt>
                      <dd>{show(lead, f)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <aside className={styles.rail}>
            <Select showLabel label="Status" options={STATUS_CHOICES} value={lead.status} onChange={(v) => onStatus(v as LeadStatus)} />
            <Select showLabel label="Site visit assigned to" options={team} value={lead.assignee} onChange={(assignee) => { leadService.update(lead.id, { assignee }); window.dispatchEvent(new Event("hometrack:data")); }} />
            <dl>
              {LEAD_FIELDS.filter((f) => ["siteDate", "siteTime", "followUp"].includes(f.key)).map((f) => (
                <div key={f.key}><dt>{f.label}</dt><dd>{show(lead, f)}</dd></div>
              ))}
            </dl>
            {lead.phone && <a className={styles.call} href={`tel:${lead.phone}`}><Phone size={14} aria-hidden /> Call {lead.phone}</a>}
          </aside>
        </div>
        <footer className={popup.dialogFoot}>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button onClick={onEdit}><Pencil size={14} /> Edit lead</Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
