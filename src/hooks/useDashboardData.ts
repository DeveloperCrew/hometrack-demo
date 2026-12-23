"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildReport } from "@/features/reports/compute";
import { grandTotal } from "@/lib/calc";
import { isCurrent } from "@/lib/quotation";
import { balanceDue, todayIso } from "@/lib/invoice-calc";
import { invoiceService } from "@/services/invoice.service";
import { quotationService } from "@/services/quotation.service";
import type { Invoice } from "@/types/invoice";
import type { Quotation, QuotationStatus } from "@/types/quotation";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const sum = (list: Quotation[]) => list.reduce((s, q) => s + grandTotal(q), 0);

export function useDashboardData() {
  const [allQuotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([quotationService.list(), invoiceService.list()]).then(([q, i]) => {
      setQuotations(q);
      setInvoices(i);
      setLoading(false);
    });
  }, []);

  /** Status is changed manually by the admin; persist it and update the lists. */
  const setStatus = useCallback(async (id: string, status: QuotationStatus) => {
    await quotationService.updateStatus(id, status);
    setQuotations((list) => list.map((q) => (q.id === id ? { ...q, status } : q)));
  }, []);

  return useMemo(() => {
    // Older versions of a revised quotation stay saved but do not count.
    const quotations = allQuotations.filter(isCurrent);
    const all = [...quotations].sort((a, b) => b.date.localeCompare(a.date));
    const ref = new Date(all[0]?.date ?? Date.now());
    const accepted = all.filter((q) => q.status === "accepted");
    const sent = all.filter((q) => q.status === "sent");
    const decided = all.filter((q) => q.status === "accepted" || q.status === "rejected");
    const sameMonth = (iso: string, d: Date) => {
      const x = new Date(iso);
      return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth();
    };

    // Money side. Reports already knows how to total what was received and what is still owed.
    const today = todayIso();
    const report = buildReport(invoices, quotations, "all", today);
    const open = invoices.filter((i) => balanceDue(i) > 0);
    // Most urgent first: overdue (oldest due date first), then the ones coming due.
    const collectNext = [...open].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 4);
    const monthly = report.months.slice(-6).map((m) => ({ label: m.label, value: m.received }));

    return {
      loading,
      setStatus,
      all,
      today,
      monthly,
      recentBills: [...invoices].sort((a, b) => b.number - a.number).slice(0, 5),
      paymentFollowUps: collectNext,
      followUps: sent.slice(0, 3),
      money: {
        revenue: report.received,
        revenueMonth: report.months[report.months.length - 1]?.received ?? 0,
        paymentCount: report.paymentCount,
        pending: report.toCollect,
        overdue: report.overdue,
        openCount: report.openCount,
      },
      stats: {
        month: MONTHS[ref.getMonth()],
        quotedThisMonth: sum(all.filter((q) => sameMonth(q.date, ref))),
        quotedCount: all.filter((q) => sameMonth(q.date, ref)).length,
        awaitingValue: sum(sent),
        awaitingCount: sent.length,
        drafts: all.filter((q) => q.status === "draft").length,
        wonValue: sum(accepted),
        wonCount: accepted.length,
        conversion: decided.length ? Math.round((accepted.length / decided.length) * 100) : 0,
      },
    };
  }, [allQuotations, invoices, loading, setStatus]);
}
