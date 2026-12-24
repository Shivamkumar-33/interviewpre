"use client";

import { UserButton } from "@clerk/nextjs";
import { PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/app/_components/theme-toggle";
import MobileNavigation from "./mobile-navigation";
import { navigationItems } from "./navigation";

export default function AppHeader({ name, collapsed, onToggle }: { name: string; collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();
  const title = navigationItems.find(item => item.href === pathname)?.title ?? "Workspace";
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-app-background px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <MobileNavigation />
        <Button variant="ghost" className="hidden size-10 px-0 lg:inline-flex" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}><ToggleIcon size={20} /></Button>
        <span className="truncate text-label-lg">{title}</span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <ThemeToggle />
        <span className="hidden max-w-40 truncate text-body-md text-on-surface-secondary sm:block">{name}</span>
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="Settings" labelIcon={<Settings size={16} />} href="/settings" />
          </UserButton.MenuItems>
        </UserButton>
      </div>
    </header>
  );
}
