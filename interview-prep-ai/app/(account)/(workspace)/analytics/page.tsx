import { redirect } from "next/navigation";
import { applicationUser } from "@/src/lib/auth";
import { analyticsFor, topicLevel } from "@/src/features/interviews/insights";
import AccessUnavailable from "../_components/access-unavailable";
import ScoreChart from "./lazy-score-chart";

export default async function Page() {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status !== 200) return <AccessUnavailable />;
  const data = await analyticsFor(account.user.id);
  const practice = [...new Set([...data.byTopic.filter(g => topicLevel(g) === "Weak").map(g => g.name), ...data.recommendations])];
  return <section className="space-y-6"><h1 className="text-headline-lg">Skill-gap analytics</h1>
    <p>{data.completed} completed interviews · {data.attempted} questions attempted · Average interview score {data.average === null ? "unavailable" : Math.round(data.average) + "%"}</p>
    {!data.attempted ? <p>Complete an interview with a scored answer to see performance and practice recommendations.</p> : <>
      <section><h2 className="text-title-md">Recent interview scores</h2><ScoreChart trend data={data.trend}/></section>
      {([["Topic performance", data.byTopic], ["Question-type performance", data.byFormat]] as const).map(([title, rows]) =>
        <section key={title}><h2 className="text-title-md">{title}</h2><ScoreChart data={rows}/>
          <ul>{rows.map(g => <li key={g.name}>{g.name.replaceAll("_"," ")} · {g.score}% across {g.samples} answers in {g.interviews} interviews
            {g.dimension === "topic" && " · " + topicLevel(g)}</li>)}</ul></section>)}
      <section><h2 className="text-title-md">Recommended practice</h2>
        {practice.length ? <ul>{practice.map(name => <li key={name}>{name}</li>)}</ul> : <p>No specific practice topics identified yet.</p>}</section>
    </>}
  </section>;
}
