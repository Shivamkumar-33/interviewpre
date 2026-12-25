import { interviewRequest } from "@/src/features/interviews/service";
async function owned(request: Request, context: RouteContext<"/api/interviews/[id]">) {
  return interviewRequest(request, (await context.params).id);
}
export { owned as GET, owned as PATCH };
