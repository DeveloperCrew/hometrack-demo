"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import styles from "./Select.module.css";

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  group?: string;
  icon?: ReactNode;
  tone?: Tone;
}
export type Tone = "info" | "warn" | "ok" | "bad";

interface Props {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  /** Accessible name. Also shown above the control when showLabel is set. */
  label: string;
  showLabel?: boolean;
  placeholder?: string;
  /** "pill" is the coloured status control used inside table rows. */
  variant?: "field" | "pill";
  /** Lets the person type a new value. The options become suggestions. */
  editable?: boolean;
  className?: string;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}

/** The app's dropdown. The menu is drawn on the page body, so tables and popups never clip it. */
export function Select({ options, value, onChange, label, showLabel, placeholder = "Choose…", variant = "field", editable, className = "", inputProps }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [typed, setTyped] = useState(false);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const id = useId();
  const chosen = options.find((o) => o.value === value);
  const shown = editable && typed ? options.filter((o) => o.label.toLowerCase().includes(value.trim().toLowerCase())) : options;
  const expanded = open && shown.length > 0;

  const show = () => {
    setPos(null);
    setTyped(false);
    setActive(editable ? -1 : Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (next: string) => {
    setOpen(false);
    if (next !== value) onChange(next);
  };

  // Opens below the control, or above it when there is more room there.
  useLayoutEffect(() => {
    if (!expanded || !anchor.current || !menu.current) return;
    const t = anchor.current.getBoundingClientRect();
    const height = menu.current.scrollHeight;
    const width = Math.max(t.width, 190);
    const under = window.innerHeight - t.bottom - 14;
    const over = t.top - 14;
    const below = height <= under || under >= over;
    const max = Math.min(300, below ? under : over);
    setPos({
      top: below ? t.bottom + 6 : t.top - 6 - Math.min(height, max),
      left: Math.max(8, Math.min(t.left, window.innerWidth - width - 8)),
      width,
      maxHeight: max,
    });
  }, [expanded, shown.length]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const at = e.target as Node;
      if (!anchor.current?.contains(at) && !menu.current?.contains(at)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", outside, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (pos && active >= 0) menu.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [pos, active]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!expanded) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + shown.length) % shown.length);
    } else if (expanded && (e.key === "Enter" || (e.key === " " && !editable)) && shown[active]) {
      e.preventDefault();
      pick(shown[active].value);
    } else if (expanded && e.key === "Escape") {
      // Close only the menu, not the popup around it.
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
    } else if (e.key === "Tab") setOpen(false);
  };

  const shared = {
    role: "combobox",
    "aria-label": label,
    "aria-expanded": expanded,
    "aria-controls": expanded ? id : undefined,
    "aria-activedescendant": expanded && active >= 0 ? `${id}-${active}` : undefined,
    onKeyDown,
    onBlur: () => setOpen(false),
  };

  return (
    <div className={`${styles.root} ${variant === "pill" ? styles.pillRoot : ""}`}>
      {showLabel && <span className={styles.label} aria-hidden>{label}</span>}
      <div ref={anchor} className={styles.anchor}>
        {editable ? (
          <input {...inputProps} {...shared} className={className || styles.input} value={value} autoComplete="off" onClick={show}
            onChange={(e) => { onChange(e.target.value); if (!open) show(); setTyped(true); setActive(-1); }} />
        ) : (
          <button type="button" {...shared} className={`${variant === "pill" ? styles.pill : styles.trigger} ${chosen?.tone ? styles[chosen.tone] : ""} ${className}`}
            onClick={() => (open ? setOpen(false) : show())}>
            {chosen?.icon}
            <span className={styles.text}>{chosen?.label ?? placeholder}</span>
            <ChevronDown size={14} className={styles.chevron} aria-hidden />
          </button>
        )}
      </div>
      {expanded && createPortal(
        <ul ref={menu} id={id} className={styles.menu} role="listbox" aria-label={label} style={pos ?? { visibility: "hidden" }} onMouseDown={(e) => e.preventDefault()}>
          {shown.map((o, n) => (
            <li key={o.value} id={`${id}-${n}`} role="option" aria-selected={o.value === value} data-active={n === active ? "true" : undefined}
              className={styles.option} onMouseEnter={() => setActive(n)} onClick={() => pick(o.value)}>
              {o.group && o.group !== shown[n - 1]?.group && <span className={styles.group}>{o.group}</span>}
              <span className={styles.row}>
                {o.icon && <span className={`${styles.icon} ${o.tone ? styles[o.tone] : ""}`}>{o.icon}</span>}
                <span className={styles.name}>{o.label}{o.hint && <small>{o.hint}</small>}</span>
                {o.value === value && <Check size={15} className={styles.tick} aria-hidden />}
              </span>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  );
}

export const toOptions = (values: string[]): SelectOption[] => values.map((v) => ({ value: v, label: v }));
