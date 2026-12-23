"use client";

import { useDashboardData } from "@/hooks/useDashboardData";
import { FollowUps } from "./FollowUps";
import { SiteVisits } from "./SiteVisits";
import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeading } from "@/components/layout/PageHeading";
import { PaymentFollowUps } from "./PaymentFollowUps";
import { RecentBills } from "./RecentBills";
import { RecentQuotations } from "./RecentQuotations";
import { RevenueChart } from "./RevenueChart";
import { StatCards } from "./StatCards";
import styles from "./DashboardView.module.css";

export function DashboardView() {
  const { loading, all, stats, money, today, monthly, recentBills, paymentFollowUps, followUps, setStatus } = useDashboardData();

  return (
    <>
      <PageHeading
        title="Dashboard"
        description="Quotations, payments and what needs your follow-up."
        action={<ButtonLink href="/quotation/new"><Plus size={16} /> New quotation</ButtonLink>}
      />
      {loading ? (
        <p className={styles.loading}>Loading your dashboard…</p>
      ) : (
        <>
          <StatCards {...stats} {...money} />
          <div className={styles.layout}>
            <div className={styles.side}>
              <RecentQuotations items={all} tab="all" limit={10} onBulkStatus={async (ids, status) => { await Promise.all(ids.map((id) => setStatus(id, status))); }} />
              <RecentBills items={recentBills} today={today} />
            </div>
            <div className={styles.side}>
              <SiteVisits />
              <PaymentFollowUps items={paymentFollowUps} today={today} />
              <RevenueChart data={monthly} />
              <FollowUps items={followUps} />
            </div>
          </div>
        </>
      )}
    </>
  );
}
