import "server-only";
import { isSameOrigin } from "@/src/lib/request-origin";
import { readBody, RequestBodyError } from "@/src/lib/request-body";
import {createHash} from "node:crypto";
import {db} from "@/src/lib/db";
import {applicationUser} from "@/src/lib/auth";
import type {Prisma, Interview, QuestionFormat} from "@/src/generated/prisma/client";
import {debuggingInstructions, outputMatches, limit, parseItems, provider, retryDelay, validQuestion, version} from "./provider";
import { assess, assessmentInstructions, evaluatorVersion, weightsFor } from "./evaluation";
import {z} from "zod";

const hash = (value:unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const later = (ms:number) => new Date(Date.now()+ms);
const unavailable = "AI unavailable. Retry later or choose a curated interview.";
class Unavailable extends Error {}
class StopRetry extends Unavailable {}
export class BudgetLimit extends StopRetry {
  readonly retryAfter: number;
  constructor(retryAfter: number) { super(); this.retryAfter = retryAfter; }
  response() {
    return Response.json({error:"AI usage limit reached. Retry later."}, {
      status:429, headers:{"Retry-After":String(this.retryAfter)},
    });
  }
}
function dailyInterviewLimit() {
  const now = Date.now();
  return new BudgetLimit(Math.ceil((86400000 - now % 86400000) / 1000));
}
const lock = (tx:Prisma.TransactionClient, key:string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;

async function reserve(userId:string, task:string, model:string, reserved:number) {
  return db.$transaction(async tx => {
    await lock(tx,"ai-budget");
    const now = Date.now();
    const rows = await tx.$queryRaw<{requests: number,tokens:number,rpm:number,tpm:number,active:number,personal:number}[]>`
      SELECT count(*)::int requests, coalesce(sum(reserved),0)::float8 tokens,
      count(*) FILTER (WHERE "createdAt" > ${new Date(now-60000)})::int rpm,
      coalesce(sum(reserved) FILTER (WHERE "createdAt" > ${new Date(now-60000)}),0)::float8 tpm,
      count(*) FILTER (WHERE status='reserved' AND "createdAt" > ${new Date(now-30000)})::int active,
      count(*) FILTER (WHERE status='reserved' AND "createdAt" > ${new Date(now-30000)} AND "userId"=${userId}::uuid)::int personal
      FROM app_private.ai_usage WHERE "createdAt" > ${new Date(now-86400000)}`;
    const r=rows[0];
    const share = 1-z.coerce.number().min(0).max(0.9).parse(process.env.AI_RESERVE ?? 0.1);
    if (r.personal>=limit("USER_CONCURRENCY",1) || r.active>=limit("GLOBAL_CONCURRENCY",4) ||
      r.requests+1>limit("RPD",100)*share || r.rpm+1>limit("RPM",10)*share ||
      r.tokens+reserved>limit("TPD",300000)*share || r.tpm+reserved>limit("TPM",30000)*share)
      throw new BudgetLimit(60);
    return tx.aiUsage.create({data:{userId,task,model,reserved,status:"reserved"}});
  });
}

async function call(userId:string, task:string, model:string, prompt:string, count:number) {
  const output = Math.min(limit("OUTPUT",4096), count*(task==="evaluate"?950:1100));
  const input = Buffer.byteLength(prompt)+256;
  if (!model || !process.env.GROQ_API_KEY || input>limit("INPUT",8192)) throw new Unavailable();
  for (let attempt=0;attempt<=2;attempt++) {
    const row=await reserve(userId,task,model,input+output);
    const start=Date.now();
    let result;
    try { result=await provider(model,prompt,output,task==="evaluate"?assessmentInstructions:undefined); }
    catch(error) {
      await db.aiUsage.update({where:{id:row.id},data:{status:"uncertain",latency:Date.now()-start}});
      const delay=retryDelay(error,attempt);
      if (delay===null || delay>2500 || attempt===2) throw new StopRetry();
      await new Promise(resolve=>setTimeout(resolve,delay));
      continue;
    }
    const items=parseItems(result.text);
    await db.aiUsage.update({where:{id:row.id},data:{status:items.length?"completed":"invalid",
      input:result.input,output:result.output,latency:Date.now()-start,
      reserved:result.input!=null && result.output!=null ? result.input+result.output : row.reserved}});
    return items;
  }
  throw new Unavailable();
}

const fast = () => process.env.AI_FAST_MODEL ?? "";
const normalized = (text:string) => text.trim().toLowerCase().replace(/\s+/g," ");
type Item = NonNullable<ReturnType<typeof validQuestion>>;
async function generate(session:Interview, format:QuestionFormat, count:number, seen:Set<string>) {
  const {topic,mode,difficulty,userId}=session;
  const config={topic,mode,difficulty,format};
  const key=hash(["generate",config,fast(),version]);
  const cached=await db.aiCache.findUnique({where:{key}});
  const pool:Item[]=[];
  const chosen:Item[]=[];
  function accept(values:unknown[]) {
    for (const value of values) {
      const item=validQuestion(value,format);
      if (!item || pool.some(q=>normalized(q.content)===normalized(item.content))) continue;
      pool.push(item);
      if (chosen.length<count && !seen.has(normalized(item.content))) {
        chosen.push(item);
        seen.add(normalized(item.content));
      }
    }
  }
  if (cached && cached.expires>new Date() && Array.isArray(cached.items)) accept(cached.items);
  if (chosen.length===count) return chosen;
  const claim=await db.$transaction(async tx=>{
    await lock(tx,key);
    const op=await tx.aiOperation.findUnique({where:{key}});
    if (op?.state==="processing" && op.lease>new Date()) throw new Unavailable();
    const data={state:"processing",lease:later(180000),interviewId:session.id};
    return tx.aiOperation.upsert({where:{key},create:{key,task:"generate",...data},update:{...data,attempt:{increment:1}}});
  });
  try {
    const fresh=await db.aiCache.findUnique({where:{key}});
    if (fresh && fresh.expires>new Date() && Array.isArray(fresh.items)) accept(fresh.items);
    let failures=0;
    while (chosen.length<count) {
      const size=Math.min(count-chosen.length,5,Math.max(1,Math.floor(limit("OUTPUT",4096)/1100)));
      const prompt=JSON.stringify({config,count:size,avoid:pool.slice(-8).map(q=>q.content.slice(0,100)),
        debugging:mode==="DEBUGGING"?debuggingInstructions:undefined,instruction:"Distinct interview questions. Each item: content, referenceAnswer, code for debugging, options (4 strings) for MCQ, referenceAnswer explaining the correct choice and correctAnswer (exact string) for MCQ or output prediction."});
      const before=chosen.length;
      accept(await call(userId,"generate",fast(),prompt,size));
      if (chosen.length-before<size && ++failures>2) throw new Unavailable();
      const data={items:pool.slice(-100),expires:later(86400000)};
      await db.aiCache.upsert({where:{key},create:{key,...data},update:data});
    }
    return chosen;
  } finally {
    await db.aiOperation.updateMany({where:{key,attempt:claim.attempt},data:{state:"completed"}});
  }
}

export async function prepare(session:Interview) {
  const {id,userId,source,topic,mode,difficulty,formats,questionCount}=session;
  if (!topic || !mode || !source || !formats.length || questionCount>limit("QUESTIONS",20)) throw new Unavailable();
  if (source==="AI_GENERATED" && await db.interview.count({where:{userId,source,startedAt:{gte:new Date(new Date().toISOString().slice(0,10))}}})>=limit("INTERVIEWS",5)) throw dailyInterviewLimit();
  const previous=await db.question.findMany({where:{interview:{userId}},orderBy:{createdAt:"desc"},take:100,select:{content:true}});
  const seen=new Set(previous.map(q=>normalized(q.content)));
  const questions:Prisma.QuestionCreateManyInput[]=[];
  for (const format of source==="AI_GENERATED"?formats.slice(0,1):formats) {
    const count=source==="AI_GENERATED"?1:Array.from({length:questionCount},(_,i)=>formats[i%formats.length]).filter(f=>f===format).length;
    const items=source==="AI_GENERATED" ? await generate(session,format,count,seen) :
      (await db.questionBankItem.findMany({where:{published:true,topic,mode,difficulty,format},take:200}))
        .flatMap(q=>{
          const item=validQuestion({...q,metadata:mode==="DEBUGGING"?{expectedBehavior:q.content,criteria:["Meet the behavior specified in the problem statement","Handle relevant boundary cases"]}:undefined,options:q.options??undefined,correctAnswer:q.correctAnswer??undefined},format);
          if (!item || seen.has(normalized(item.content))) return [];
          seen.add(normalized(item.content));
          return [{...item,bankId:q.id}];
        }).slice(0,count);
    if (items.length!==count) throw new Error("Insufficient curated questions.");
    for (const item of items) questions.push({...item,interviewId:id,position:formats.indexOf(format)+1+questions.filter(q=>q.format===format).length*formats.length,topic,difficulty,format,source});
  }
  await db.$transaction(async tx=>{
    await lock(tx,userId);
    const now=new Date();
    if (source==="AI_GENERATED" && await tx.interview.count({where:{userId,source,startedAt:{gte:new Date(now.toISOString().slice(0,10))}}})>=limit("INTERVIEWS",5)) throw dailyInterviewLimit();
    const updated=await tx.interview.updateMany({where:{id,userId,status:"DRAFT",updatedAt:session.updatedAt,formats:{equals:formats},source,topic,mode,difficulty,questionCount},
      data:{status:"CREATED"}});
    if (!updated.count) throw new Unavailable();
    await tx.question.createMany({data:questions});
  });
}
const submission=z.strictObject({id:z.uuid(),content:z.string().max(2000).refine(value=>Boolean(value.trim())),revision:z.number().int().nonnegative().default(0)});
const draft=z.strictObject({task:z.literal("draft"),id:z.uuid(),content:z.string().max(2000),revision:z.number().int().nonnegative()});
class Conflict extends Error {}
const action=z.discriminatedUnion("task",[
  draft,
  z.strictObject({task:z.literal("next")}),
  z.strictObject({task:z.literal("skip"),id:z.uuid(),revision:z.number().int().nonnegative()}),
  z.strictObject({task:z.literal("abandon")}),
  z.strictObject({task:z.literal("complete")}),
  z.strictObject({task:z.literal("evaluate")}),
  z.strictObject({task:z.literal("start")}),
  z.strictObject({task:z.literal("submit"),answers:z.array(submission).min(1).max(20)}),
  z.strictObject({task:z.literal("follow"),id:z.uuid()}),
  z.strictObject({task:z.literal("summary")}),
  z.strictObject({task:z.literal("retry")})
]);

function exactEvaluation(answerId:string, question:{format:string|null;correctAnswer:unknown;referenceAnswer:string|null}, content:string) {
  const {format,correctAnswer,referenceAnswer}=question;
  if (format!=="MCQ" && format!=="OUTPUT_PREDICTION") return;
  if (typeof correctAnswer!=="string") throw new Conflict();
  const correct=format==="MCQ"?content===correctAnswer:outputMatches(content,correctAnswer);
  const score=correct?100:0;
  return {answerId,accuracyScore:score,clarityScore:score,completenessScore:score,relevanceScore:score,
    overallScore:score,aiModel:"local",promptVersion:evaluatorVersion,rubricVersion:"exact/1",strengths:[],
    improvementSuggestions:[correct?"Correct":"Review the expected answer."],missingConcepts:[],sampleAnswer:referenceAnswer??correctAnswer};
}
async function write(session:Interview, data:z.infer<typeof action>) {
  await db.$transaction(async tx=>{
    await lock(tx,session.id);
    const current=await tx.interview.findFirstOrThrow({where:{id:session.id,userId:session.userId}});
    const {id,status,deadline}=current;
    if (data.task==="start") {
      if (status==="IN_PROGRESS") return;
      if (status!=="CREATED") throw new Conflict();
      const startedAt=new Date();
      await tx.interview.update({where:{id},data:{status:"IN_PROGRESS",startedAt,
        deadline:current.duration?later(current.duration*60000):null}});
      return;
    }
    if (data.task==="abandon") {
      if (!["DRAFT","CREATED","IN_PROGRESS"].includes(status)) throw new Conflict();
      await tx.interview.update({where:{id},data:{status:"ABANDONED"}});
      return;
    }
    if (data.task==="complete" || data.task==="summary") {
      if (["SUBMITTED","EVALUATING","FAILED","COMPLETED"].includes(status)) return;
      if (status!=="IN_PROGRESS") throw new Conflict();
      const questions=await tx.question.findMany({where:{interviewId:id},include:{answers:{where:{attempt:1}}}});
      if (questions.length!==current.questionCount && (!deadline || deadline>new Date())) throw new Conflict();
      for (const q of questions) {
        const answer=q.answers[0];
        if (answer && answer.status!=="DRAFT") continue;
        if (!deadline || deadline>new Date()) throw new Conflict();
        await tx.answer.upsert({where:{questionId_attempt:{questionId:q.id,attempt:1}},
          create:{questionId:q.id,status:"SKIPPED"},update:{status:"SKIPPED",revision:{increment:1}}});
      }
      await tx.interview.update({where:{id},data:{status:"SUBMITTED"}});
      const key=hash(["evaluate",id]);
      const job={state:"pending",lease:new Date(),attempt:0};
      await tx.aiOperation.upsert({where:{key},create:{key,task:"evaluate",interviewId:id,...job},update:job});
      return;
    }
    if (data.task!=="submit" && data.task!=="skip" && data.task!=="draft") throw new Conflict();
    if (status!=="IN_PROGRESS" || deadline && deadline<=new Date()) throw new Conflict();
    const entries=data.task==="submit"?data.answers:[data];
    for (const entry of entries) {
      const q=await tx.question.findFirst({where:{interviewId:id,answers:{none:{attempt:1,status:{in:["SUBMITTED","SKIPPED"]}}}},orderBy:{position:"asc"}});
      if (!q || q.id!==entry.id) throw new Conflict();
      const raw="content" in entry?entry.content:"";
      const content=data.task==="submit" && current.mode!=="DEBUGGING" && q.format!=="OUTPUT_PREDICTION"?raw.trim():raw;
      if (q.format==="MCQ" && content && (!Array.isArray(q.options)||!q.options.includes(content))) throw new Conflict();
      if (q.format==="MCQ" && data.task==="submit" && typeof q.correctAnswer!=="string") throw new Conflict();
      const where={questionId_attempt:{questionId:q.id,attempt:1}};
      const previous=await tx.answer.findUnique({where});
      if ((previous?.revision??0)!==entry.revision) throw new Conflict();
      const values={content,status:data.task==="draft"?"DRAFT":data.task==="skip"?"SKIPPED":"SUBMITTED",
        revision:entry.revision+1,submittedAt:data.task==="submit"?new Date():null} as const;
      const answer=await tx.answer.upsert({where,create:{questionId:q.id,...values},update:values});
      const scored=data.task==="submit"?exactEvaluation(answer.id,q,content):undefined;
      if (scored) await tx.evaluation.create({data:scored});
    }
  });
}

async function evaluate(session:Interview, answerId?:string) {
  const pending=await db.answer.findMany({where:{id:answerId,question:{interviewId:session.id},status:"SUBMITTED",evaluation:null},
    include:{question:true},orderBy:{createdAt:"asc"},take:5});
  if (!pending.length) return true;
  const model=session.mode==="DEBUGGING" || session.difficulty==="HARD" ? process.env.AI_REASONING_MODEL??"" : fast();
  const batch=[];
  for (const answer of pending) {
    const q=answer.question;
    const scored=exactEvaluation(answer.id,q,answer.content);
    if (scored) {
      await db.evaluation.upsert({where:{answerId:answer.id},update:{},create:scored});
      continue;
    }
    if (!q.referenceAnswer) throw new Unavailable();
    const item={id:q.id,format:q.format,question:q.content,code:q.code,criteria:q.metadata,
      weights:weightsFor(q.format),reference:q.referenceAnswer,answer:answer.content};
    if (batch.length && (Buffer.byteLength(JSON.stringify([...batch,item]))+900>limit("INPUT",8192) ||
        (batch.length+1)*950>limit("OUTPUT",4096))) break;
    batch.push(item);
  }
  if (!batch.length) return true;
  const prompt=JSON.stringify({batch});
  const results=await call(session.userId,"evaluate",model,prompt,batch.length);
  let saved=0;
  for (const item of batch) {
    const matches=results.filter(v=>typeof v==="object" && v!==null && "id" in v && v.id===item.id);
    if (matches.length!==1) continue;
    const answer=pending.find(a=>a.questionId===item.id)!;
    const assessment=assess(matches[0],item.format);
    if (!assessment) continue;
    await db.evaluation.upsert({where:{answerId:answer.id},update:{},create:{answerId:answer.id,aiModel:model,...assessment}});
    saved++;
  }
  if (saved!==batch.length) throw new Unavailable();
  return false;
}

async function processEvaluation(session:Interview, retry=false) {
  const key=hash(["evaluate",session.id]);
  const claim=await db.$transaction(async tx=>{
    await lock(tx,session.id);
    const job=await tx.aiOperation.findUnique({where:{key}});
    if (!job || job.state==="completed" || job.state==="processing" && job.lease>new Date()) return;
    if (job.state==="failed" && !retry || job.lease>new Date() && !retry) return;
    const current=await tx.interview.findUniqueOrThrow({where:{id:session.id}});
    if (!["SUBMITTED","EVALUATING","FAILED"].includes(current.status)) return;
    if (await tx.aiOperation.findFirst({where:{interviewId:session.id,task:"adaptive",state:"processing",lease:{gt:new Date()}}})) return;
    const attempt=retry && job.state==="failed"?1:job.attempt+1;
    if (attempt>3) {
      await tx.interview.update({where:{id:session.id},data:{status:"FAILED"}});
      await tx.aiOperation.update({where:{key},data:{state:"failed"}});
      return;
    }
    await tx.interview.update({where:{id:session.id},data:{status:"EVALUATING"}});
    return tx.aiOperation.update({where:{key},data:{state:"processing",attempt,lease:later(60000)}});
  });
  if (!claim) return;
  let failed=false;
  let permanent=false;
  let quota: BudgetLimit | undefined;
  try { await evaluate(session); }
  catch(error) {
    failed=true;
    if (error instanceof StopRetry) permanent=true;
    if (error instanceof BudgetLimit) quota=error;
  }
  await db.$transaction(async tx=>{
    await lock(tx,session.id);
    const remaining=await tx.answer.count({where:{question:{interviewId:session.id},status:"SUBMITTED",evaluation:null}});
    const state=!remaining?"completed":failed && (permanent || claim.attempt>=3)?"failed":"pending";
    const updated=await tx.aiOperation.updateMany({where:{key,attempt:claim.attempt,lease:claim.lease,state:"processing"},data:{
      state,
      lease:later(quota ? quota.retryAfter*1000 : failed?1000*2**claim.attempt:0),attempt:failed?claim.attempt:0}});
    if (!updated.count) return;
    if (state==="failed") await tx.interview.update({where:{id:session.id},data:{status:"FAILED"}});
    if (state==="completed") {
      const scores=await tx.evaluation.aggregate({where:{answer:{question:{interviewId:session.id}}},_avg:{overallScore:true}});
      const average=scores._avg.overallScore;
      await tx.interview.update({where:{id:session.id},data:{status:"COMPLETED",completedAt:new Date(),finalScore:average===null?null:Math.round(average)}});
    }
  });
  if (quota) throw quota;
}

async function nextQuestion(session:Interview, followId?:string) {
  const {id,topic,formats,questionCount}=session;
  let difficulty=session.difficulty;
  if (session.deadline && session.deadline<=new Date()) throw new Conflict();
  if (session.source!=="AI_GENERATED" || session.status!=="IN_PROGRESS" || !topic) throw new Conflict();
  const questions=await db.question.findMany({where:{interviewId:id},orderBy:{position:"asc"},include:{answers:{where:{attempt:1}}}});
  const position=questions.length+1;
  const last=questions.at(-1);
  if (position>questionCount || !last || !last.answers.length || last.answers[0].status==="DRAFT") throw new Conflict();
  if (followId && (last.id!==followId || last.answers[0].status!=="SUBMITTED" ||
    questions.filter(q=>q.kind==="FOLLOW_UP").length>=limit("FOLLOW_UPS",2))) throw new Conflict();
  const format=formats[(position-1)%formats.length];
  let focus:string|undefined;
  if (session.mode==="TECHNICAL" && last.format==="DESCRIPTIVE" && format==="DESCRIPTIVE" &&
      last.answers[0].status==="SUBMITTED" && questions.filter(q=>q.kind==="FOLLOW_UP").length<limit("FOLLOW_UPS",2)) {
    followId=last.id;
    const answerId=last.answers[0].id;
    const key=hash(["adaptive-evaluation",answerId]);
    const claimed=await db.$transaction(async tx=>{
      await lock(tx,id);
      const current=await tx.interview.findUniqueOrThrow({where:{id},select:{status:true}});
      if (current.status!=="IN_PROGRESS") throw new Conflict();
      if (await tx.evaluation.findUnique({where:{answerId}})) return false;
      const existing=await tx.aiOperation.findUnique({where:{key}});
      if (existing?.state==="processing" && existing.lease>new Date()) throw new Unavailable();
      const data={state:"processing",lease:later(60000)};
      await tx.aiOperation.upsert({where:{key},create:{key,interviewId:id,task:"adaptive",...data},update:data});
      return true;
    });
    if (claimed) {
      try { await evaluate(session,answerId); }
      finally { await db.aiOperation.update({where:{key},data:{state:"completed"}}); }
    }
    const rubric=await db.evaluation.findUniqueOrThrow({where:{answerId}});
    const levels=["EASY","MEDIUM","HARD"] as const;
    const step=rubric.overallScore>=80?1:rubric.overallScore<50?-1:0;
    difficulty=levels[Math.max(0,Math.min(2,levels.indexOf(last.difficulty)+step))];
    focus=rubric.missingConcepts[0]??rubric.strengths[0];
  }
  const prompt=JSON.stringify({topic,difficulty,mode:session.mode,format,count:1,
    focus,focusInstruction:focus?"Ask a new question explicitly naming the focus concept at the specified difficulty.":undefined,
    previous:last.content,answer:last.answers[0].content,avoid:questions.map(q=>q.content.slice(0,80)),
    debugging:session.mode==="DEBUGGING"?debuggingInstructions:undefined,instruction:"Adapt to the previous answer. Return one distinct "+(followId?"follow-up":"question")+" with content, referenceAnswer, code for debugging, 4 options for MCQ, correctAnswer for MCQ or output prediction."});
  const values=await call(session.userId,followId?"follow":"generate",fast(),prompt,1);
  const item=validQuestion(values[0],format);
  if (!item || (focus && !normalized(item.content).includes(normalized(focus))) || questions.some(q=>normalized(q.content)===normalized(item.content))) throw new Unavailable();
  await db.$transaction(async tx=>{
    await lock(tx,id);
    const current=await tx.interview.findFirst({where:{id,userId:session.userId,status:"IN_PROGRESS"}});
    if (!current || current.deadline && current.deadline<=new Date() || await tx.question.count({where:{interviewId:id}})!==position-1) throw new Conflict();
    await tx.question.create({data:{...item,interviewId:id,position,topic,difficulty,format,source:"AI_GENERATED",
      ...(followId?{kind:"FOLLOW_UP",parentQuestionId:last.id,parentPosition:last.position}:{})}});
  });
}

export async function view(session:Interview) {
  const completed=session.status==="COMPLETED";
  const rows=await db.question.findMany({where:{interviewId:session.id},orderBy:{position:"asc"},
    select:{id:true,position:true,content:true,format:true,code:true,options:true,kind:true,
      language:true,metadata:session.mode==="DEBUGGING",explanation:completed,referenceAnswer:completed,correctAnswer:completed,
      answers:{where:{attempt:1},select:{status:true,revision:true,content:true,
        evaluation:completed?{select:{aiModel:true,rubricVersion:true,sampleAnswer:true,weaknesses:true,practiceTopics:true,overallScore:true,strengths:true,improvementSuggestions:true,missingConcepts:true}}:false}}}});
  const questions=rows.map(({metadata,...question})=>{
    const behavior=metadata && typeof metadata==="object" && !Array.isArray(metadata) ? metadata.expectedBehavior : null;
    return {...question,expectedBehavior:typeof behavior==="string"?behavior:null};
  });
  const current=questions.find(q=>!q.answers.length || q.answers[0].status==="DRAFT");
  const progress=questions.filter(q=>q.answers.length && q.answers[0].status!=="DRAFT").length;
  const submission=completed?await db.aiOperation.findUnique({where:{key:hash(["evaluate",session.id])},select:{createdAt:true}}):null;
  const end=submission && Math.min(submission.createdAt.getTime(),session.deadline?.getTime()??Infinity);
  const elapsedSeconds=session.startedAt && end!==null?Math.max(0,Math.round((end-session.startedAt.getTime())/1000)):null;
  return Response.json({elapsedSeconds,id:session.id,status:session.status,questionCount:session.questionCount,
    title:session.title,source:session.source,mode:session.mode,sessionMode:session.sessionMode,topic:session.topic,
    formats:session.formats,answerModes:session.answerModes,difficulty:session.difficulty,duration:session.duration,
    startedAt:session.startedAt,completedAt:session.completedAt,
    current:session.status==="IN_PROGRESS"?current??null:null,questions,score:session.finalScore,progress,completed,deadline:session.deadline},
    { headers: { "Cache-Control": "private, no-store" } });
}

export async function runInterview(req:Request,id:string) {
  try {
    if (req.method !== "GET" && !isSameOrigin(req)) return new Response(null,{status:403});
    const account=await applicationUser();
    if (account.status!==200) return new Response(null,{status:account.status});
    if (!z.uuid().safeParse(id).success) return new Response(null,{status:400});
    const where={id,userId:account.user.id};
    const session=await db.interview.findFirst({where});
    if (!session) return new Response(null,{status:404});
    if (req.method==="GET") return await view(session);
    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (error) {
      return new Response(null,{status:error instanceof RequestBodyError && error.status === 413 ? 413 : 422});
    }
    const parsed=action.safeParse(body);
    if (!parsed.success) return new Response(null,{status:422});
    const data=parsed.data;
    if (data.task==="start" && session.status==="DRAFT") await prepare(session);
    if (data.task==="follow" || data.task==="next") await nextQuestion(session,data.task==="follow"?data.id:undefined);
    else if (data.task==="retry" || data.task==="evaluate") {
      if (!["SUBMITTED","EVALUATING","FAILED","COMPLETED"].includes(session.status)) throw new Conflict();
      await processEvaluation(session,data.task==="retry");
    } else {
      await write(session,data);
      if (data.task==="summary") await processEvaluation(session);
    }
    return await view(await db.interview.findFirstOrThrow({where}));
  } catch(error) {
    if (error instanceof BudgetLimit) return error.response();
    if (error instanceof Conflict) return Response.json({error:"Session changed. Reload to continue."},{status:409});
    if (error instanceof Error && error.message==="Insufficient curated questions.") return Response.json({error:error.message},{status:422});
    console.error("Interview operation failed", { operation: req.method, category: error instanceof Unavailable ? "unavailable" : "unexpected" });
    return Response.json({error:unavailable},{status:503});
  }
}

export async function worker(req:Request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization")!=="Bearer "+secret) return new Response(null,{status:401});
  const job=await db.aiOperation.findFirst({where:{task:"evaluate",state:{in:["pending","processing"]},lease:{lte:new Date()},
    interview:{status:{in:["SUBMITTED","EVALUATING"]},user:{deletedAt:null}}},include:{interview:true},orderBy:{lease:"asc"}});
  if (job) {
    try { await processEvaluation(job.interview); }
    catch (error) {
      if (error instanceof BudgetLimit) return error.response();
      throw error;
    }
  }
  return Response.json({processed:!!job});
}
