import InterviewForm from "@/src/features/interviews/interview-form";
import { applicationUser } from "@/src/lib/auth";
import { ownedDraft } from "@/src/features/interviews/service";
import { notFound, redirect } from "next/navigation";
import AccessUnavailable from "../../_components/access-unavailable";

export default async function Page({searchParams}: PageProps<"/interviews/new">) {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status === 403) return <AccessUnavailable />;
  const {draft: id} = await searchParams;
  if (id === undefined) return <InterviewForm />;
  if (typeof id !== "string") notFound();
  const draft = await ownedDraft(id, account.user.id);
  if (!draft) notFound();
  return <InterviewForm key={id} draft={draft} draftId={id} />;
}
