import { isSameOrigin } from "@/src/lib/request-origin";
import { bankAccess, bankId, bankQuestion } from "@/src/features/interviews/question-bank";
import { readBody, RequestBodyError } from "@/src/lib/request-body";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded")
    return new Response(null, { status: 415 });
  try {
    const access = await bankAccess();
    if (access.status !== 200) return new Response(null, { status: access.status });
    const form = new URLSearchParams(await readBody(request, 32 * 1024));
    const redirect = (result: string) => Response.redirect(new URL("/question-bank?result=" + result, process.env.APP_ORIGIN), 303);
    const task = form.get("task");
    if (task === "create") {
      const data = bankQuestion(form);
      if (!data) return redirect("invalid");
      await access.bank.create({ data: { ...data, authorId: access.authorId } });
    } else if (task === "publish" || task === "unpublish") {
      const id = bankId.safeParse(form.get("id"));
      if (!id.success) return redirect("invalid");
      const { count } = await access.bank.updateMany({ where: { id: id.data }, data: { published: task === "publish" } });
      if (!count) return redirect("missing");
    } else {
      return redirect("invalid");
    }
    return redirect("saved");
  } catch (error) {
    if (error instanceof RequestBodyError) return new Response(null, { status: error.status });
    console.error("Question bank write failed");
    return new Response(null, { status: 503 });
  }
}
