import { deleteApp, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, inMemoryPersistence, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { auth, db, firebaseConfig } from "@/lib/firebase";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";
import type { ActivityEntry, Member, MemberDetails } from "@/types/member";

/** With no sign of the app for this long, a session counts as closed. */
export const IDLE_MS = 15 * 60 * 1000;

export interface CurrentUser { id: string; name: string; role: string; isAdmin: boolean }
interface Session { uid: string; logId: string; beat: number }

const iso = (t?: Timestamp) => t?.toDate().toISOString();
const failed = (e: unknown) => console.error(e);

/** Creates the sign-in account on a second connection, so the super admin stays signed in. */
async function createAccount(email: string, password: string): Promise<string> {
  const app = initializeApp(firebaseConfig, `new-member-${Date.now()}`);
  try {
    const second = getAuth(app);
    await setPersistence(second, inMemoryPersistence);
    const { user } = await createUserWithEmailAndPassword(second, email, password);
    return user.uid;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/email-already-in-use") throw new Error("That email already has an account. Delete it in Firebase Authentication first.");
    if (code === "auth/weak-password") throw new Error("Use a password of at least 6 characters.");
    if (code === "auth/invalid-email") throw new Error("Enter a valid email address.");
    throw e;
  } finally {
    await deleteApp(app);
  }
}

/** Starts, continues or ends this device's session. Returns false when it has expired. */
async function keepSession(user: CurrentUser): Promise<boolean> {
  const session = readStorage<Session>("session");
  const now = Date.now();

  if (session?.uid === user.id) {
    const ref = doc(db, "activity", session.logId);
    if (now - session.beat > IDLE_MS) {
      const entry = (await getDoc(ref)).data();
      if (entry && !entry.signedOut) await updateDoc(ref, { signedOut: entry.lastSeen, endedBy: "closed" });
      removeStorage("session");
      return false;
    }
    if (now - session.beat > 50_000) {
      writeStorage<Session>("session", { ...session, beat: now });
      await updateDoc(ref, { lastSeen: serverTimestamp() });
    }
    return true;
  }

  const ref = doc(collection(db, "activity"));
  await setDoc(ref, { userId: user.id, name: user.name, signedIn: serverTimestamp(), lastSeen: serverTimestamp() });
  writeStorage<Session>("session", { uid: user.id, logId: ref.id, beat: now });
  return true;
}

export const memberService = {
  /** One tab at a time, so two open tabs do not record two sign-ins. */
  async keepSession(user: CurrentUser): Promise<boolean> {
    return await navigator.locks.request("hometrack-session", () => keepSession(user));
  },

  async signIn(email: string, password: string): Promise<void> {
    try {
      removeStorage("session");
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = (await getDoc(doc(db, "users", user.uid))).data();
      if (!profile?.active) throw new Error("inactive");
    } catch (e) {
      await signOut(auth);
      console.error(e);
      throw new Error("Could not sign in. Check your email, password and internet, or ask your admin.");
    }
  },

  async signOut(): Promise<void> {
    const session = readStorage<Session>("session");
    removeStorage("session");
    try {
      if (session) await updateDoc(doc(db, "activity", session.logId), { lastSeen: serverTimestamp(), signedOut: serverTimestamp(), endedBy: "signout" });
    } catch (e) {
      failed(e);
    } finally {
      await signOut(auth);
    }
  },

  watchMembers(next: (list: Member[]) => void) {
    return onSnapshot(collection(db, "users"), (snap) => next(
      snap.docs
        .filter((d) => !d.data().isAdmin)
        .map((d) => ({ ...(d.data() as MemberDetails), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ), failed);
  },

  watchActivity(next: (list: ActivityEntry[]) => void) {
    return onSnapshot(query(collection(db, "activity"), orderBy("signedIn", "desc"), limit(500)), (snap) => next(
      snap.docs.map((d) => {
        const e = d.data({ serverTimestamps: "estimate" });
        return { id: d.id, userId: e.userId, name: e.name, endedBy: e.endedBy, signedIn: iso(e.signedIn)!, lastSeen: iso(e.lastSeen)!, signedOut: iso(e.signedOut) };
      }),
    ), failed);
  },

  /** Adds a member, or updates one when an id is given. */
  async save(details: MemberDetails, password: string, id?: string): Promise<void> {
    const next = { ...details, name: details.name.trim(), email: details.email.trim().toLowerCase(), role: details.role.trim(), phone: details.phone.trim() };
    if (!next.name) throw new Error("Enter the member's name.");
    const uid = id ?? (await createAccount(next.email, password));
    await setDoc(doc(db, "users", uid), next, { merge: true });
  },

  remove: (id: string) => deleteDoc(doc(db, "users", id)),

  sendReset: (email: string) => sendPasswordResetEmail(auth, email),
};
