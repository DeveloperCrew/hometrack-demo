"use client";

import { Select, toOptions } from "@/components/ui/Select";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Info, Minus, Plus, Save, Trash2, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextArea, TextField } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { formatAmount, formatCurrency, formatDate } from "@/lib/format";
import { grandTotal } from "@/lib/calc";
import { invoiceHref } from "@/lib/links";
import { isCurrent, quoteLabel } from "@/lib/quotation";
import { addDays, amountPaid, daysBetween, invoiceDiscount, invoiceStatus, invoiceTotal } from "@/lib/invoice-calc";
import { DuplicateBillError, invoiceService } from "@/services/invoice.service";
import { quotationService } from "@/services/quotation.service";
import type { Invoice } from "@/types/invoice";
import type { DiscountType, LineItem, Quotation, QuotationStatus } from "@/types/quotation";
import type { InvoiceDraft } from "../types";
import { settingsService } from "@/services/settings.service";
import { DISCOUNT_TYPES, DUE_PRESETS, MODES, applyDefaults, draftDiscount, draftIssue, draftToEdit, draftToInvoice, emptyDraft, fromQuotation, invoiceToDraft, newItem } from "../utils";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import { ChoiceGroup } from "./ChoiceGroup";
import { TermsPicker } from "@/features/settings/components/TermsPicker";
import { InvoiceSummary } from "./InvoiceSummary";
import styles from "./InvoiceForm.module.css";

/** A quotation can be billed once, unless that bill was cancelled. Rejected ones cannot be billed; drafts and sent ones can, and become Accepted when billed. */
const BILLABLE: { status: QuotationStatus; label: string }[] = [
  { status: "accepted", label: "Accepted" }, { status: "sent", label: "Sent" }, { status: "draft", label: "Draft" }, { status: "expired", label: "Expired" },
];
const isBillable = (q: Quotation, bills: Invoice[]) => isCurrent(q) && BILLABLE.some((b) => b.status === q.status) && !bills.some((i) => i.quotationId === q.id && !i.cancelledAt);

/** New invoice, or (on /billing/[id]/edit) changes to a saved one. */
export function InvoiceForm() {
  const { id } = useParams<{ id?: string }>();
  const router = useRouter();
  const toast = useToast();
  const [draft, setDraft] = useState<InvoiceDraft>(emptyDraft);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [focusId, setFocusId] = useState<string>();
  const [existing, setExisting] = useState<Invoice | null>(null);
  const [problem, setProblem] = useState<"missing" | "locked" | null>(null);

  useEffect(() => {
    Promise.all([invoiceService.list(), quotationService.list()]).then(([inv, qs]) => {
      setInvoices(inv);
      setQuotes(qs);
      setLoaded(true);
      if (id) {
        const found = inv.find((i) => i.id === id);
        if (!found) return setProblem("missing");
        if (found.cancelledAt) return setProblem("locked");
        setExisting(found);
        setDraft(invoiceToDraft(found));
        return;
      }
      // Bank and UPI lines rarely change, so reuse the ones typed on the last invoice.
      const last = [...inv].sort((a, b) => b.number - a.number).find((i) => i.paymentDetails);
      // Opening from a quotation: /billing/new?quotation=q-452
      const wanted = new URLSearchParams(window.location.search).get("quotation");
      const from = qs.find((q) => q.id === wanted && isBillable(q, inv));
      const settings = settingsService.get();
      setDraft((d) => {
        const base = applyDefaults(d, settings);
        // Payment lines: Settings first, otherwise the ones typed on the last invoice.
        return { ...base, ...(from ? fromQuotation(from) : {}), paymentDetails: base.paymentDetails || last?.paymentDetails || "" };
      });
    });
  }, [id]);

  const change = (patch: Partial<InvoiceDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const nextNumber = existing?.number ?? Math.max(0, ...invoices.map((i) => i.number)) + 1;
  const ready = quotes.filter((q) => isBillable(q, invoices)).sort((a, b) => b.number - a.number);
  const picked = ready.find((q) => q.id === draft.quotationId);
  const subtotalOf = (items: LineItem[]) => items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  // Switching between ₹ and % keeps the same discount, written the other way.
  const setDiscountType = (discountType: DiscountType) => {
    if (discountType === draft.discountType) return;
    const sub = subtotalOf(draft.items);
    const amount = draftDiscount(draft);
    change({ discountType, discount: discountType === "percent" ? (sub > 0 ? Math.round((amount / sub) * 10000) / 100 : 0) : amount });
  };

  // When editing, the summary keeps showing the payments already received.
  const preview: Invoice = useMemo(() => (existing ? { ...draftToInvoice(draft), id: existing.id, number: existing.number, payments: existing.payments } : { ...draftToInvoice(draft), id: "", number: nextNumber }), [draft, nextNumber, existing]);
  const paid = existing ? amountPaid(existing) : 0;
  const total = invoiceTotal(preview);
  const issue = draftIssue(draft, paid);
  const dueGap = daysBetween(draft.date, draft.dueDate);
  const duePreset = DUE_PRESETS.find((p) => Number(p.id) === dueGap)?.id ?? null;

  const updateItem = (id: string, patch: Partial<LineItem>) => change({ items: draft.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const removeItem = (id: string) => change({ items: draft.items.filter((i) => i.id !== id) });
  const addItem = () => {
    const item = newItem();
    setFocusId(item.id);
    change({ items: [...draft.items, item] });
  };
  const setDate = (date: string) => change({ date, dueDate: duePreset !== null ? addDays(date, dueGap) : draft.dueDate });

  const save = async () => {
    setSaving(true);
    try {
      if (existing) {
        await invoiceService.update(existing.id, draftToEdit(draft));
        toast(`INV-${existing.number} was updated.`, "success", { title: "Invoice updated" });
        router.push(invoiceHref(existing.id));
        return;
      }
      const created = await invoiceService.create(draftToInvoice(draft));
      // Billing a quotation that was still Draft or Sent means the customer said yes, so it becomes Accepted.
      if (picked && picked.status !== "accepted") await quotationService.updateStatus(picked.id, "accepted").catch(() => undefined);
      toast(`INV-${created.number} for ${created.customer}, ${formatCurrency(invoiceTotal(created))}. Record payments on it as they arrive.`, "success", { title: "Invoice created" });
      router.push(invoiceHref(created.id));
    } catch (e) {
      toast(e instanceof DuplicateBillError || (existing && e instanceof Error) ? (e as Error).message : "Could not save the invoice. Please try again.", "error");
      setSaving(false);
    }
  };

  if (problem) {
    return (
      <div className={styles.state}>
        <p>{problem === "missing" ? "We couldn’t find this invoice. It may have been cleared from local storage." : "A cancelled bill stays on record as it was, so it can’t be edited."}</p>
        <ButtonLink href="/billing" variant="ghost">Back to billing</ButtonLink>
      </div>
    );
  }
  if (id && !existing) return <p className={styles.state}>Loading invoice…</p>;

  return (
    <>
      <header className={styles.top}>
        <h1 className={styles.title}>{existing ? "Edit invoice" : draft.quotationId ? "Bill from quotation" : "New invoice"} {loaded && <span className={styles.number}>INV-{nextNumber}</span>}</h1>
        <div className={styles.topRight}>
          {existing && <InvoiceStatusBadge status={invoiceStatus(existing)} />}
          <ButtonLink href="/billing" variant="ghost">Cancel</ButtonLink>
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.stack}>
          {!existing && ready.length > 0 && (
            <section className={`${styles.section} ${styles.from}`}>
              <div className={styles.fromText}>
                <h2 className={styles.heading}>Start from a quotation</h2>
                <p className={styles.lead}>{picked && picked.status !== "accepted" ? `${quoteLabel(picked)} is ${picked.status}. It will be marked Accepted when you save this bill.` : "Copies the customer, items and discount. You can still change anything."}</p>
              </div>
              <div className={styles.fromPick}>
                <div className={styles.picker}>
                  <Select label="Quotation to bill" placeholder="Choose a quotation" value={draft.quotationId ?? ""}
                    onChange={(id) => { const q = ready.find((r) => r.id === id); if (q) change(fromQuotation(q)); }}
                    options={BILLABLE.flatMap(({ status, label }) => ready.filter((q) => q.status === status).map((q) => ({ value: q.id, label: `${quoteLabel(q)}, ${q.customer}`, hint: formatCurrency(grandTotal(q)), group: label })))} />
                </div>
                {draft.quotationId && <Button variant="ghost" onClick={() => setDraft({ ...applyDefaults(emptyDraft(), settingsService.get()), paymentDetails: draft.paymentDetails })}><X size={15} /> Clear</Button>}
              </div>
            </section>
          )}

          <section className={styles.section}>
            <h2 className={styles.heading}>Who is this invoice for?</h2>
            <p className={styles.lead}>Only the name is required. Contact details print under “Bill to”.</p>
            <div className={styles.grid}>
              <div className={styles.full}>
                <Select editable showLabel label="Customer or company name" value={draft.customer} onChange={(customer) => change({ customer })} inputProps={{ placeholder: "e.g. Keerthi Nagar Residency", autoFocus: true }}
                  options={toOptions([...new Set([...invoices.map((i) => i.customer), ...quotes.map((q) => q.customer)].filter(Boolean))])} />
              </div>
              <TextField label="Phone" value={draft.phone} onChange={(e) => change({ phone: e.target.value })} inputMode="tel" />
              <TextField label="Email" type="email" value={draft.email} onChange={(e) => change({ email: e.target.value })} />
              <div className={styles.full}><TextArea label="Address" value={draft.address} onChange={(e) => change({ address: e.target.value })} placeholder="Street, area, city" /></div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>What are you billing for?</h2>
            <p className={styles.lead}>Type each item and its price. Nothing is pulled from stock.</p>
            <div className={styles.scroll}>
              <table className={styles.items}>
                <thead><tr><th>Item</th><th className={styles.right}>Unit price (₹)</th><th className={styles.right}>Qty</th><th>Unit</th><th className={styles.right}>Amount</th><th /></tr></thead>
                <tbody>
                  {draft.items.map((i) => (
                    <tr key={i.id}>
                      <td><input className={styles.cell} aria-label="Item name" value={i.name} placeholder="e.g. 2 MP IP Camera" autoFocus={i.id === focusId} onChange={(e) => updateItem(i.id, { name: e.target.value })} /></td>
                      <td><input className={`${styles.cell} ${styles.right}`} aria-label="Unit price" type="number" min={0} value={i.unitPrice || ""} onChange={(e) => updateItem(i.id, { unitPrice: Number(e.target.value) })} /></td>
                      <td>
                        <div className={styles.qty}>
                          <button type="button" aria-label="Decrease quantity" disabled={i.qty <= 1} onClick={() => updateItem(i.id, { qty: i.qty - 1 })}><Minus size={14} /></button>
                          <input aria-label="Quantity" type="number" min={1} value={i.qty || ""} onChange={(e) => updateItem(i.id, { qty: Number(e.target.value) })} onKeyDown={(e) => e.key === "Enter" && addItem()} />
                          <button type="button" aria-label="Increase quantity" onClick={() => updateItem(i.id, { qty: i.qty + 1 })}><Plus size={14} /></button>
                        </div>
                      </td>
                      <td><input className={`${styles.cell} ${styles.unit}`} aria-label="Unit, optional" value={i.unit ?? ""} placeholder="nos" onChange={(e) => updateItem(i.id, { unit: e.target.value })} /></td>
                      <td className={styles.amount}>{formatAmount(i.unitPrice * i.qty)}</td>
                      <td><button type="button" className={styles.remove} aria-label="Remove item" disabled={draft.items.length === 1} onClick={() => removeItem(i.id)}><Trash2 size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button variant="ghost" className={styles.add} onClick={addItem}><Plus size={16} /> Add item</Button>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>Discount</h2>
            <div className={styles.grid}>
              <div className={`${styles.field} ${styles.full}`}>
                <span className={styles.fieldLabel}>Discount type</span>
                <ChoiceGroup label="Discount type" value={draft.discountType} options={DISCOUNT_TYPES} onChange={setDiscountType} />
              </div>
              <TextField
                label={draft.discountType === "percent" ? "Discount (%)" : "Discount (₹)"}
                type="number" min={0} max={draft.discountType === "percent" ? 100 : undefined}
                value={draft.discount || ""} placeholder="0"
                onChange={(e) => change({ discount: Math.max(0, draft.discountType === "percent" ? Math.min(Number(e.target.value), 100) : Number(e.target.value)) })}
                hint={draft.discountType === "percent" && draft.discount > 0 ? `− ${formatCurrency(invoiceDiscount(preview))} off the subtotal` : "Taken off the subtotal"}
              />
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>{existing ? "Dates" : "Dates and advance"}</h2>
            <div className={styles.grid}>
              <TextField label="Invoice date" type="date" value={draft.date} onChange={(e) => setDate(e.target.value)} />
              <TextField label="Payment due on" type="date" value={draft.dueDate} min={draft.date} onChange={(e) => change({ dueDate: e.target.value })} hint={`Due ${formatDate(draft.dueDate)}`} />
              <div className={`${styles.field} ${styles.full}`}>
                <span className={styles.fieldLabel}>Due after</span>
                <ChoiceGroup label="Due after" value={duePreset} onChange={(d) => change({ dueDate: addDays(draft.date, Number(d)) })} options={DUE_PRESETS} />
              </div>
              {existing ? (
                <p className={`${styles.full} ${styles.locked}`}><Info size={15} aria-hidden /> {paid > 0 ? `${formatCurrency(paid)} already received. ` : ""}Payments are added or removed with Record payment on the invoice, not here.</p>
              ) : (
                <>
                <div className={styles.field}>
                  <TextField label="Advance received (₹)" type="number" min={0} value={draft.advance || ""} placeholder="0" onChange={(e) => change({ advance: Number(e.target.value) })} hint={draft.advance > 0 ? `Saved as a payment dated ${formatDate(draft.date)}` : "Leave empty if nothing has been paid yet"} />
                  {total > 0 && (
                    <div className={styles.quick}>
                      <button type="button" onClick={() => change({ advance: Math.round(total * 0.5) })}>50% advance</button>
                      <button type="button" onClick={() => change({ advance: 0 })} disabled={!draft.advance}>None</button>
                    </div>
                  )}
                </div>
                {draft.advance > 0 && (
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Paid by</span>
                    <ChoiceGroup label="Advance paid by" value={draft.advanceMode} onChange={(m) => change({ advanceMode: m })} options={MODES} />
                  </div>
                )}
                </>
              )}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>Payment details and notes</h2>
            <p className={styles.lead}>Both print on the invoice. Skip whatever you don’t need.</p>
            <div className={styles.grid}>
              <TextArea label="How to pay you" rows={4} value={draft.paymentDetails} onChange={(e) => change({ paymentDetails: e.target.value })} placeholder={"Bank name, account number, IFSC\nUPI ID"} hint="Remembered for your next invoice" />
              <TextArea label="Note to customer" rows={4} value={draft.notes} onChange={(e) => change({ notes: e.target.value })} placeholder="e.g. Balance payable after work completion" />
            </div>
            <TextArea label="Terms and conditions" rows={5} value={draft.terms} onChange={(e) => change({ terms: e.target.value })} hint="One term per line. Pre-filled from Settings." />
            <TermsPicker kind="invoice" onReplace={(terms) => change({ terms })} onAdd={(terms) => change({ terms: [draft.terms.trim(), terms].filter(Boolean).join("\n") })} />
          </section>
        </div>

        <InvoiceSummary invoice={preview} hint={issue}>
          <Button onClick={save} disabled={!!issue || saving}><Save size={16} /> {saving ? "Saving…" : existing ? "Save changes" : "Save invoice"}</Button>
        </InvoiceSummary>
      </div>
    </>
  );
}
