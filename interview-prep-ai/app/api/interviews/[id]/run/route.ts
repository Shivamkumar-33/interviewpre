import {runInterview} from "@/src/features/interviews/ai";
export const maxDuration=180;
async function handle(req:Request, context:RouteContext<"/api/interviews/[id]/run">) {
  return runInterview(req,(await context.params).id);
}
export {handle as GET,handle as POST};
