import Link from "next/link";
import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";
import { historyFor } from "@/src/features/interviews/insights";
import AccessUnavailable from "../_components/access-unavailable";

export default async function Page({ searchParams }: PageProps<"/history">) {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status !== 200) return <AccessUnavailable />;
  const { rows, page, pages } = await historyFor(account.user.id, Number((await searchParams).page));
  return <section className="space-y-4"><h1 className="text-headline-lg">Interview history</h1>
    {!rows.length && <p>Your interviews will appear here once you create one.</p>}
    {rows.map(row => <article key={row.id} className="space-y-2 rounded border border-border p-4">
      <h2 className="text-title-md">{row.title ?? "Interview"}</h2>
      <p>{[row.topic, row.mode, row.sessionMode, row.difficulty, row.status].filter(Boolean).join(" · ").replaceAll("_", " ")}</p>
      <p>{row.createdAt.toISOString().slice(0, 10)} · Score {row.finalScore === null ? "unavailable" : row.finalScore + "%"}</p>
      <Link className="underline" href={row.status === "DRAFT" ? "/interviews/new?draft=" + row.id : "/interviews/" + row.id}>
        {row.status === "COMPLETED" ? "Open results" : ["DRAFT","CREATED","IN_PROGRESS"].includes(row.status) ? "Resume interview" : "View session"}
      </Link>
    </article>)}
    {pages > 1 && <nav aria-label="History pages" className="flex gap-4">
      {page > 1 && <Link href={"?page=" + (page - 1)}>Previous</Link>} Page {page} of {pages}
      {page < pages && <Link href={"?page=" + (page + 1)}>Next</Link>}
    </nav>}
  </section>;
}
