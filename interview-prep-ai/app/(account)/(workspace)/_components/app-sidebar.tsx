"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigation } from "./navigation";
import { cn } from "@/src/lib/utils";

export default function AppSidebar({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace navigation" className="space-y-6 px-3 py-5">
      {navigation.map(group => (
        <div key={group.label}>
          <h2 className={cn("mb-2 px-3 font-mono text-mono-sm uppercase text-on-sidebar", collapsed && "sr-only")}>{group.label}</h2>
          <ul className="space-y-1">
            {group.items.map(({ title, href, icon: Icon, available }) => {
              const active = pathname === href;
              return (
                <li key={href}>
                  <Link href={href} prefetch={false} onClick={onNavigate} aria-current={active ? "page" : undefined}
                    aria-label={available ? title : `${title}, coming soon`} title={collapsed ? title : undefined}
                    className={cn("flex min-h-11 items-center gap-3 rounded px-3 text-sm transition-colors duration-150", collapsed && "justify-center px-2", active ? "bg-primary font-medium text-on-primary" : "text-on-sidebar hover:bg-surface-hover hover:text-on-surface")}>
                    <Icon size={18} aria-hidden="true" className="shrink-0" />
                    {!collapsed && <span className="flex-1">{title}</span>}
                    {!collapsed && !available && <span className="text-[10px] opacity-80">Soon</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
