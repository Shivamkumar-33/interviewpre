import "server-only";
import {createHash} from "node:crypto";
import {db} from "@/src/lib/db";
import {applicationUser} from "@/src/lib/auth";
import type {Prisma, Interview, QuestionFormat} from "@/src/generated/prisma/client";
import {grade, limit, parseItems, provider, retryDelay, validQuestion, version} from "./provider";
import {z} from "zod";

const hash = (value:unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const later = (ms:number) => new Date(Date.now()+ms);
const unavailable = "AI unavailable. Retry later or choose a curated interview.";
class Unavailable extends Error {}
class StopRetry extends Unavailable {}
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
      throw new StopRetry();
    return tx.aiUsage.create({data:{userId,task,model,reserved,status:"reserved"}});
  });
}

async function call(userId:string, task:string, model:string, prompt:string, count:number) {
  const output = Math.min(limit("OUTPUT",4096), count*(task==="evaluate"?450:1100));
  const input = Buffer.byteLength(prompt)+256;
  if (!model || !process.env.GROQ_API_KEY || input>limit("INPUT",8192)) throw new Unavailable();
  for (let attempt=0;attempt<=2;attempt++) {
    const row=await reserve(userId,task,model,input+output);
    const start=Date.now();
    let result;
    try { result=await provider(model,prompt,output); }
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
        instruction:"Distinct interview questions. Each item: content, referenceAnswer, code for debugging, options (4 strings) for MCQ, correctAnswer (exact string) for MCQ or output prediction."});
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

async function start(session:Interview) {
  const {id,userId,source,topic,mode,difficulty,formats,questionCount}=session;
  if (!topic || !mode || !source || !formats.length || questionCount>limit("QUESTIONS",20)) throw new Unavailable();
  if (source==="AI_GENERATED" && await db.interview.count({where:{userId,source,startedAt:{gte:new Date(new Date().toISOString().slice(0,10))}}})>=limit("INTERVIEWS",5)) throw new Unavailable();
  const previous=await db.question.findMany({where:{interview:{userId}},orderBy:{createdAt:"desc"},take:100,select:{content:true}});
  const seen=new Set(previous.map(q=>normalized(q.content)));
  const questions:Prisma.QuestionCreateManyInput[]=[];
  for (const format of formats) {
    const count=Array.from({length:questionCount},(_,i)=>formats[i%formats.length]).filter(f=>f===format).length;
    const items=source==="AI_GENERATED" ? await generate(session,format,count,seen) :
      (await db.questionBankItem.findMany({where:{published:true,topic,mode,difficulty,format},take:200}))
        .flatMap(q=>{
          const item=validQuestion({...q,options:q.options??undefined,correctAnswer:q.correctAnswer??undefined},format);
          if (!item || seen.has(normalized(item.content))) return [];
          seen.add(normalized(item.content));
          return [{...item,bankId:q.id}];
        }).slice(0,count);
    if (items.length!==count) throw new Unavailable();
    for (const item of items) questions.push({...item,interviewId:id,position:questions.length+1,topic,difficulty,format,source});
  }
  await db.$transaction(async tx=>{
    await lock(tx,userId);
    const now=new Date();
    if (source==="AI_GENERATED" && await tx.interview.count({where:{userId,source,startedAt:{gte:new Date(now.toISOString().slice(0,10))}}})>=limit("INTERVIEWS",5)) throw new Unavailable();
    const updated=await tx.interview.updateMany({where:{id,userId,status:"DRAFT",updatedAt:session.updatedAt},
      data:{status:"IN_PROGRESS",startedAt:now,deadline:session.duration?later(session.duration*60000):null}});
    if (!updated.count) throw new Unavailable();
    await tx.question.createMany({data:questions});
  });
}
const submission=z.strictObject({id:z.uuid(),content:z.string().trim().min(1).max(2000)});
const action=z.discriminatedUnion("task",[
  z.strictObject({task:z.literal("start")}),
  z.strictObject({task:z.literal("submit"),answers:z.array(submission).min(1).max(20)}),
  z.strictObject({task:z.literal("follow"),id:z.uuid()}),
  z.strictObject({task:z.literal("summary")}),
  z.strictObject({task:z.literal("retry")})
]);
type Submission=z.infer<typeof submission>;
function evaluation(answerId:string, score:number, model:string, feedback:string, missing:string[], sampleAnswer:string) {
  return {answerId,accuracyScore:score,clarityScore:score,completenessScore:score,relevanceScore:score,
    overallScore:score,aiModel:model,promptVersion:version,strengths:[],improvementSuggestions:[feedback],missingConcepts:missing,sampleAnswer};
}
async function submit(session:Interview, answers:Submission[]) {
  await db.$transaction(async tx=>{
    await lock(tx,session.id);
    const current=await tx.interview.findFirstOrThrow({where:{id:session.id,userId:session.userId}});
    if (current.status!=="IN_PROGRESS" || current.deadline && current.deadline<new Date()) throw new Unavailable();
    for (const {id,content} of answers) {
      const q=await tx.question.findFirst({where:{id,interviewId:session.id}});
      if (!q || q.format==="MCQ" && (!Array.isArray(q.options)||!q.options.includes(content))) throw new Unavailable();
      const answer=await tx.answer.upsert({where:{questionId_attempt:{questionId:id,attempt:1}},update:{},
        create:{questionId:id,content,status:"SUBMITTED",submittedAt:new Date()}});
      if (answer.content!==content) throw new Unavailable();
      if (["MCQ","OUTPUT_PREDICTION"].includes(q.format??"") && typeof q.correctAnswer==="string") {
        const correct=q.correctAnswer===content;
        await tx.evaluation.upsert({where:{answerId:answer.id},update:{},create:evaluation(answer.id,correct?100:0,
          "local",correct?"Correct":"Review the expected answer.",[],q.referenceAnswer??q.correctAnswer)});
      }
    }
    const key=hash(["evaluate",session.id]);
    const data={state:"pending",lease:new Date(),attempt:0};
    const existing=await tx.aiOperation.findUnique({where:{key}});
    if (existing?.state!=="processing") await tx.aiOperation.upsert({where:{key},create:{key,task:"evaluate",interviewId:session.id,...data},update:data});
  });
}

async function evaluate(session:Interview) {
  const pending=await db.answer.findMany({where:{question:{interviewId:session.id},status:"SUBMITTED",evaluation:null},
    include:{question:true},orderBy:{createdAt:"asc"},take:5});
  if (!pending.length) return true;
  const model=session.mode==="DEBUGGING" || session.difficulty==="HARD" ? process.env.AI_REASONING_MODEL??"" : fast();
  const batch=[];
  for (const answer of pending) {
    const q=answer.question;
    const item={id:q.id,question:q.content,code:q.code,reference:q.referenceAnswer,answer:answer.content};
    if (batch.length && (Buffer.byteLength(JSON.stringify([...batch,item]))+650>limit("INPUT",8192) ||
        (batch.length+1)*450>limit("OUTPUT",4096))) break;
    batch.push(item);
  }
  const prompt=JSON.stringify({instruction:"Grade each answer independently. Return items with id, score (integer 0 to 100), feedback and missing (array of concepts).",batch});
  const results=await call(session.userId,"evaluate",model,prompt,batch.length);
  let saved=0;
  for (const item of batch) {
    const matches=results.filter(v=>typeof v==="object" && v!==null && "id" in v && v.id===item.id);
    if (matches.length!==1) continue;
    const parsed=grade.safeParse(matches[0]);
    if (!parsed.success) continue;
    const answer=pending.find(a=>a.questionId===item.id)!;
    const {score,feedback,missing}=parsed.data;
    await db.evaluation.upsert({where:{answerId:answer.id},update:{},create:evaluation(answer.id,score,model,feedback,missing,item.reference??"")});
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
    const attempt=retry?1:job.attempt+1;
    if (attempt>3) {
      await tx.aiOperation.update({where:{key},data:{state:"failed"}});
      return;
    }
    return tx.aiOperation.update({where:{key},data:{state:"processing",attempt,lease:later(60000)}});
  });
  if (!claim) return;
  let failed=false;
  let permanent=false;
  try { await evaluate(session); }
  catch(error) { failed=true; if (error instanceof StopRetry) permanent=true; }
  await db.$transaction(async tx=>{
    await lock(tx,session.id);
    const remaining=await tx.answer.count({where:{question:{interviewId:session.id},status:"SUBMITTED",evaluation:null}});
    await tx.aiOperation.updateMany({where:{key,attempt:claim.attempt,state:"processing"},data:{
      state:!remaining?"completed":failed && (permanent || claim.attempt>=3)?"failed":"pending",
      lease:later(failed?1000*2**claim.attempt:0),attempt:failed?claim.attempt:0}});
  });
}

async function follow(session:Interview,id:string) {
  const parent=await db.question.findFirst({where:{id,interviewId:session.id,kind:"PRIMARY"},include:{answers:{where:{status:"SUBMITTED"}},followUps:true}});
  if (session.deadline && session.deadline<new Date()) throw new Unavailable();
  if (!parent?.answers.length || parent.followUps.length || session.source!=="AI_GENERATED") throw new Unavailable();
  const count=await db.question.count({where:{interviewId:session.id,kind:"FOLLOW_UP"}});
  if (count>=limit("FOLLOW_UPS",2)) throw new Unavailable();
  const items=await call(session.userId,"follow",fast(),JSON.stringify({instruction:"Ask one descriptive follow-up. Return content and referenceAnswer.",question:parent.content,answer:parent.answers[0].content}),1);
  const item=validQuestion(items[0],"DESCRIPTIVE");
  if (!item) throw new Unavailable();
  await db.question.create({data:{...item,interviewId:session.id,position:session.questionCount+count+1,
    topic:parent.topic,difficulty:parent.difficulty,source:"AI_GENERATED",kind:"FOLLOW_UP",format:"DESCRIPTIVE",parentQuestionId:id,parentPosition:parent.position}});
}

async function view(session:Interview, finish=false) {
  const questions=await db.question.findMany({where:{interviewId:session.id},orderBy:{position:"asc"},
    select:{id:true,content:true,format:true,code:true,options:true,kind:true,answers:{select:{content:true,evaluation:{select:{overallScore:true,improvementSuggestions:true,missingConcepts:true}}}}}});
  const scores=questions.flatMap(q=>q.answers.flatMap(a=>a.evaluation?[a.evaluation.overallScore]:[]));
  const score=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null;
  if (finish && score!==null && scores.length===questions.length) {
    await db.interview.updateMany({where:{id:session.id,status:"IN_PROGRESS"},data:{status:"COMPLETED",completedAt:new Date(),finalScore:score}});
  }
  const job=await db.aiOperation.findUnique({where:{key:hash(["evaluate",session.id])}});
  return Response.json({questions,score,progress:scores.length,state:job?.state,deadline:session.deadline,
    completed:session.status==="COMPLETED" || finish && scores.length===questions.length && scores.length>0});
}

export async function runInterview(req:Request,id:string) {
  try {
    const account=await applicationUser();
    if (account.status!==200) return new Response(null,{status:account.status});
    if (!z.uuid().safeParse(id).success) return new Response(null,{status:400});
    const session=await db.interview.findFirst({where:{id,userId:account.user.id}});
    if (!session) return new Response(null,{status:404});
    if (req.method==="GET") return await view(session);
    if (!process.env.APP_ORIGIN || req.headers.get("origin")!==new URL(process.env.APP_ORIGIN).origin) return new Response(null,{status:403});
    const parsed=action.safeParse(await req.json().catch(()=>null));
    if (!parsed.success) return new Response(null,{status:422});
    const data=parsed.data;
    if (data.task==="start" && session.status!=="DRAFT") return await view(session);
    if (data.task!=="start" && session.status!=="IN_PROGRESS") return new Response(null,{status:409});
    if (data.task==="submit") await submit(session,data.answers);
    if (data.task==="submit" || data.task==="retry") await processEvaluation(session,data.task==="retry");
    if (data.task==="start" || data.task==="follow" || data.task==="summary") {
      const key=hash(["session",id]);
      const claim=await db.$transaction(async tx=>{
        await lock(tx,id);
        const op=await tx.aiOperation.findUnique({where:{key}});
        if (op?.state==="processing" && op.lease>new Date()) throw new Unavailable();
        const state={state:"processing",lease:later(180000),task:data.task};
        return tx.aiOperation.upsert({where:{key},create:{key,interviewId:id,...state},update:{...state,attempt:{increment:1}}});
      });
      try {
        if (data.task==="start") await start(session);
        if (data.task==="follow") await follow(session,data.id);
        return await view(session,data.task==="summary");
      } finally {
        await db.aiOperation.updateMany({where:{key,attempt:claim.attempt},data:{state:"completed"}});
      }
    }
    return await view(session);
  } catch { return Response.json({error:unavailable},{status:503}); }
}

export async function worker(req:Request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization")!=="Bearer "+secret) return new Response(null,{status:401});
  const job=await db.aiOperation.findFirst({where:{task:"evaluate",state:{in:["pending","processing"]},lease:{lte:new Date()},
    interview:{status:"IN_PROGRESS",user:{deletedAt:null}}},include:{interview:true},orderBy:{lease:"asc"}});
  if (job) await processEvaluation(job.interview);
  return Response.json({processed:!!job});
}
