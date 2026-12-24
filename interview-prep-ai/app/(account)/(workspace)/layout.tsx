import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";
import WorkspaceShell from "./_components/workspace-shell";
import AccessUnavailable from "./_components/access-unavailable";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status === 403) return <AccessUnavailable />;
  return <WorkspaceShell name={account.user.name ?? "Member"}>{children}</WorkspaceShell>;
}
