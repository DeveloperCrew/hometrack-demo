"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { NAV_ITEMS } from "@/config/navigation";
import { SignIn } from "@/features/members";
import { useAuth } from "@/hooks/useAuth";
import { ToastProvider } from "@/components/ui/Toast";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import styles from "./AppShell.module.css";

export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const pathname = usePathname();
  // Render nothing until storage is read, so data never flashes before the sign-in screen.
  if (!auth.ready) return null;
  if (auth.enabled && !auth.user) return <SignIn />;
  const employee = auth.user && !auth.user.isAdmin ? auth.user : null;
  const blocked = !!employee && NAV_ITEMS.some((i) => i.adminOnly && pathname.startsWith(i.href));
  return (
    <ToastProvider>
    <div className={styles.shell} data-app-shell>
      <Sidebar employee={!!employee} />
      <main className={styles.main} data-app-main>
        <Topbar signedIn={auth.user} />
        <div className={styles.content} data-app-content>{blocked ? <p>Only the super admin can open this page.</p> : children}</div>
      </main>
    </div>
    </ToastProvider>
  );
}
