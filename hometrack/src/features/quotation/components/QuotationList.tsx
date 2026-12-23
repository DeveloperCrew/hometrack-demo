"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Send } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CardTabs, MetricsCard, type Metric } from "@/components/ui/MetricsCard";
import { DurationFilter } from "@/components/ui/DurationFilter";
import { useDuration } from "@/hooks/useDuration";
import { inSpan } from "@/lib/duration";
import { PageHeading } from "@/components/layout/PageHeading";
import { StatusMenu, statusLabel } from "@/components/ui/StatusMenu";
import { useToast } from "@/components/ui/Toast";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useOpenFromUrl } from "@/hooks/useOpenFromUrl";
import { quotationService } from "@/services/quotation.service";
import { QUOTATION_TABS, RecentQuotations, type QuotationTab } from "@/features/dashboard/components/RecentQuotations";
import { grandTotal } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import type { Quotation, QuotationStatus } from "@/types/quotation";
import { quoteLabel } from "@/lib/quotation";
import { PrivateProfit } from "./PrivateProfit";
import { QuotationActions } from "./QuotationActions";
import { QuotationModal } from "./QuotationModal";

export function QuotationList() {
  const { all, loading, setStatus } = useDashboardData();
  const toast = useToast();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [tab, setTab] = useState<QuotationTab>("all");
  const [versions, setVersions] = useState<Quotation[]>([]);
  const { id: urlId, clear: clearUrl } = useOpenFromUrl();
  // A link such as /quotation?open=<id> opens that quotation's popup, then tidies the address.
  useEffect(() => {
    if (!urlId) return;
    setViewingId(urlId);
    clearUrl();
  }, [urlId, clearUrl]);
  const d = useDuration();
  const scoped = useMemo(() => all.filter((q) => inSpan(d.span, q.date)), [all, d.span]);
  // Read from the live list so a status change shows up in the popup straight away.
  // Older versions are not in the current list, so they are fetched when asked for.
  const [older, setOlder] = useState<Quotation | null>(null);
  useEffect(() => {
    if (!viewingId || loading || all.some((q) => q.id === viewingId)) { setOlder(null); return; }
    let live = true;
    quotationService.get(viewingId).then((q) => { if (live) setOlder(q ?? null); });
    return () => { live = false; };
  }, [viewingId, loading, all]);
  const viewing = all.find((q) => q.id === viewingId) ?? (older?.id === viewingId ? older : null);

  // Earlier and later versions of the open quotation, so the popup can switch between them.
  useEffect(() => {
    if (!viewing) { setVersions([]); return; }
    let live = true;
    quotationService.versionsOf(viewing).then((v) => { if (live) setVersions(v); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewing?.id, viewing?.supersededBy]);

  const changeStatus = async (q: Quotation, status: QuotationStatus) => {
    try {
      await setStatus(q.id, status);
      toast(`${quoteLabel(q)} marked as ${statusLabel(status)}`);
    } catch {
      toast("Could not update the status. Please try again.", "error");
    }
  };

  const total = (list: typeof scoped) => list.reduce((n, q) => n + grandTotal(q), 0);
  const by = (status: QuotationStatus) => scoped.filter((q) => q.status === status);
  const decided = by("accepted").length + by("rejected").length;
  const plural = (n: number) => `${n} ${n === 1 ? "quotation" : "quotations"}`;
  const metrics: Metric[] = [
    { label: "Quoted", value: formatCurrency(total(scoped)), note: plural(scoped.length) },
    { label: "Accepted", value: formatCurrency(total(by("accepted"))), note: plural(by("accepted").length) },
    { label: "Waiting for reply", value: formatCurrency(total(by("sent"))), note: plural(by("sent").length) },
    { label: "Quotations won", value: decided ? `${Math.round((by("accepted").length / decided) * 100)}%` : "None yet", note: decided ? `${by("accepted").length} of ${decided} decided` : "No accepted or rejected quotations" },
  ];
  const countOf = (t: QuotationTab) => (t === "all" ? scoped.length : by(t).length);

  return (
    <>
      <PageHeading
        title="Quotation"
        description="Create, review and print customer quotations."
        action={<ButtonLink href="/quotation/new"><Plus size={16} /> New quotation</ButtonLink>}
      />
      {!loading && (
        <MetricsCard
          metrics={metrics}
          tabs={<CardTabs label="Quotation status" value={tab} onChange={setTab} items={QUOTATION_TABS.map((t) => ({ id: t.id, label: t.label, count: countOf(t.id) }))} />}
          filters={<DurationFilter d={d} />}
        />
      )}
      {!loading && <RecentQuotations items={scoped} tab={tab} onBulkStatus={async (ids, status) => { await Promise.all(ids.map((id) => setStatus(id, status))); }} onView={(q) => setViewingId(q.id)} onStatusChange={changeStatus} />}
      {viewing && (
        <QuotationModal
          key={viewing.id}
          quotation={viewing}
          onClose={() => setViewingId(null)}
          status={viewing.supersededBy ? undefined : <StatusMenu status={viewing.status} onChange={(next) => changeStatus(viewing, next)} />}
          versions={versions}
          onSelectVersion={setViewingId}
          actions={(
            <>
              <PrivateProfit quotation={viewing} compact />
              <QuotationActions quotation={viewing} />
              {viewing.status === "draft" && !viewing.supersededBy && <Button variant="ghost" onClick={() => changeStatus(viewing, "sent")}><Send size={16} /> Mark as sent</Button>}
            </>
          )}
        />
      )}
    </>
  );
}
