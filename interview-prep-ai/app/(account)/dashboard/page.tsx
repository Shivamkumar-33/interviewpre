import { UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";

export default async function Dashboard() {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  return (
    <section className="w-full rounded-md border border-border bg-surface p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-headline-lg">Your workspace</h1>
        <UserButton />
      </div>
      <p className="mt-4 text-on-surface-secondary">
        {account.status === 403
          ? "Workspace access is unavailable. Check your verified primary email or contact support."
          : `Welcome, ${account.user.name}. You can manage your profile and sign out from the account menu.`}
      </p>
    </section>
  );
}
