import Link from "next/link";
import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import AccessUnavailable from "./access-unavailable";
import { navigationItems } from "./navigation";
import { PageHeader } from "./dashboard-cards";

export default async function UpcomingFeature({ href }: { href: string }) {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status === 403) return <AccessUnavailable />;
  const feature = navigationItems.find(item => item.href === href)!;
  const Icon = feature.icon;
  return (
    <div className="space-y-6">
      <PageHeader title={feature.title} description={feature.description} />
      <Card className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
        <Icon size={28} className="text-accent-ink" aria-hidden="true" />
        <h2 className="text-headline-md">Coming soon</h2>
        <p className="max-w-md text-body-md text-on-surface-secondary">This feature is planned for a future phase. You can explore your dashboard and manage your account today.</p>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>Back to dashboard</Link>
      </Card>
    </div>
  );
}
