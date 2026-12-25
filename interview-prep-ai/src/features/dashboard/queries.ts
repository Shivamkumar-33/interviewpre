import "server-only";
import { db } from "@/src/lib/db";

export async function dashboardOverview(userId: string) {
  const owner = { userId };
  const topicQuery = db.question.groupBy({
    by: ["topic"],
    where: { interview: owner, answers: { some: { status: "SUBMITTED" } } },
    _count: { _all: true },
    orderBy: { _count: { topic: "desc" } },
    take: 6,
  });
  const [total, completed, answered, recent, topics] = await db.$transaction([
    db.interview.count({ where: owner }),
    db.interview.aggregate({
      where: { ...owner, status: "COMPLETED" },
      _count: { _all: true },
      _avg: { finalScore: true },
    }),
    db.question.count({ where: { interview: owner, answers: { some: { status: "SUBMITTED" } } } }),
    db.interview.findMany({
      where: owner,
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, jobRole: true, status: true, createdAt: true, finalScore: true },
    }),
    topicQuery,
  ]);
  return { total, completed: completed._count._all, averageScore: completed._avg.finalScore, answered, recent, topics };
}
