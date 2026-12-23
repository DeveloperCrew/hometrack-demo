"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Download, Eye, FileSpreadsheet, Plus, Search, Trash2, Upload, UserPlus } from "lucide-react";
import { PageHeading } from "@/components/layout/PageHeading";
import { BulkBar, BulkButton } from "@/components/ui/BulkBar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { DurationFilter } from "@/components/ui/DurationFilter";
import { CardTabs, MetricsCard } from "@/components/ui/MetricsCard";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import base from "@/features/billing/components/BillingList.module.css";
import { Dialog } from "@/features/members/Dialog";
import { useDuration } from "@/hooks/useDuration";
import { useSelection } from "@/hooks/useSelection";
import { downloadCsv, toCsv } from "@/lib/csv";
import { inSpan } from "@/lib/duration";
import { formatShort } from "@/lib/format";
import { todayIso } from "@/lib/invoice-calc";
import { leadService } from "@/services/lead.service";
import { isOpenLead, LEAD_FIELDS, LEAD_STATUSES, type Lead, type LeadStatus } from "@/types/lead";
import { ImportDialog, LeadDialog } from "./dialogs";
import { downloadXlsx, statusLabel, toRows } from "./io";
import { LeadView } from "./LeadView";
import { STATUS_CHOICES } from "./status";
import styles from "./Leads.module.css";

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
type Tab = "all" | LeadStatus;

export function LeadsView() {
  const toast = useToast();
  const d = useDuration();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [popup, setPopup] = useState<Lead | "new" | "import" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [doomed, setDoomed] = useState<string[] | null>(null);
  const load = () => setLeads(leadService.list());
  useEffect(() => {
    load();
    window.addEventListener("hometrack:data", load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener("hometrack:data", load); window.removeEventListener("storage", load); };
  }, []);

  const all = leads ?? [];
  const today = todayIso();
  const q = query.trim().toLowerCase();
  // Cards and tab counts follow the filters and search; the table also follows the tab.
  const scoped = all.filter((l) => inSpan(d.span, l.date) && (!q || LEAD_FIELDS.some((f) => l[f.key].toLowerCase().includes(q))));
  // Newest lead date first; leads of the same day keep their newest-added order.
  const visible = scoped.filter((l) => tab === "all" || l.status === tab).sort((a, b) => b.date.localeCompare(a.date));
  const pick = useSelection(visible.map((l) => l.id));
  const count = (s: Tab) => (s === "all" ? scoped.length : scoped.filter((l) => l.status === s).length);
  const due = scoped.filter((l) => isOpenLead(l) && l.followUp && l.followUp <= today).length;
  const coming = scoped.filter((l) => l.status !== "notinterested" && l.siteDate >= today);
  const visits = coming.map((l) => l.siteDate).sort();
  const unassigned = coming.filter((l) => !l.assignee).length;
  const closed = count("confirmed") + count("notinterested");
  const viewed = all.find((l) => l.id === viewing);

  const done = (message: string) => { load(); toast(message); };
  const exportRows = () => toRows(pick.selected.length ? visible.filter((l) => pick.has(l.id)) : visible);
  const toCsvFile = () => downloadCsv(`hometrack-leads-${today}.csv`, toCsv(exportRows()));
  const toExcel = () => downloadXlsx(`hometrack-leads-${today}.xlsx`, exportRows());
  const add = <Button onClick={() => setPopup("new")}><Plus size={16} /> Add lead</Button>;
  const importButton = <Button variant="ghost" onClick={() => setPopup("import")}><Upload size={16} /> Import</Button>;

  const setStatus = (l: Lead, status: LeadStatus) => { leadService.update(l.id, { status }); done(`${l.name} marked ${statusLabel(status)}`); };
  const two = (main: ReactNode, sub?: string) => (
    <><span className={styles.clip} title={typeof main === "string" ? main : undefined}>{main || "—"}</span>{sub && <small className={styles.sub} title={sub}>{sub}</small>}</>
  );

  return (
    <>
      <PageHeading title="Leads" description="Enquiries, follow-ups and where each one stands."
        action={<div className={styles.actions}>
          {all.length > 0 && <>
            {importButton}
            <Button variant="ghost" onClick={toExcel} disabled={!visible.length}><FileSpreadsheet size={16} /> Excel</Button>
            <Button variant="ghost" onClick={toCsvFile} disabled={!visible.length}><Download size={16} /> CSV</Button>
          </>}
          {add}
        </div>} />

      {leads && all.length === 0 && (
        <section className={base.blank}>
          <UserPlus size={28} strokeWidth={1.6} />
          <h2>No leads yet</h2>
          <p>Add your first enquiry, or import a list from a CSV file.</p>
          <div className={styles.actions}>{add}{importButton}</div>
        </section>
      )}

      {all.length > 0 && (
        <>
          <MetricsCard
            metrics={[
              { label: "Total leads", value: String(scoped.length), note: `${count("new")} new` },
              { label: "Follow-ups due", value: String(due), note: "Today or earlier", late: due > 0 },
              { label: "Upcoming site visits", value: String(visits.length), note: !visits.length ? "None scheduled" : unassigned ? `${unassigned} not assigned` : `Next on ${formatShort(visits[0])}`, late: unassigned > 0 },
              { label: "Confirmed", value: String(count("confirmed")), note: closed ? `${Math.round((count("confirmed") / closed) * 100)}% of closed leads` : "Nothing closed yet" },
            ]}
            tabs={<CardTabs label="Lead status" value={tab} onChange={setTab} items={[{ id: "all" as Tab, label: "All" }, ...LEAD_STATUSES].map((s) => ({ id: s.id, label: s.label, count: count(s.id) }))} />}
            filters={<div className={styles.tools}>
              <label className={styles.search}><Search size={15} aria-hidden /><input type="search" aria-label="Search leads" placeholder="Search name, phone, place…" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
              <DurationFilter d={d} />
            </div>}
          />

          <section className={base.panel}>
            {pick.selected.length > 0 && (
              <BulkBar count={pick.selected.length} noun="lead" onClear={pick.clear}>
                <BulkButton onClick={toExcel}><FileSpreadsheet size={14} /> Export Excel</BulkButton>
                <BulkButton onClick={toCsvFile}><Download size={14} /> Export CSV</BulkButton>
                <BulkButton onClick={() => setDoomed(pick.selected)}><Trash2 size={14} /> Delete</BulkButton>
              </BulkBar>
            )}
            <div className={base.scroll}>
              <table className={`${base.table} ${styles.wide}`}>
                <thead>
                  <tr>
                    <th className={base.check}><Checkbox label="Select all leads" checked={pick.allOn} indeterminate={pick.someOn} onChange={pick.toggleAll} /></th>
                    {["Lead date", "Name", "Phone", "Place", "Source", "Assigned to", "Status", "Site / work date", "Call response"].map((h) => <th key={h}>{h}</th>)}
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((l) => (
                    <tr key={l.id} data-selected={pick.has(l.id) ? "true" : undefined}>
                      <td className={base.check}><Checkbox label={`Select ${l.name}`} checked={pick.has(l.id)} onChange={() => pick.toggle(l.id)} /></td>
                      <td>{l.date ? formatShort(l.date) : "—"}</td>
                      <td>{two(<strong>{l.name || "Unnamed lead"}</strong>)}</td>
                      <td>{two(l.phone && <a className={styles.tel} href={`tel:${l.phone}`}>{l.phone}</a>, l.email)}</td>
                      <td>{two(l.location)}</td>
                      <td>{two(l.source)}</td>
                      <td>
                        <div className={styles.person}>
                          <span className={l.assignee ? styles.avatar : styles.vacant} aria-hidden>{l.assignee ? initials(l.assignee) : <UserPlus size={13} />}</span>
                          {two(l.assignee || "Not assigned")}
                        </div>
                      </td>
                      <td><Select variant="pill" className={styles.chip} label={`Status of ${l.name}`} options={STATUS_CHOICES} value={l.status} onChange={(v) => setStatus(l, v as LeadStatus)} /></td>
                      <td>{l.siteDate ? formatShort(l.siteDate) : "—"}</td>
                      <td>{two(l.callResponse)}</td>
                      <td><button type="button" className={base.action} aria-label={`View ${l.name}`} onClick={() => setViewing(l.id)}><Eye size={14} /> View</button></td>
                    </tr>
                  ))}
                  {!visible.length && <tr><td colSpan={11} className={styles.none}>No leads match. Change the tab, filters or search.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {viewed && <LeadView lead={viewed} onStatus={(s) => setStatus(viewed, s)} onEdit={() => { setViewing(null); setPopup(viewed); }} onClose={() => setViewing(null)} />}
      {popup === "import" && <ImportDialog all={all} onDone={done} onClose={() => setPopup(null)} />}
      {popup && popup !== "import" && <LeadDialog lead={popup === "new" ? null : popup} all={all} onDone={done} onClose={() => setPopup(null)} />}
      {doomed && (
        <Dialog title="Delete leads" submitLabel={`Delete ${doomed.length}`} onClose={() => setDoomed(null)}
          onSubmit={() => { leadService.remove(doomed); pick.clear(); done(`${doomed.length} ${doomed.length === 1 ? "lead" : "leads"} deleted`); }}>
          <p>Delete {doomed.length === 1 ? "this lead" : `these ${doomed.length} leads`}? This cannot be undone.</p>
        </Dialog>
      )}
    </>
  );
}
