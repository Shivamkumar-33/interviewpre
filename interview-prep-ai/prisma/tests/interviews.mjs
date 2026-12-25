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
  process.env.DATABASE_URL = url.href;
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
  const {interviewRequest, ownedDraft} = await import("../../src/features/interviews/service.ts");
  const {dashboardOverview} = await import("../../src/features/dashboard/queries.ts");
  const ids = [];
  const base = {source:"AI_GENERATED",mode:"TECHNICAL",sessionMode:"PRACTICE",topic:"SQL",format:"Mixed",difficulty:"MEDIUM",questionCount:5};
  const key = randomUUID();
  function call(method,body,id,requestKey=key) {
    return interviewRequest(new Request(process.env.APP_ORIGIN+"/api/interviews",{method,
      headers:{origin:process.env.APP_ORIGIN,"Idempotency-Key":requestKey},body:body && JSON.stringify(body)}),id);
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
    const {runInterview,worker}=await import("../../src/features/interviews/ai.ts");
    Object.assign(process.env,{AI_FAST_MODEL:randomUUID(),GROQ_API_KEY:"fixture",CRON_SECRET:"fixture",AI_RESERVE:"0"});
    const run=(id,task,extra={})=>runInterview(new Request(process.env.APP_ORIGIN,{method:"POST",headers:{origin:process.env.APP_ORIGIN},body:JSON.stringify({task,...extra})}),id);
    const create=async()=> (await (await call("POST",{...base,format:"Written answers"},undefined,randomUUID())).json()).id;
    let calls=0;
    let partial=true;
    globalThis.fetch=async (url,options)=>{
      assert.equal(new URL(url).hostname,"api.groq.com");
      calls++;
      const data=JSON.parse(JSON.parse(options.body).messages.at(-1).content);
      const items=data.batch ? data.batch.slice(0,partial?1:5).map(({id})=>({id,score:80,feedback:"Good",missing:[]})) :
        Array.from({length:data.count},(_,i)=>({content:"Question "+calls+"-"+i,referenceAnswer:"Answer"}));
      return Response.json({id:"test",model:"fixture",created:1,choices:[{index:0,message:{role:"assistant",content:JSON.stringify({items})},finish_reason:"stop"}],usage:{prompt_tokens:20,completion_tokens:30,total_tokens:50}});
    };
    const initialUsage=await db.aiUsage.aggregate({_sum:{reserved:true}});
    const id=await create();
    const starts=await Promise.all([run(id,"start"),run(id,"start")]);
    assert.ok(starts.some(r=>r.ok));
    const result=await (await run(id,"start")).json();
    assert.equal(result.questions.length,5);
    assert.equal(calls,2);
    assert.equal((await db.aiUsage.aggregate({_sum:{reserved:true}}))._sum.reserved,100+(initialUsage._sum.reserved??0));
    globalThis.fixtureAccount.user.id=ids[1];
    assert.equal((await run(id,"start")).status,404);
    const other=await create();
    assert.equal((await run(other,"start")).status,200);
    assert.equal(calls,2);
    globalThis.fixtureAccount.user.id=ids[0];
    const answers=result.questions.map(q=>({id:q.id,content:"Private response"}));
    const submitted=await (await run(id,"submit",{answers})).json();
    assert.equal(submitted.progress,1);
    partial=false;
    await db.aiOperation.updateMany({where:{task:"evaluate"},data:{state:"processing",lease:new Date(0)}});
    await worker(new Request(process.env.APP_ORIGIN,{headers:{authorization:"Bearer fixture"}}));
    assert.equal((await (await run(id,"submit",{answers})).json()).progress,5);
    assert.equal(calls,4);
    assert.equal((await (await run(id,"summary")).json()).score,80);
    process.env.AI_RPD=String(await db.aiUsage.count());
    assert.equal((await run(await create(),"start")).status,503);
    assert.equal(calls,4);
  } finally { await db.user.deleteMany({where:{id:{in:ids}}}); await db.$disconnect(); }
});
