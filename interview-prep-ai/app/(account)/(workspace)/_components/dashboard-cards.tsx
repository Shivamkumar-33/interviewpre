import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, CircleDashed } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";

export function PageHeader({ title, description }: { title: string; description: string }) {
  return <div><h1 className="break-words font-display text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-2 text-body-md text-on-surface-secondary">{description}</p></div>;
}

export function StatCard({ title, value, icon: Icon }: { title: string; value: string | number; icon: LucideIcon }) {
  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 text-body-md text-on-surface-secondary"><span>{title}</span><Icon size={18} aria-hidden="true" className="shrink-0" /></div>
      <p className="mt-4 break-words font-display text-3xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}

export function FeatureCard({ available, title, description, href, icon: Icon }: { available: boolean; title: string; description: string; href: string; icon: LucideIcon }) {
  return (
    <Link href={href} prefetch={false} className="group flex min-w-0 flex-col rounded-md border border-border bg-surface p-5 transition-colors duration-150 hover:bg-surface-hover">
      <div className="flex items-center justify-between gap-2">
        <span className="grid size-10 place-items-center rounded border border-border bg-surface-elevated text-accent-ink"><Icon size={20} aria-hidden="true" /></span>
        <span className="rounded-sm border border-border px-2 py-1 text-xs text-on-surface-secondary">{available ? "Draft setup" : "Coming soon"}</span>
      </div>
      <h3 className="mt-4 text-title-md">{title}</h3>
      <p className="mt-1 flex-1 text-body-md text-on-surface-secondary">{description}</p>
      <span className="mt-4 flex items-center gap-1 text-label-lg">View feature <ArrowUpRight size={15} aria-hidden="true" /></span>
    </Link>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center gap-2 rounded border border-dashed border-border p-5 text-center">
      <CircleDashed size={22} className="text-on-surface-muted" aria-hidden="true" />
      <p className="text-label-lg">{title}</p>
      <p className="max-w-sm text-body-md text-on-surface-secondary">{description}</p>
    </div>
  );
}
