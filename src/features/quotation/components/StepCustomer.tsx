import { Select, toOptions } from "@/components/ui/Select";
import { TextArea, TextField } from "@/components/ui/Field";
import { formatDate } from "@/lib/format";
import type { Quotation } from "@/types/quotation";
import type { StepProps } from "../types";
import { draftToQuotation } from "../utils";
import styles from "./StepForm.module.css";

export function StepCustomer({ draft, onChange, known = [], bare }: StepProps & { known?: Quotation[] }) {
  // Picking a returning customer fills in the contact details they gave last time.
  const pickCustomer = (customer: string) => {
    const prev = known.find((q) => q.customer === customer);
    onChange({
      customer,
      ...(prev && !draft.address && !draft.phone && !draft.email
        ? { address: prev.address ?? "", phone: prev.phone ?? "", email: prev.email ?? "" }
        : {}),
    });
  };

  return (
    <>
      {!bare && <>
        <h2 className={styles.heading}>Who is this quotation for?</h2>
        <p className={styles.lead}>Only the name is required. Contact details print under “Quotation to”.</p>
      </>}
      <div className={styles.grid}>
        <div className={styles.full}>
          <Select editable showLabel label="Customer or company name" value={draft.customer} onChange={pickCustomer} inputProps={{ placeholder: "e.g. Keerthi Nagar Residency", autoFocus: true }}
            options={toOptions([...new Set(known.map((q) => q.customer).filter(Boolean))])} />
        </div>
        <TextField label="Phone" value={draft.phone} onChange={(e) => onChange({ phone: e.target.value })} inputMode="tel" />
        <TextField label="Email" type="email" value={draft.email} onChange={(e) => onChange({ email: e.target.value })} />
        <div className={styles.full}>
          <TextArea label="Address" value={draft.address} onChange={(e) => onChange({ address: e.target.value })} placeholder="Street, area, city" />
        </div>
        <div className={styles.full}>
          <TextField label="Subject" value={draft.subject} onChange={(e) => onChange({ subject: e.target.value })} />
        </div>
        <TextField label="Quotation date" type="date" value={draft.date} onChange={(e) => onChange({ date: e.target.value })} />
        <TextField label="Valid for (days)" type="number" min={1} value={draft.validDays} onChange={(e) => onChange({ validDays: Number(e.target.value) || 1 })} hint={`Valid until ${formatDate(draftToQuotation(draft).validUntil)}`} />
      </div>
    </>
  );
}
