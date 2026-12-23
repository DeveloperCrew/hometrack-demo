"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Eye, IndianRupee, Plus, Receipt } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { BulkBar, BulkButton } from "@/components/ui/BulkBar";
import { Checkbox } from "@/components/ui/Checkbox";
import { useToast } from "@/components/ui/Toast";
import { useSelection } from "@/hooks/useSelection";
import { downloadCsv } from "@/lib/csv";
import { invoicesToCsv } from "@/features/reports/compute";
import { CardTabs, MetricsCard } from "@/components/ui/MetricsCard";
import { DurationFilter } from "@/components/ui/DurationFilter";
import { useDuration } from "@/hooks/useDuration";
import { inSpan } from "@/lib/duration";
import { PageHeading } from "@/components/layout/PageHeading";
import { useInvoices } from "@/hooks/useInvoices";
import { useOpenFromUrl } from "@/hooks/useOpenFromUrl";
import { formatCurrency, formatShort } from "@/lib/format";
import { amountPaid, balanceDue, invoiceStatus, invoiceTotal, todayIso } from "@/lib/invoice-calc";
import type { Invoice, InvoiceStatus } from "@/types/invoice";
import { dueNote } from "../utils";
import { billingMetrics } from "./BillingStats";
import { InvoiceModal } from "./InvoiceModal";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import styles from "./BillingList.module.css";

type Tab = "all" | InvoiceStatus;
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "unpaid", label: "Unpaid" },
  { id: "partial", label: "Partly paid" },
  { id: "paid", label: "Paid" },
  { id: "cancelled", label: "Cancelled" },
];

export function BillingList() {
  const { invoices, loading, update } = useInvoices();
  const [viewing, setViewing] = useState<{ id: string; pay: boolean } | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const fromUrl = useOpenFromUrl();
  const { id: urlId, pay: urlPay, clear: clearUrl } = fromUrl;
  // A link such as /billing?open=<id> opens that bill's popup, then tidies the address.
  useEffect(() => {
    if (!urlId) return;
    setViewing({ id: urlId, pay: urlPay });
    clearUrl();
  }, [urlId, urlPay, clearUrl]);
  const today = todayIso();
  const d = useDuration();

  const scoped = useMemo(() => invoices.filter((i) => inSpan(d.span, i.date)), [invoices, d.span]);
  const rows = useMemo(() => scoped.map((i) => ({ invoice: i, status: invoiceStatus(i, today) })), [scoped, today]);
  const countOf = (t: Tab) => (t === "all" ? rows.length : rows.filter((r) => r.status === t).length);

  const filtered = rows.filter((r) => tab === "all" || r.status === tab);
  const visible = filtered;
  const ids = useMemo(() => visible.map((r) => r.invoice.id), [visible]);
  const pick = useSelection(ids);
  const toast = useToast();
  // Read from the live list so a payment shows up in the popup straight away.
  const open = invoices.find((i) => i.id === viewing?.id) ?? null;
  const exportSelected = () => {
    const list = visible.filter((r) => pick.selected.includes(r.invoice.id)).map((r) => r.invoice);
    downloadCsv("hometrack-invoices-selected.csv", invoicesToCsv(list, today));
    toast(`${list.length} ${list.length === 1 ? "invoice" : "invoices"} exported`);
  };

  return (
    <>
      <PageHeading
        title="Billing"
        description="Invoices and the payments you receive against them."
        action={<ButtonLink href="/billing/new"><Plus size={16} /> New invoice</ButtonLink>}
      />

      {!loading && invoices.length > 0 && (
        <MetricsCard
          metrics={billingMetrics(invoices, today, d.span)}
          tabs={(
            <CardTabs
              label="Invoice status"
              value={tab}
              onChange={(id: Tab) => { setTab(id); }}
              items={TABS.map((t) => ({ id: t.id, label: t.label, count: countOf(t.id), alert: t.id === "overdue" && countOf("overdue") > 0 }))}
            />
          )}
          filters={<DurationFilter d={d} />}
        />
      )}

      {!loading && invoices.length === 0 && (
        <section className={styles.blank}>
          <Receipt size={28} strokeWidth={1.6} />
          <h2>No invoices yet</h2>
          <p>Start from an accepted quotation, or type the items in yourself.</p>
          <ButtonLink href="/billing/new"><Plus size={16} /> New invoice</ButtonLink>
        </section>
      )}

      {!loading && invoices.length > 0 && (
        <section className={styles.panel}>
          {pick.selected.length > 0 && (
            <BulkBar count={pick.selected.length} noun="invoice" onClear={pick.clear}>
              <BulkButton onClick={exportSelected}><Download size={14} /> Export CSV</BulkButton>
            </BulkBar>
          )}
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.check}><Checkbox label="Select all invoices" checked={pick.allOn} indeterminate={pick.someOn} onChange={pick.toggleAll} /></th>
                  <th>Invoice</th><th>Customer</th><th className={styles.num}>Total</th><th>Received</th><th>Due</th><th>Status</th><th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {visible.map(({ invoice: i, status }) => {
                  const total = invoiceTotal(i);
                  const paid = amountPaid(i);
                  const balance = balanceDue(i);
                  const due = dueNote(i, status, today);
                  return (
                    <tr key={i.id} className={styles.row} data-selected={pick.has(i.id) ? "true" : undefined} onClick={() => setViewing({ id: i.id, pay: false })}>
                      <td className={styles.check} onClick={(e) => e.stopPropagation()}><Checkbox label={`Select INV-${i.number}`} checked={pick.has(i.id)} onChange={() => pick.toggle(i.id)} /></td>
                      <td>
                        <button type="button" className={`${styles.primary} ${styles.link}`} aria-label={`View INV-${i.number}`}>INV-{i.number}</button>
                        <span className={styles.secondary}>Dated {formatShort(i.date)}{i.quotationNumber ? `, from QT-${i.quotationNumber}` : ""}</span>
                      </td>
                      <td><span className={styles.primary}>{i.customer}</span><span className={styles.secondary}>{i.items.length} {i.items.length === 1 ? "item" : "items"}</span></td>
                      <td className={styles.num}><span className={styles.primary}>{formatCurrency(total)}</span></td>
                      <td>
                        <div className={styles.received}>
                          <span className={styles.primary}>{formatCurrency(paid)}</span>
                          <span className={styles.meter} aria-hidden><span style={{ width: `${total ? Math.min(100, (paid / total) * 100) : 0}%` }} /></span>
                          <span className={styles.secondary}>{balance > 0 ? `${formatCurrency(balance)} left` : "Nothing left"}</span>
                        </div>
                      </td>
                      <td><span className={styles.primary}>{formatShort(i.dueDate)}</span><span className={`${styles.secondary} ${due.late ? styles.late : ""}`}>{due.text}</span></td>
                      <td><InvoiceStatusBadge status={status} /></td>
                      <td className={styles.num}>
                        {balance > 0
                          ? <button type="button" className={styles.action} onClick={(e) => { e.stopPropagation(); setViewing({ id: i.id, pay: true }); }}><IndianRupee size={14} /> Record payment</button>
                          : <button type="button" className={`${styles.action} ${styles.quiet}`} onClick={(e) => { e.stopPropagation(); setViewing({ id: i.id, pay: false }); }}><Eye size={14} /> View</button>}
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 && (
                  <tr><td colSpan={8} className={styles.empty}>No invoices in this view. Try another duration or tab.</td></tr>
                )}
              </tbody>
            </table>
          </div>

        </section>
      )}

      {viewing && open && <InvoiceModal key={viewing.id} invoice={open} withPayments={viewing.pay} onChange={update} onClose={() => setViewing(null)} />}
    </>
  );
}
