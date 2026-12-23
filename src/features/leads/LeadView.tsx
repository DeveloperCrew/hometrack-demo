"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Pencil, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import popup from "@/features/members/Members.module.css";
import { formatDate } from "@/lib/format";
import { type Lead, type LeadStatus } from "@/types/lead";
import { STATUS_CHOICES } from "./status";
import { leadService } from "@/services/lead.service";
import { useTeamOptions } from "./team";
import styles from "./Leads.module.css";

interface Props { lead: Lead; onStatus: (next: LeadStatus) => void; onEdit: () => void; onClose: () => void }

export function LeadView({ lead, onStatus, onEdit, onClose }: Props) {
  const team = useTeamOptions(lead.assignee);
  const closeFn = useRef(onClose);
  closeFn.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFn.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const name = lead.name || "Unnamed lead";
  const assign = (assignee: string) => { leadService.update(lead.id, { assignee }); window.dispatchEvent(new Event("hometrack:data")); };

  return createPortal(
    <div className={popup.root} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={`${popup.dialog} ${styles.viewDialog}`} role="dialog" aria-modal="true" aria-label={`Lead ${name}`}>
        <header className={styles.viewHead}>
          <span className={styles.bigAvatar} aria-hidden>{name[0].toUpperCase()}</span>
          <div>
            <h2>{name}</h2>
            <p>Lead date: {lead.date ? formatDate(lead.date) : "—"}</p>
          </div>
          <Select variant="pill" label="Status" options={STATUS_CHOICES} value={lead.status} onChange={(v) => onStatus(v as LeadStatus)} />
          <button type="button" className={popup.icon} aria-label="Close" onClick={onClose} autoFocus><X size={18} /></button>
        </header>
        <dl className={styles.facts}>
          <div><dt>Phone</dt><dd>{lead.phone ? <a href={`tel:${lead.phone}`}>{lead.phone}</a> : "—"}</dd>{lead.email && <dd className={styles.minor}><a href={`mailto:${lead.email}`}>{lead.email}</a></dd>}</div>
          <div><dt>Place</dt><dd>{lead.location || "—"}</dd></div>
          <div><dt>Source</dt><dd>{lead.source || "—"}</dd></div>
        </dl>
        <div className={styles.visit}>
          <Select showLabel label="Assigned to" options={team} value={lead.assignee} onChange={assign} />
          <dl><dt>Site / work date</dt><dd>{lead.siteDate ? formatDate(lead.siteDate) : "Not scheduled"}</dd></dl>
        </div>
        <dl className={styles.response}>
          <dt>Call response</dt>
          <dd>{lead.callResponse || "No response recorded yet."}</dd>
        </dl>
        <footer className={popup.dialogFoot}>
          {lead.phone && <a className={styles.call} href={`tel:${lead.phone}`}><Phone size={14} aria-hidden /> Call</a>}
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button onClick={onEdit}><Pencil size={14} /> Edit lead</Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
