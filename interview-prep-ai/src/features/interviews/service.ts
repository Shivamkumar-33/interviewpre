import "server-only";
import { isSameOrigin } from "@/src/lib/request-origin";
import { readBody, RequestBodyError } from "@/src/lib/request-body";
import { BudgetLimit, prepare, view } from "./ai";
import { z } from "zod";
import { createHash } from "node:crypto";
import { applicationUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { choices, configuration, sessionFields } from "./config";

const select = { id:true, title:true, source:true, mode:true, sessionMode:true, topic:true, difficulty:true,
  formats:true, answerModes:true, questionCount:true, duration:true, status:true, startedAt:true, deadline:true, completedAt:true } as const;
const error = (status:number, message:string) => Response.json({error:message},{status});
export async function ownedDraft(id: string, userId: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const draft = await db.interview.findFirst({where:{id,userId,status:"DRAFT"},select});
  if (!draft?.mode) return null;
  for (const format of choices[draft.mode]) {
    const parsed = configuration.safeParse({
      source: draft.source, mode: draft.mode, sessionMode: draft.sessionMode,
      topic: draft.topic, format, difficulty: draft.difficulty,
      questionCount: draft.questionCount, duration: draft.duration,
    });
    if (parsed.success) {
      const fields = sessionFields(parsed.data);
      if (JSON.stringify(fields.formats) === JSON.stringify(draft.formats) &&
          JSON.stringify(fields.answerModes) === JSON.stringify(draft.answerModes)) return parsed.data;
    }
  }
  return null;
}
export async function interviewRequest(req: Request, id?: string) {
  try {
    if (req.method !== "GET" && !isSameOrigin(req)) return error(403,"Invalid request origin.");
    const account = await applicationUser();
    if (account.status !== 200) return error(account.status,"Account access required.");
    const userId = account.user.id;
    if (id !== undefined && !z.uuid().safeParse(id).success) return error(400,"Invalid session ID.");
    const where = {id,userId};
    const missing = () => error(404,"Session unavailable.");
    if (req.method === "GET") {
      if (!id) return Response.json(await db.interview.findMany({where,select,orderBy:{createdAt:"desc"},take:50}),
        { headers: { "Cache-Control": "private, no-store" } });
      const session = await db.interview.findFirst({where});
      return session ? view(session) : missing();
    }
    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (cause) {
      if (cause instanceof RequestBodyError && cause.status === 413) return error(413,cause.message);
      return error(400,"Expected a JSON configuration.");
    }
    const parsed = configuration.safeParse(body);
    if (!parsed.success) return error(422,parsed.error.issues.map(issue => issue.path.join(".") + ": " + issue.message).join(" "));
    const data = sessionFields(parsed.data);
    if (req.method === "PATCH") {
      const rows = await db.interview.updateManyAndReturn({where:{...where,status:"DRAFT"},data,select});
      if (rows.length) return Response.json(rows[0]);
      return await db.interview.findFirst({where,select:{id:true}}) ? error(409,"Only drafts can be edited.") : missing();
    }
    const requestKey = req.headers.get("Idempotency-Key");
    if (!requestKey || !z.uuid().safeParse(requestKey).success) return error(400,"A UUID Idempotency-Key is required.");
    const fingerprint = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    const result = await db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"create:" + userId},0))`;
      const existing = await tx.interview.findUnique({where:{userId_requestKey:{userId,requestKey}}});
      if (existing) return {session:existing, created:false};
      const since = new Date(Date.now() - 3600000);
      if (await tx.interview.count({where:{userId,createdAt:{gt:since}}}) >= 30) return null;
      const session = await tx.interview.create({data:{...data,userId,requestKey,fingerprint,status:"DRAFT",technicalSkills:[]}});
      return {session, created:true};
    });
    if (!result) return Response.json({error:"Hourly interview creation limit reached."},
      {status:429,headers:{"Retry-After":"3600"}});
    const {session, created} = result;
    if (session.fingerprint !== fingerprint) return error(409,"This submission key was used with another configuration.");
    if (session.status==="DRAFT" && req.headers.get("X-Interview-Draft")!=="true") {
      try { await prepare(session); }
      catch (cause) {
        if (cause instanceof BudgetLimit) return cause.response();
        if (cause instanceof Error && cause.message==="Insufficient curated questions.") return error(422,cause.message);
        const current=await db.interview.findFirstOrThrow({where:{id:session.id,userId}});
        if (current.status==="DRAFT") return error(503,"Question generation unavailable. Retry with the same key.");
      }
    }
    return Response.json(await db.interview.findFirstOrThrow({where:{id:session.id,userId},select}),{status:created?201:200});
  } catch { return error(503,"Interview configuration is temporarily unavailable. Retry your request."); }
}
