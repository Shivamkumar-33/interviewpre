import { interviewRequest } from "@/src/features/interviews/service";
export function POST(request: Request) { return interviewRequest(request); }
export { POST as GET };
