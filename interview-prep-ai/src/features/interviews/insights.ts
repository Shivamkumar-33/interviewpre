import "server-only";
import { db } from "@/src/lib/db";

export const pageSize = 10;
export async function historyFor(userId: string, requested: number) {
  return db.$transaction(async tx => {
    const count = await tx.interview.count({ where: { userId } });
    const pages = Math.max(1, Math.ceil(count / pageSize));
    const page = Math.min(pages, Number.isSafeInteger(requested) && requested > 0 ? requested : 1);
    const rows = await tx.interview.findMany({
      where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, title: true, status: true, topic: true, mode: true, sessionMode: true,
        difficulty: true, finalScore: true, createdAt: true },
    });
    return { rows, page, pages };
  }, { isolationLevel: "RepeatableRead" });
}

type Performance = { dimension: string; name: string; score: number; samples: number; interviews: number };
export async function analyticsFor(userId: string) {
  const where = { userId, status: "COMPLETED" as const };
  const [summary, trend, groups, topics] = await db.$transaction([
    db.interview.aggregate({ where, _count: true, _avg: { finalScore: true } }),
    db.interview.findMany({ where: { ...where, finalScore: { not: null } },
      orderBy: [{ completedAt: "desc" }, { id: "desc" }], take: 20,
      select: { completedAt: true, finalScore: true } }),
    db.$queryRaw<Performance[]>`
      SELECT CASE WHEN grouping(q.topic)=0 THEN 'topic' ELSE 'format' END AS dimension,
        coalesce(q.topic,q.format::text,'Unspecified') AS name, round(avg(e.overall_score))::int AS score,
        count(*)::int AS samples, count(DISTINCT i.id)::int AS interviews
      FROM app_private.interviews i JOIN app_private.questions q ON q.interview_id=i.id
      JOIN app_private.answers a ON a.question_id=q.id AND a.status='SUBMITTED'
      JOIN app_private.evaluations e ON e.answer_id=a.id
      WHERE i.user_id=${userId}::uuid AND i.status='COMPLETED'
      GROUP BY GROUPING SETS ((q.topic),(q.format)) ORDER BY score, name`,
    db.$queryRaw<{ name: string }[]>`
      SELECT topic.name FROM app_private.interviews i JOIN app_private.questions q ON q.interview_id=i.id
      JOIN app_private.answers a ON a.question_id=q.id AND a.status='SUBMITTED'
      JOIN app_private.evaluations e ON e.answer_id=a.id
      CROSS JOIN LATERAL unnest(e.practice_topics) AS topic(name)
      WHERE i.user_id=${userId}::uuid AND i.status='COMPLETED'
      GROUP BY topic.name ORDER BY count(DISTINCT e.id) DESC,topic.name LIMIT 5`,
  ], { isolationLevel: "RepeatableRead" });
  const byTopic = groups.filter(g => g.dimension === "topic");
  return { completed: summary._count, average: summary._avg.finalScore, byTopic,
    attempted: byTopic.reduce((n, g) => n + g.samples, 0), byFormat: groups.filter(g => g.dimension === "format"),
    trend: trend.reverse().map(row => ({ name: row.completedAt?.toISOString().slice(0, 10) ?? "Unknown date", score: row.finalScore! })),
    recommendations: topics.map(t => t.name) };
}

export function topicLevel(g: Performance) {
  if (g.samples < 5 || g.interviews < 2) return "Limited sample";
  return g.score < 60 ? "Weak" : g.score >= 80 ? "Strong" : "Developing";
}
