"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db, firebaseReady } from "@/lib/firebase";
import { memberService, type CurrentUser } from "@/services/member.service";

export interface Auth {
  ready: boolean;
  enabled: boolean;
  user: CurrentUser | null;
}

export function useAuth(): Auth {
  const [state, setState] = useState<Auth>({ ready: false, enabled: false, user: null });

  useEffect(() => {
    if (!firebaseReady) {
      setState({ ready: true, enabled: false, user: null });
      return;
    }
    const show = (user: CurrentUser | null) => setState({ ready: true, enabled: true, user });
    let user: CurrentUser | null = null;
    let stopProfile = () => {};

    const check = async () => {
      if (!user) return;
      try {
        if (!(await memberService.keepSession(user))) await signOut(auth);
        else show(user);
      } catch (e) {
        console.error(e);
        show(user);
      }
    };

    const stopAuth = onAuthStateChanged(auth, (account) => {
      stopProfile();
      user = null;
      if (!account) return show(null);
      // Watching the profile signs a member out as soon as they are deactivated or removed.
      stopProfile = onSnapshot(doc(db, "users", account.uid), (snap) => {
        const p = snap.data();
        if (!p?.active) {
          user = null;
          show(null);
          void memberService.signOut();
          return;
        }
        user = { id: account.uid, name: p.name, role: p.isAdmin ? "Super admin" : p.role || "Employee", isAdmin: !!p.isAdmin };
        void check();
      }, () => show(null));
    });

    const beat = window.setInterval(check, 60_000);
    window.addEventListener("focus", check);
    return () => {
      stopAuth();
      stopProfile();
      window.clearInterval(beat);
      window.removeEventListener("focus", check);
    };
  }, []);

  return state;
}
