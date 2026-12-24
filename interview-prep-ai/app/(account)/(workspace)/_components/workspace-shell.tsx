"use client";

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import Brand from "@/app/_components/brand";
import AppHeader from "./app-header";
import AppSidebar from "./app-sidebar";

export default function WorkspaceShell({ name, children }: { name: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const reducedMotion = useReducedMotion();
  return (
    <div className="flex min-h-dvh bg-app-background text-on-app-background">
      <a className="skip-link" href="#workspace-content">Skip to content</a>
      <motion.aside initial={false} animate={{ width: collapsed ? 72 : 240 }} transition={{ duration: reducedMotion ? 0 : 0.22 }} className="sticky top-0 hidden h-dvh shrink-0 overflow-y-auto overflow-x-hidden border-r border-border bg-sidebar lg:block">
        <div className="flex h-16 items-center border-b border-border px-4">
          {collapsed ? <a href="/dashboard" aria-label="Kinetix Prep dashboard" className="grid size-9 shrink-0 place-items-center rounded bg-primary font-display font-bold text-on-primary">K</a> : <Brand href="/dashboard" />}
        </div>
        <AppSidebar collapsed={collapsed} />
      </motion.aside>
      <div className="min-w-0 flex-1">
        <AppHeader name={name} collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} />
        <main id="workspace-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 xl:p-page-margin">{children}</main>
      </div>
    </div>
  );
}
