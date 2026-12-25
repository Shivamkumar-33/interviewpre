import { bankAccess, bankFormats } from "@/src/features/interviews/question-bank";
import { difficulties, modes, topics } from "@/src/features/interviews/config";

export default async function QuestionBank({ searchParams }: { searchParams: Promise<{ result?: string; page?: string }> }) {
  const access = await bankAccess();
  if (access.status !== 200) return <p>Question management is available to authorized administrators.</p>;
  const { result, page: requested } = await searchParams;
  const parsed = Number(requested);
  const page = Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 10000 ? parsed : 1;
  const items = await access.bank.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 21,
    select: { id: true, content: true, published: true },
  });
  const message = result === "saved" ? "Question saved." : result === "invalid" ? "Check the question details and try again." : result === "missing" ? "Question unavailable." : null;
  return <section className="space-y-6">
    <h1 className="text-title-md">Question bank</h1>
    {message && <p role="status">{message}</p>}
    <form action="/api/question-bank" method="post" className="grid max-w-xl gap-3">
      <input type="hidden" name="task" value="create" />
      {Object.entries({ mode: modes, topic: topics, format: bankFormats, difficulty: difficulties }).map(([name, values]) =>
        <label key={name} className="grid capitalize">{name}<select name={name} className="rounded border p-2">
          {values.map(value => <option key={value}>{value}</option>)}
        </select></label>)}
      {Object.entries({ content: "Question", referenceAnswer: "Reference answer", options: "MCQ options, one per line", correctAnswer: "Correct option or exact output", code: "Debugging starter code", explanation: "Debugging explanation" }).map(([name, label]) =>
        <label key={name} className="grid">{label}<textarea name={name} className="rounded border p-2" required={name === "content" || name === "referenceAnswer"} /></label>)}
      <label className="grid">Debugging language<input name="language" className="rounded border p-2" /></label>
      <button className="rounded border p-2">Create draft</button>
    </form>
    <ul className="space-y-3">
      {items.slice(0, 20).map(item => <li key={item.id} className="rounded border p-3">
        <p>{item.content}</p>
        <form action="/api/question-bank" method="post">
          <input type="hidden" name="id" value={item.id} />
          <button name="task" value={item.published ? "unpublish" : "publish"} className="underline">{item.published ? "Unpublish" : "Publish"}</button>
        </form>
      </li>)}
    </ul>
    <nav aria-label="Question bank pages" className="flex gap-4">
      {page > 1 && <a href={`?page=${page - 1}`}>Previous</a>}
      {items.length > 20 && <a href={`?page=${page + 1}`}>Next</a>}
    </nav>
  </section>;
}
