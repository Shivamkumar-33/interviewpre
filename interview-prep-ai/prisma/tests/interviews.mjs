import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

// Run the production service with a request-scoped test identity and a real local database.
test("draft configuration, retries, ownership and lifecycle", async () => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.equal(url.hostname,"127.0.0.1");
  assert.match(url.pathname, /_test$/);
  const runtime = new URL(process.env.TEST_RUNTIME_DATABASE_URL);
  assert.equal(runtime.host, url.host);
  assert.equal(runtime.pathname, url.pathname);
  process.env.DATABASE_URL = runtime.href;
  process.env.APP_ORIGIN = "http://localhost:3000";
  registerHooks({resolve(specifier,context,next) {
    if (specifier === "server-only") return {url:"data:text/javascript,export {}",shortCircuit:true};
    if (specifier === "@/src/lib/auth") return {url:"data:text/javascript,export const applicationUser=async()=>globalThis.fixtureAccount",shortCircuit:true};
    if (specifier.startsWith("@/")) return next(pathToFileURL(resolve(specifier.slice(2)+".ts")).href,context);
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts")) {
      const target = new URL(specifier+".ts",context.parentURL);
      if (existsSync(target)) return next(target.href,context);
    }
    return next(specifier,context);
  }});
  const {db} = await import("../../src/lib/db.ts");
  const { PrismaClient } = await import("../../src/generated/prisma/client.ts");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const fixtures = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href, max: 1 }, { schema: "app_private" }) });
  const {interviewRequest, ownedDraft} = await import("../../src/features/interviews/service.ts");
  const {dashboardOverview} = await import("../../src/features/dashboard/queries.ts");
  const ids = [];
  const base = {source:"AI_GENERATED",mode:"TECHNICAL",sessionMode:"PRACTICE",topic:"SQL",format:"Mixed",difficulty:"MEDIUM",questionCount:5};
  const key = randomUUID();
  function call(method,body,id,requestKey=key) {
    return interviewRequest(new Request(process.env.APP_ORIGIN+"/api/interviews",{method,
      headers:{"X-Interview-Draft":"true",origin:process.env.APP_ORIGIN,"Idempotency-Key":requestKey},body:body && JSON.stringify(body)}),id);
  }
  try {
    globalThis.fixtureAccount={status:401};
    assert.equal((await call("POST",base)).status,401);
    for(let i=0;i<2;i++) {
      const uid=randomUUID();
      const user=await db.user.create({data:{name:"Fixture",email:uid+"@example.test",clerkId:"user_"+uid,profileVersion:1n}});
      ids.push(user.id);
    }
    globalThis.fixtureAccount={status:200,user:{id:ids[0]}};
    for(const invalid of [{questionCount:3},{mode:"DEBUGGING",format:"Voice answers"},{format:"Code debugging"},{sessionMode:"MOCK_INTERVIEW"},{topic:"unknown"},{status:"READY"},{duration:15}])
      assert.equal((await call("POST",{...base,...invalid})).status,422);
    const results=await Promise.all([call("POST",base),call("POST",base)]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,201]);
    const [draft,replay]=await Promise.all(results.map(r=>r.json()));
    assert.equal(draft.id,replay.id);
    assert.equal(draft.status,"DRAFT");
    assert.equal(draft.deadline,null);
    assert.equal(draft.startedAt,null);
    assert.equal((await dashboardOverview(ids[0])).total,1);
    assert.equal((await dashboardOverview(ids[1])).total,0);
    assert.equal((await ownedDraft(draft.id,ids[0])).format,"Mixed");
    assert.equal(await ownedDraft(draft.id,ids[1]),null);
    assert.equal((await call("PATCH",{...base,source:"CURATED"},draft.id)).status,200);
    const mock={...base,mode:"DEBUGGING",sessionMode:"MOCK_INTERVIEW",duration:15,format:"Code completion"};
    assert.equal((await call("POST",mock)).status,409);
    const updated=await (await call("PATCH",mock,draft.id)).json();
    assert.deepEqual(updated.formats,["CODE_COMPLETION"]);
    assert.equal((await ownedDraft(draft.id,ids[0])).format,"Code completion");
    assert.equal(updated.deadline,null);
    assert.equal((await call("GET",undefined,draft.id)).status,200);
    globalThis.fixtureAccount.user.id=ids[1];
    assert.equal((await call("GET",undefined,draft.id)).status,404);
    assert.equal((await call("PATCH",base,draft.id)).status,404);
    globalThis.fixtureAccount.user.id=ids[0];
    await db.interview.update({where:{id:draft.id},data:{status:"ABANDONED"}});
    assert.equal((await call("PATCH",base,draft.id)).status,409);
    assert.equal(await ownedDraft(draft.id,ids[0]),null);
    const {runInterview}=await import("../../src/features/interviews/ai.ts");
    Object.assign(process.env,{AI_FAST_MODEL:randomUUID(),GROQ_API_KEY:"fixture",CRON_SECRET:"fixture",AI_RESERVE:"0",AI_RPM:"100"});
    const run=(id,task,extra={})=>runInterview(new Request(process.env.APP_ORIGIN,{method:"POST",headers:{origin:process.env.APP_ORIGIN},body:JSON.stringify({task,...extra})}),id);
    const create=async()=> (await (await call("POST",{...base,format:"Written answers"},undefined,randomUUID())).json()).id;
    let calls=0;
    let partial=true;
    let omitFocus=true;
    globalThis.fetch=async (url,options)=>{
      assert.equal(new URL(url).hostname,"api.groq.com");
      calls++;
      const data=JSON.parse(JSON.parse(options.body).messages.at(-1).content);
      const items=data.batch ? data.batch.slice(0,partial?1:5).map(({id,weights})=>({id,scores:Object.fromEntries(Object.keys(weights).map(k=>[k,80])),weaknesses:[],practiceTopics:["SQL indexes"],improvedAnswer:"Use a selective index.",strengths:["indexes"],feedback:"Good",missing:["selectivity"]})) :
        Array.from({length:data.count},(_,i)=>({content:(data.focus && !omitFocus?data.focus+" ":"")+"Question "+calls+"-"+i,referenceAnswer:"Answer"}));
      return Response.json({id:"test",model:"fixture",created:1,choices:[{index:0,message:{role:"assistant",content:JSON.stringify({items})},finish_reason:"stop"}],usage:{prompt_tokens:20,completion_tokens:30,total_tokens:50}});
    };
    const id=await create();
    const starts=await Promise.all([run(id,"start"),run(id,"start")]);
    assert.ok(starts.some(r=>r.ok));
    const result=await (await run(id,"start")).json();
    assert.equal(result.questions.length,1);
    assert.equal(result.current.referenceAnswer,undefined);
    assert.equal((await run(id,"complete")).status,409);
    globalThis.fixtureAccount.user.id=ids[1];
    assert.equal((await run(id,"start")).status,404);
    globalThis.fixtureAccount.user.id=ids[0];
    let current=result.current;
    for(let position=1;position<=5;position++) {
      const draft={id:current.id,revision:0,content:"Draft"};
      assert.equal((await run(id,"draft",draft)).status,200);
      const resume=await (await call("GET",undefined,id)).json();
      assert.equal(resume.current.answers[0].content,"Draft");
      const body={answers:[{...draft,revision:1,content:"Private response"}]};
      const submissions=await Promise.all([run(id,"submit",body),run(id,"submit",body)]);
      assert.deepEqual(submissions.map(r=>r.status).sort(),[200,409]);
      assert.equal((await run(id,"draft",draft)).status,409);
      if(position===1) {
        assert.equal((await run(id,"next")).status,503);
        omitFocus=false;
      }
      if(position<5) {
        const next=await run(id,"next");
        assert.equal(next.status,200);
        const child=(await next.json()).current;
        if(position<=2) {
          assert.match(child.content,/selectivity/);
          const row=await db.question.findUnique({where:{id:child.id}});
          assert.equal(row.parentQuestionId,current.id);
          assert.equal(row.difficulty,"HARD");
          assert.equal((await run(id,"follow",{id:current.id})).status,409);
        }
        current=child;
      }
    }
    assert.equal((await run(id,"next")).status,409);
    assert.equal((await run(id,"complete")).status,200);
    assert.equal((await run(id,"complete")).status,200);
    const beforeEvaluation=calls;
    await Promise.all([run(id,"evaluate"),run(id,"evaluate")]);
    assert.equal(calls,beforeEvaluation+1);
    const pending=await db.answer.count({where:{question:{interviewId:id},status:"SUBMITTED",evaluation:null}});
    assert.equal(pending,2);
    assert.equal((await db.interview.findUnique({where:{id}})).finalScore,null);
    await db.aiOperation.updateMany({where:{interviewId:id,task:"evaluate"},data:{lease:new Date(0)}});
    process.env.AI_RPD="1";
    const quota = await run(id,"evaluate");
    assert.equal(quota.status,429);
    assert.ok(Number(quota.headers.get("Retry-After")) > 0);
    assert.equal((await db.interview.findUniqueOrThrow({where:{id}})).status,"FAILED");
    process.env.AI_RPD="100";
    partial=false;
    assert.equal((await (await run(id,"retry")).json()).score,80);
    const { analyticsFor, historyFor, topicLevel } = await import("../../src/features/interviews/insights.ts");
    const partialAnalytics=await analyticsFor(ids[0]);
    assert.equal(partialAnalytics.completed,1);
    assert.equal(partialAnalytics.average,80);
    assert.equal(partialAnalytics.attempted,5);
    assert.equal(topicLevel(partialAnalytics.byTopic[0]),"Limited sample");
    const empty=await analyticsFor(ids[1]);
    assert.deepEqual(empty,{completed:0,average:null,attempted:0,byTopic:[],byFormat:[],trend:[],recommendations:[]});
    await db.interview.createMany({data:Array.from({length:12},()=>({userId:ids[1],difficulty:"MEDIUM",technicalSkills:[],questionCount:5}))});
    const first=await historyFor(ids[1],1);
    const last=await historyFor(ids[1],2);
    assert.equal(first.rows.length,10);
    assert.equal(last.rows.length,2);
    assert.equal(new Set([...first.rows,...last.rows].map(row=>row.id)).size,12);
    assert.ok(![...first.rows,...last.rows].some(row=>row.id===id));
    const config={...base,source:"CURATED",mode:"DEBUGGING",format:"Code debugging"};
    const fresh=()=>interviewRequest(new Request(process.env.APP_ORIGIN,{method:"POST",headers:{origin:process.env.APP_ORIGIN,"Idempotency-Key":randomUUID()},body:JSON.stringify(config)}));
    assert.equal((await fresh()).status,422);
    await fixtures.questionBankItem.createMany({data:Array.from({length:5},(_,i)=>({authorId:ids[0],content:"Debug "+i,code:"select 1",language:"sql",explanation:"Select the requested value.",referenceAnswer:"Correct",mode:"DEBUGGING",format:"CODE_DEBUGGING",difficulty:"MEDIUM",topic:"SQL",published:true}))});
    const curated=await (await fresh()).json();
    assert.equal(curated.status,"CREATED");
    const started=await (await run(curated.id,"start")).json();
    assert.equal(started.questions.length,5);
    assert.equal((await run(curated.id,"skip",{id:started.current.id,revision:0})).status,200);
    assert.equal((await run(curated.id,"abandon")).status,200);
    const arenaFormats=["OUTPUT_PREDICTION","PSEUDOCODE_FIX","CODE_COMPLETION","CODE_DEBUGGING","OUTPUT_PREDICTION"];
    await fixtures.questionBankItem.createMany({data:arenaFormats.map((format,i)=>({
      authorId:ids[0],format,mode:"DEBUGGING",topic:"Python",difficulty:"MEDIUM",published:true,
      content:"Return the sum of two integers. Exercise "+i,language:format==="PSEUDOCODE_FIX"?"pseudocode":"python",
      code:format==="OUTPUT_PREDICTION"?"print('  3')":"return a - b",referenceAnswer:"return a + b",
      explanation:"Addition is required.",...(format==="OUTPUT_PREDICTION"?{correctAnswer:"  3"}:{})
    }))});
    const arena=(await (await call("POST",{...config,topic:"Python",format:"Mixed"},undefined,randomUUID())).json()).id;
    let practice=await (await run(arena,"start")).json();
    process.env.AI_REASONING_MODEL="fixture";
    for(const [i,format] of arenaFormats.entries()) {
      const q=practice.current;
      assert.equal(q.format,format);
      for(const field of ["correctAnswer","referenceAnswer","explanation","metadata"]) assert.equal(q[field],undefined);
      assert.equal((await run(arena,"draft",{id:q.id,revision:0,content:""})).status,200);
      const resumed=await (await call("GET",undefined,arena)).json();
      assert.equal(resumed.current.answers[0].content,"");
      practice=await (await run(arena,"submit",{answers:[{id:q.id,revision:1,content:format==="OUTPUT_PREDICTION"?(i===0?"  3":"3"):"return b + a"}]})).json();
      assert.equal(practice.questions[i].answers[0].evaluation,undefined);
    }
    await run(arena,"complete");
    practice=await (await run(arena,"evaluate")).json();
    assert.equal(practice.status,"COMPLETED");
    assert.deepEqual(practice.questions.map(q=>q.answers[0].evaluation.overallScore),[100,80,80,80,0]);
    assert.equal(practice.questions[1].explanation,"Addition is required.");
    const mcq={...base,source:"CURATED",format:"MCQ"};
    await fixtures.questionBankItem.createMany({data:Array.from({length:5},(_,i)=>({authorId:ids[0],content:"Pick "+i,
      options:["A","B","C","D"],correctAnswer:"A",referenceAnswer:"A satisfies the constraint.",mode:"TECHNICAL",
      format:"MCQ",difficulty:"MEDIUM",topic:"SQL",published:true}))});
    const quiz=(await (await call("POST",mcq,undefined,randomUUID())).json()).id;
    let snapshot=await (await run(quiz,"start")).json();
    const baseline=calls;
    for(let i=0;i<5;i++) {
      const submit=content=>run(quiz,"submit",{answers:[{id:snapshot.current.id,revision:0,content}]});
      assert.equal(snapshot.current.correctAnswer,undefined);
      assert.equal((await submit("foreign")).status,409);
      snapshot=await (await submit(i===0?"B":"A")).json();
      assert.equal(snapshot.questions[i].answers[0].evaluation,undefined);
    }
    await run(quiz,"complete");
    snapshot=await (await run(quiz,"evaluate")).json();
    assert.deepEqual(snapshot.questions.map(q=>q.answers[0].evaluation.overallScore),[0,100,100,100,100]);
    assert.equal(snapshot.score,80);
    assert.equal(calls,baseline);
    const adminUrl = new URL(process.env.TEST_BANK_ADMIN_DATABASE_URL);
    assert.equal(adminUrl.host, url.host);
    assert.equal(adminUrl.pathname, url.pathname);
    process.env.BANK_ADMIN_DATABASE_URL = adminUrl.href;
    process.env.CLERK_BANK_ADMIN_IDS = "user_fixture_admin";
    const { POST: bankWrite } = await import("../../app/api/question-bank/route.ts");
    const bankRequest = (form, origin = process.env.APP_ORIGIN) => bankWrite(new Request(process.env.APP_ORIGIN, {
      method: "POST", headers: { origin }, body: new URLSearchParams(form),
    }));
    const content = "Admin fixture " + randomUUID();
    const form = {task:"create", mode:"TECHNICAL", topic:"JavaScript", format:"MCQ", difficulty:"EASY",
      content, options:"A\nB\nC\nD", correctAnswer:"A", referenceAnswer:"A is correct."};
    assert.equal((await bankRequest(form)).status,403);
    globalThis.fixtureAccount.clerkId = "user_fixture_admin";
    assert.equal((await bankRequest(form,"http://example.test")).status,403);
    assert.match((await bankRequest({...form,correctAnswer:"E"})).headers.get("location"), /result=invalid$/);
    assert.match((await bankRequest(form)).headers.get("location"), /result=saved$/);
    const item = await fixtures.questionBankItem.findFirstOrThrow({where:{content}});
    assert.equal(item.published,false);
    assert.match((await bankRequest({task:"publish",id:item.id})).headers.get("location"), /result=saved$/);
    assert.equal((await fixtures.questionBankItem.findUniqueOrThrow({where:{id:item.id}})).published,true);
    await bankRequest({task:"unpublish",id:item.id});
    assert.equal((await fixtures.questionBankItem.findUniqueOrThrow({where:{id:item.id}})).published,false);
    const used = await db.interview.count({where:{userId:ids[0]}});
    for (let i = used; i < 30; i++)
      assert.equal((await call("POST",base,undefined,randomUUID())).status,201);
    const blocked = await call("POST",base,undefined,randomUUID());
    assert.equal(blocked.status,429);
    assert.equal(blocked.headers.get("Retry-After"),"3600");
    assert.equal((await call("POST",base)).status,200);
  } finally { await fixtures.questionBankItem.deleteMany({where:{authorId:{in:ids}}}); await fixtures.user.deleteMany({where:{id:{in:ids}}}); await fixtures.$disconnect(); await db.$disconnect(); }
});
