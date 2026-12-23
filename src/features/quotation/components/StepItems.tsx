import { Select } from "@/components/ui/Select";
import { useState } from "react";
import { Lock, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/features/billing/components/ChoiceGroup";
import { discountAmount } from "@/lib/calc";
import { formatAmount } from "@/lib/format";
import type { DiscountType, LineItem } from "@/types/quotation";
import type { StepProps } from "../types";
import { newItem, type KnownItem } from "../utils";
import styles from "./StepForm.module.css";

const DISCOUNT_TYPES: { id: DiscountType; label: string }[] = [{ id: "fixed", label: "₹ Amount" }, { id: "percent", label: "% Percent" }];

export function StepItems({ draft, onChange, suggestions = [], bare }: StepProps & { suggestions?: KnownItem[] }) {
  const [focusId, setFocusId] = useState<string>();
  // Buying prices stay out of the way until asked for.
  const [showCost, setShowCost] = useState(() => draft.items.some((i) => i.costPrice !== undefined));
  const update = (id: string, patch: Partial<LineItem>) =>
    onChange({ items: draft.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const remove = (id: string) => onChange({ items: draft.items.filter((i) => i.id !== id) });
  const add = () => {
    const item = newItem();
    setFocusId(item.id);
    onChange({ items: [...draft.items, item] });
  };
  // Typing a name used before fills its last price, unit and buying price.
  const rename = (i: LineItem, name: string) => {
    const known = suggestions.find((k) => k.name.toLowerCase() === name.trim().toLowerCase());
    update(i.id, known && !i.unitPrice ? { name, unitPrice: known.unitPrice, unit: i.unit ?? known.unit, costPrice: i.costPrice ?? known.costPrice } : { name });
  };
  const discount = discountAmount(draft);

  return (
    <>
      {!bare && <>
        <h2 className={styles.heading}>What are you quoting?</h2>
        <p className={styles.lead}>Add each material or service with its unit price and quantity. Names you used before are suggested.</p>
      </>}

      <div className={styles.scroll}>
        <table className={styles.items}>
          <thead>
            <tr>
              <th>Item</th><th className={styles.right}>Unit price (₹)</th>
              {showCost && <th className={styles.right}><Lock size={11} /> Buying price (₹)</th>}
              <th className={styles.right}>Qty</th><th className={styles.right}>Amount</th><th />
            </tr>
          </thead>
          <tbody>
            {draft.items.map((i) => (
              <tr key={i.id}>
                <td><Select editable label="Item name" className={styles.cell} value={i.name} onChange={(name) => rename(i, name)} inputProps={{ placeholder: "e.g. 2 MP IP Camera", autoFocus: i.id === focusId }}
                  options={suggestions.map((k) => ({ value: k.name, label: k.name, hint: `₹${formatAmount(k.unitPrice)}` }))} /></td>
                <td><input className={`${styles.cell} ${styles.right}`} aria-label="Unit price" type="number" min={0} value={i.unitPrice || ""} onChange={(e) => update(i.id, { unitPrice: Number(e.target.value) })} /></td>
                {showCost && <td><input className={`${styles.cell} ${styles.right}`} aria-label="Buying price (private)" type="number" min={0} value={i.costPrice ?? ""} onChange={(e) => update(i.id, { costPrice: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>}
                <td>
                  <div className={styles.qty}>
                    <button type="button" aria-label="Decrease quantity" disabled={i.qty <= 1} onClick={() => update(i.id, { qty: i.qty - 1 })}><Minus size={14} /></button>
                    <input aria-label="Quantity" type="number" min={1} value={i.qty || ""} onChange={(e) => update(i.id, { qty: Number(e.target.value) })} onKeyDown={(e) => e.key === "Enter" && add()} />
                    <button type="button" aria-label="Increase quantity" onClick={() => update(i.id, { qty: i.qty + 1 })}><Plus size={14} /></button>
                    <span className={styles.unit}>{i.unit}</span>
                  </div>
                </td>
                <td className={styles.amount}>{formatAmount(i.unitPrice * i.qty)}</td>
                <td><button type="button" className={styles.remove} aria-label="Remove item" disabled={draft.items.length === 1} onClick={() => remove(i.id)}><Trash2 size={16} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.tools}>
        <Button variant="ghost" onClick={add}><Plus size={16} /> Add item</Button>
        <Button variant="ghost" onClick={() => setShowCost(!showCost)} aria-pressed={showCost}><Lock size={15} /> {showCost ? "Hide buying prices" : "Add buying prices (private)"}</Button>
      </div>

      <div className={styles.discount}>
        <span className={styles.discountLabel}>Discount</span>
        <ChoiceGroup label="Discount type" value={draft.discountType} options={DISCOUNT_TYPES} onChange={(v) => onChange({ discountType: v as DiscountType })} />
        <input className={`${styles.cell} ${styles.discountInput}`} aria-label="Discount value" type="number" min={0} max={draft.discountType === "percent" ? 100 : undefined} value={draft.discountValue || ""} placeholder="0" onChange={(e) => onChange({ discountValue: Math.max(0, Number(e.target.value)) })} />
        {discount > 0 && <span className={styles.discountNote}>− ₹{formatAmount(discount)} off the total</span>}
      </div>
    </>
  );
}
