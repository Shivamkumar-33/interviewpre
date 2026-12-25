import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Target, UserRound } from "lucide-react";
import { applicationUser } from "@/src/lib/auth";
import { dashboardOverview } from "@/src/features/dashboard/queries";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, FeatureCard, PageHeader, StatCard } from "../_components/dashboard-cards";
import { practiceFeatures } from "../_components/navigation";
import AccessUnavailable from "../_components/access-unavailable";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function Dashboard() {
  const account = await applicationUser();
  if (account.status === 401) redirect("/login");
  if (account.status === 403) return <AccessUnavailable />;
  const overview = await dashboardOverview(account.user.id);
  const firstName = account.user.name?.trim().split(/\s+/)[0] || "Member";
  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={`Welcome back, ${firstName}`} description="Prepare for your next interview, build technical skills, and track your progress." />
        <Link href="/interviews/new" className={buttonVariants()}>Configure interview <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>
      <section aria-labelledby="overview-title">
        <h2 id="overview-title" className="mb-4 text-headline-md">Performance overview</h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 sm:gap-4">
          <StatCard title="Total interviews" value={overview.total} icon={ClipboardList} />
          <StatCard title="Completed interviews" value={overview.completed} icon={CheckCircle2} />
          <StatCard title="Questions answered" value={overview.answered} icon={BookOpen} />
          <StatCard title="Average score" value={overview.averageScore === null ? "—" : `${Math.round(overview.averageScore)}%`} icon={Target} />
        </div>
      </section>
      <section id="practice" aria-labelledby="practice-title">
        <h2 id="practice-title" className="mb-1 text-headline-md">Explore your workspace</h2>
        <p className="mb-4 text-body-md text-on-surface-secondary">Save a configuration now. Interview assessments are coming in future releases.</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {practiceFeatures.map(feature => <FeatureCard key={feature.href} {...feature} />)}
        </div>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0 p-5">
          <h2 className="mb-4 text-title-md">Recent interview sessions</h2>
          {overview.recent.length === 0 ? <EmptyState title="No interview sessions yet" description="Save an interview draft to see it here." /> : (
            <ul className="divide-y divide-border">
              {overview.recent.map(session => <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0"><p className="break-words text-label-lg">{session.title ?? session.jobRole}</p><p className="text-xs text-on-surface-secondary">{dateFormat.format(session.createdAt)}</p>
                  {["CREATED","IN_PROGRESS","SUBMITTED","EVALUATING","FAILED","COMPLETED"].includes(session.status) && <Link className="underline" href={"/interviews/"+session.id}>Open interview</Link>}
                  {session.status === "DRAFT" && <Link className="mt-1 inline-block text-sm underline" href={`/interviews/new?draft=${session.id}`}>Edit draft</Link>}
                </div>
                <div className="text-right text-body-md"><p className="capitalize">{session.status.toLowerCase().replaceAll("_", " ")}</p><p className="font-mono text-xs text-on-surface-secondary">{session.finalScore === null ? "—" : `${session.finalScore}%`}</p></div>
              </li>)}
            </ul>
          )}
        </Card>
        <Card className="min-w-0 p-5">
          <h2 className="mb-4 text-title-md">Topic-wise progress</h2>
          {overview.topics.length === 0 ? <EmptyState title="No topic activity yet" description="Submitted answers will help you see which topics you have practiced." /> : (
            <ul className="divide-y divide-border">
              {overview.topics.map(topic => <li key={topic.topic} className="flex items-center justify-between gap-3 py-3 text-body-md"><span className="min-w-0 break-words">{topic.topic}</span><span className="shrink-0 font-mono text-xs text-on-surface-secondary">{topic._count._all} answered</span></li>)}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 text-title-md">Recommended practice</h2>
          <EmptyState title="Personalized recommendations coming soon" description="Future practice recommendations will use your interview activity." />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 text-title-md">Quick actions</h2>
          <div className="flex flex-col gap-3">
            <Link href="/settings" prefetch={false} className={buttonVariants({ variant: "outline", className: "justify-between" })}><span className="flex items-center gap-2"><UserRound size={17} /> Manage profile</span><ArrowRight size={16} /></Link>
            <Link href="#practice" className={buttonVariants({ variant: "outline", className: "justify-between" })}><span className="flex items-center gap-2"><BookOpen size={17} /> Explore practice modules</span><ArrowRight size={16} /></Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
