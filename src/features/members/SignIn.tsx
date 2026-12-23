"use client";

import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { memberService } from "@/services/member.service";
import styles from "./Members.module.css";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await memberService.signIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setBusy(false);
    }
  };

  return (
    <main className={styles.gate}>
      <form className={styles.signIn} onSubmit={submit} noValidate>
        <span className={styles.logo}>Home<b>track</b></span>
        <h1>Sign in</h1>
        <TextField label="Email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <Button type="submit" disabled={busy || !email || !password}><LogIn size={16} /> Sign in</Button>
      </form>
    </main>
  );
}
