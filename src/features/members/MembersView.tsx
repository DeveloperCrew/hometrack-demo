"use client";

import { Select, toOptions } from "@/components/ui/Select";
import { useEffect, useState } from "react";
import { KeyRound, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { PageHeading } from "@/components/layout/PageHeading";
import { Button } from "@/components/ui/Button";
import { CardTabs } from "@/components/ui/MetricsCard";
import { useToast } from "@/components/ui/Toast";
import { formatShort } from "@/lib/format";
import { initials } from "@/lib/initials";
import { auth, firebaseReady } from "@/lib/firebase";
import { IDLE_MS, memberService } from "@/services/member.service";
import type { ActivityEntry, Member } from "@/types/member";
import { MemberDialog } from "./MemberDialogs";
import styles from "./Members.module.css";

type Tab = "members" | "activity";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
/** Local calendar day, so an early-morning sign-in is not filed under the day before. */
const day = (iso: string) => {
  const d = new Date(iso);
  return formatShort(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
};
const duration = (from: string, to: string) => {
  const mins = Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60000);
  if (mins < 1) return "Under 1 min";
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
};

export function MembersView() {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [log, setLog] = useState<ActivityEntry[]>([]);
  const [tab, setTab] = useState<Tab>("members");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [who, setWho] = useState("");
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseReady) return;
    const stopMembers = memberService.watchMembers(setMembers);
    const stopLog = memberService.watchActivity(setLog);
    return () => { stopMembers(); stopLog(); };
  }, []);

  if (!firebaseReady) return <p>Firebase keys are missing. Add them to .env.local and restart the app.</p>;

  const roles = [...new Set(members.map((m) => m.role).filter(Boolean))].sort();
  const q = query.trim().toLowerCase();
  const shown = members.filter((m) => (!role || m.role === role) && `${m.name} ${m.email} ${m.phone}`.toLowerCase().includes(q));
  const people = [...new Map(log.map((e) => [e.userId, e.name])).entries()];
  const entries = log.filter((e) => !who || e.userId === who);

  const remove = async (m: Member) => {
    await memberService.remove(m.id);
    setRemoving(null);
    toast(`${m.name} removed. Their past activity is kept.`);
  };

  const resetMine = async () => {
    const email = auth.currentUser?.email;
    if (!email) return;
    await memberService.sendReset(email);
    toast(`Password reset link sent to ${email}`);
  };

  return (
    <>
      <PageHeading
        title="Members"
        description="Your employees, and when they sign in and out."
        action={(
          <>
            <Button variant="ghost" onClick={resetMine}><KeyRound size={16} /> Reset my password</Button>
            <Button onClick={() => setEditing("new")}><Plus size={16} /> Add member</Button>
          </>
        )}
      />

      <section className={styles.panel}>
        <div className={styles.bar}>
          <CardTabs
            label="Members view"
            value={tab}
            onChange={setTab}
            items={[{ id: "members", label: "All employees", count: members.length }, { id: "activity", label: "Activity log" }]}
          />
          <div className={styles.filters}>
            {tab === "members" ? (
              <>
                <label className={styles.search}>
                  <Search size={15} aria-hidden />
                  <input type="search" aria-label="Search members" placeholder="Search members" value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
                <Select className={styles.filter} label="Filter by role" value={role} onChange={setRole} options={[{ value: "", label: "All roles" }, ...toOptions(roles)]} />
              </>
            ) : (
              <Select className={styles.filter} label="Filter by person" value={who} onChange={setWho} options={[{ value: "", label: "Everyone" }, ...people.map(([id, name]) => ({ value: id, label: name }))]} />
            )}
          </div>
        </div>

        {tab === "members" && members.length === 0 ? (
          <div className={styles.blank}>
            <Users size={28} strokeWidth={1.6} aria-hidden />
            <h2>No members yet</h2>
            <p>Use Add member to create an account for each employee.</p>
          </div>
        ) : (
          <div className={styles.scroll}>
            {tab === "members" ? (
              <table className={styles.table}>
                <thead><tr><th>Employee</th><th>Role</th><th>Phone</th><th>Joining</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {shown.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className={styles.person}>
                          <span className={styles.avatar} aria-hidden>{initials(m.name)}</span>
                          <span><strong>{m.name}</strong><small>{m.email}</small></span>
                        </div>
                      </td>
                      <td>{m.role || "—"}</td>
                      <td>{m.phone || "—"}</td>
                      <td>{m.joining ? formatShort(m.joining) : "—"}</td>
                      <td><span className={`${styles.badge} ${m.active ? styles.on : ""}`}>{m.active ? "Active" : "Inactive"}</span></td>
                      <td>
                        <div className={styles.rowActions}>
                          {removing === m.id ? (
                            <>
                              <button type="button" className={styles.textButton} onClick={() => setRemoving(null)}>Keep</button>
                              <button type="button" className={`${styles.textButton} ${styles.destroy}`} onClick={() => remove(m)}>Remove {m.name}</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className={styles.icon} aria-label={`Edit ${m.name}`} onClick={() => setEditing(m)}><Pencil size={16} /></button>
                              <button type="button" className={styles.icon} aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m.id)}><Trash2 size={16} /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {shown.length === 0 && <tr><td colSpan={6} className={styles.empty}>No member matches. Try another name or role.</td></tr>}
                </tbody>
              </table>
            ) : (
              <table className={styles.table}>
                <thead><tr><th>Person</th><th>Date</th><th>Signed in</th><th>Signed out</th><th>Time in app</th></tr></thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id}>
                      <td><strong>{e.name}</strong></td>
                      <td>{day(e.signedIn)}</td>
                      <td>{time(e.signedIn)}</td>
                      <td>
                        {!e.signedOut && Date.now() - new Date(e.lastSeen).getTime() < IDLE_MS ? <span className={`${styles.badge} ${styles.on}`}>Signed in now</span> : !e.signedOut ? (
                          <>{time(e.lastSeen)}<small className={styles.note}>App closed without signing out</small></>
                        ) : (
                          <>
                            {day(e.signedOut) !== day(e.signedIn) && `${day(e.signedOut)}, `}{time(e.signedOut)}
                            {e.endedBy === "closed" && <small className={styles.note}>App closed without signing out</small>}
                          </>
                        )}
                      </td>
                      <td>{duration(e.signedIn, e.signedOut ?? e.lastSeen)}</td>
                    </tr>
                  ))}
                  {entries.length === 0 && <tr><td colSpan={5} className={styles.empty}>No sign-ins recorded yet.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {editing && <MemberDialog member={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
