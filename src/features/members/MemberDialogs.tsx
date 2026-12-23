"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { todayIso } from "@/lib/invoice-calc";
import { memberService } from "@/services/member.service";
import type { Member, MemberDetails } from "@/types/member";
import { Dialog } from "./Dialog";
import styles from "./Members.module.css";

export function MemberDialog({ member, onClose }: { member?: Member; onClose: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<MemberDetails>(() => member
    ? { name: member.name, email: member.email, role: member.role, phone: member.phone, joining: member.joining, active: member.active }
    : { name: "", email: "", role: "", phone: "", joining: todayIso(), active: true });
  const [password, setPassword] = useState("");
  const set = (patch: Partial<MemberDetails>) => setD((x) => ({ ...x, ...patch }));

  const save = async () => {
    await memberService.save(d, password, member?.id);
    toast(member ? "Member updated" : `${d.name.trim()} added`);
  };

  return (
    <Dialog title={member ? "Edit member" : "Add member"} submitLabel={member ? "Save changes" : "Add member"} onSubmit={save} onClose={onClose}>
      <div className={styles.grid}>
        <TextField label="Full name" autoFocus value={d.name} onChange={(e) => set({ name: e.target.value })} />
        <TextField label="Role" placeholder="Technician, Accountant" value={d.role} onChange={(e) => set({ role: e.target.value })} />
        <TextField label="Email" type="email" autoComplete="off" disabled={!!member} value={d.email} onChange={(e) => set({ email: e.target.value })} />
        <TextField label="Phone" type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} />
        <TextField label="Joining date" type="date" value={d.joining} onChange={(e) => set({ joining: e.target.value })} />
        {!member && <TextField label="Password" type="password" autoComplete="new-password" hint="At least 6 characters." value={password} onChange={(e) => setPassword(e.target.value)} />}
      </div>
      {member && (
        <Switch label="Active (can sign in)" checked={d.active} onChange={(active) => set({ active })} />
      )}
    </Dialog>
  );
}
