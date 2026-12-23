"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./Members.module.css";

interface Props {
  title: string;
  submitLabel: string;
  onSubmit: () => Promise<void> | void;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/** A small form popup. Errors thrown by onSubmit are shown above the buttons. */
export function Dialog({ title, submitLabel, onSubmit, onClose, children, className = "" }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closeFn = useRef(onClose);
  closeFn.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFn.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
      setBusy(false);
    }
  };

  return createPortal(
    <div className={styles.root} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className={`${styles.dialog} ${className}`} role="dialog" aria-modal="true" aria-label={title} onSubmit={submit} noValidate>
        <header className={styles.dialogHead}>
          <h2>{title}</h2>
          <button type="button" className={styles.icon} aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <footer className={styles.dialogFoot}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{submitLabel}</Button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
