"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/Field";
import { Select, toOptions } from "@/components/ui/Select";
import { Dialog } from "@/features/members/Dialog";
import form from "@/features/members/Members.module.css";
import { downloadCsv, toCsv } from "@/lib/csv";
import { todayIso } from "@/lib/invoice-calc";
import { leadService } from "@/services/lead.service";
import { LEAD_FIELDS, LEAD_SOURCES, type Lead, type LeadDetails, type LeadStatus } from "@/types/lead";
import { phoneKey, readImport, toRows, type ImportRow } from "./io";
import { STATUS_CHOICES } from "./status";
import { useTeamOptions } from "./team";
import styles from "./Leads.module.css";

export function LeadDialog({ lead, all, onDone, onClose }: { lead: Lead | null; all: Lead[]; onDone: (message: string) => void; onClose: () => void }) {
  const [d, setD] = useState<LeadDetails>(() => lead ?? { ...(Object.fromEntries(LEAD_FIELDS.map((f) => [f.key, ""])) as LeadDetails), date: todayIso(), source: LEAD_SOURCES[0], status: "new" });
  const team = useTeamOptions(d.assignee);
  const save = () => {
    const next = { ...d, name: d.name.trim(), phone: d.phone.trim() };
    if (!next.name) throw new Error("Enter the customer's name.");
    const key = phoneKey(next.phone);
    if (!key) throw new Error("Enter a phone number.");
    const same = all.find((l) => l.id !== lead?.id && phoneKey(l.phone) === key);
    if (same) throw new Error(`That phone number is already on the lead for ${same.name}.`);
    if (!next.date) throw new Error("Choose the lead date.");
    if (next.value && !(Number(next.value) >= 0)) throw new Error("Expected value cannot be negative.");
    if (lead) leadService.update(lead.id, next); else leadService.add([next]);
    onDone(lead ? "Lead updated" : "Lead added");
  };
  return (
    <Dialog title={lead ? "Edit lead" : "Add lead"} submitLabel={lead ? "Save changes" : "Add lead"} onSubmit={save} onClose={onClose}>
      <div className={form.grid}>
        {LEAD_FIELDS.map((f) => (f.key === "assignee" ? (
          <Select key={f.key} showLabel label="Site visit assigned to" value={d.assignee} onChange={(v) => setD({ ...d, assignee: v })} options={team} />
        ) : f.key === "source" ? (
          <Select key={f.key} editable showLabel label={f.label} value={d[f.key]} onChange={(v) => setD({ ...d, [f.key]: v })}
            options={toOptions([...new Set([...LEAD_SOURCES, ...all.map((l) => l[f.key]).filter(Boolean)])])} />
        ) : (
          <TextField key={f.key} label={f.label} type={f.type} value={d[f.key]} onChange={(e) => setD({ ...d, [f.key]: e.target.value })} />
        )))}
        <Select showLabel label="Status" options={STATUS_CHOICES} value={d.status} onChange={(v) => setD({ ...d, status: v as LeadStatus })} />
      </div>
    </Dialog>
  );
}

export function ImportDialog({ all, onDone, onClose }: { all: Lead[]; onDone: (message: string) => void; onClose: () => void }) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState("");
  const good = rows.filter((r) => !r.problem);
  const choose = async (file?: File) => {
    setRows([]); setError("");
    if (!file) return;
    try {
      const next = readImport(await file.text(), all);
      setRows(next);
      if (!next.length) setError("The file has no lead rows.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };
  const submit = () => {
    if (!good.length) throw new Error("Choose a CSV file with at least one valid row.");
    leadService.add(good.map((r) => r.lead));
    onDone(`${good.length} ${good.length === 1 ? "lead" : "leads"} imported`);
  };
  return (
    <Dialog title="Import leads" submitLabel={good.length ? `Import ${good.length}` : "Import"} onSubmit={submit} onClose={onClose}>
      <p className={form.help}>Choose a CSV file. From Excel, use Save As and pick CSV UTF-8. Rows with a problem are skipped.</p>
      <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => choose(e.target.files?.[0])} />
      <button type="button" className={styles.textLink} onClick={() => downloadCsv("hometrack-leads-template.csv", toCsv(toRows([])))}>Download template</button>
      {error && <p className={form.error} role="alert">{error}</p>}
      {rows.length > 0 && (
        <>
          <p><strong>{good.length} ready, {rows.length - good.length} skipped</strong></p>
          <div className={styles.preview}>
            <table>
              <thead><tr><th>Row</th><th>Name</th><th>Phone</th><th>Result</th></tr></thead>
              <tbody>
                {rows.map((r, n) => (
                  <tr key={n}><td>{n + 2}</td><td>{r.lead.name}</td><td>{r.lead.phone}</td><td className={r.problem ? styles.bad : styles.good}>{r.problem || "Ready"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Dialog>
  );
}
