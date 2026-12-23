"use client";

import { useState } from "react";
import { DatePopup } from "./DatePopup";
import { ChoiceGroup } from "@/features/billing/components/ChoiceGroup";
import type { Duration } from "@/hooks/useDuration";
import { DURATIONS } from "@/lib/duration";
import styles from "./DurationFilter.module.css";

/** All time / Weekly / Monthly / Yearly / Custom. Custom opens a calendar popup. */
export function DurationFilter({ d }: { d: Duration }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.wrap}>
      {d.caption && <span className={styles.caption}>{d.caption}</span>}
      <ChoiceGroup label="Duration" value={d.id} options={DURATIONS} onChange={(id) => { d.setId(id); setOpen(id === "custom"); }} />
      {open && <DatePopup title="Custom duration" range from={d.custom.from} to={d.custom.to} onApply={(from, to) => d.setCustom(() => ({ from, to }))} onClose={() => setOpen(false)} />}
    </div>
  );
}

