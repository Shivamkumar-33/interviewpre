import { UserProfile } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";
import ThemeToggle from "@/app/_components/theme-toggle";
import { Card } from "@/components/ui/card";
import AccessUnavailable from "../_components/access-unavailable";
import { PageHeader } from "../_components/dashboard-cards";

export default async function SettingsPage() {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status === 403) return <AccessUnavailable />;
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Settings" description="Manage your account and workspace preferences." />
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5" id="preferences">
        <div><h2 className="text-title-md">Appearance</h2><p className="text-body-md text-on-surface-secondary">Switch between Carbon and Chalk themes.</p></div>
        <ThemeToggle />
      </Card>
      <div className="min-w-0"><UserProfile routing="hash" appearance={{ elements: { rootBox: "w-full max-w-full", cardBox: "w-full max-w-full" } }} /></div>
    </div>
  );
}
