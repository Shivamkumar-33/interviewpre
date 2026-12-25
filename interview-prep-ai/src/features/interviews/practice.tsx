"use client";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";

type Result={
  status:string;questionCount:number;progress:number;
  questions:{id:string;position:number;format:string;referenceAnswer?:string;content:string;code:string|null;options:string[]|null;kind:string;
    answers:{revision:number;status:string;content:string;evaluation:{overallScore:number;improvementSuggestions:string[];missingConcepts:string[]}|null}[]}[];
  score:number|null;completed:boolean;deadline:string|null;
};
export default function Practice({id,voice=false}:{id:string;voice?:boolean}) {
  const [result,setResult]=useState<Result>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [confirming,setConfirming]=useState(false);
  const url="/api/interviews/"+id+"/run";
  useEffect(()=>{
    const controller=new AbortController();
    fetch(url,{signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(setResult)
      .catch(()=>{if (!controller.signal.aborted) setError("Unable to load the interview.");});
    return ()=>controller.abort();
  },[url]);
  async function send(task:string,extra:object={}) {
    setBusy(true);
    setError("");
    try {
      const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task,...extra})});
      const data=await response.json();
      if (!response.ok) setError(data.error??"Unable to continue. Refresh and retry.");
      else {
        setResult(data);
        setConfirming(false);
      }
    } catch {setError("Connection interrupted. Refresh to check saved answers.");}
    finally {setBusy(false);}
  }
  function dictate(key:string) {
    type Recognition={start:()=>void;onresult:(e:{results:{transcript:string}[][]})=>void;onerror:()=>void};
    const browser=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
    const Speech=browser.SpeechRecognition??browser.webkitSpeechRecognition;
    if (!Speech) return setError("Speech recognition unavailable. Type your answer instead.");
    const recognition=new Speech();
    recognition.onresult=e=>setAnswers(a=>({...a,[key]:e.results[0][0].transcript}));
    recognition.onerror=()=>setError("Unable to transcribe. Type your answer instead.");
    recognition.start();
  }
  const current=result?.questions.find(q=>!q.answers.length || q.answers[0].status==="DRAFT");
  const active=result?.status==="IN_PROGRESS";
  const [expired,setExpired]=useState(false);
  useEffect(()=>{
    if (!result?.deadline) return;
    const timer=setTimeout(()=>setExpired(true),Math.max(0,Date.parse(result.deadline)-Date.now()));
    return ()=>clearTimeout(timer);
  },[result?.deadline]);
  const value=current ? answers[current.id]??current.answers[0]?.content??"" : "";
  const entry={id:current?.id,revision:current?.answers[0]?.revision??0};
  return <section className="space-y-5">
    <p role="status">{busy?"Saving?":error}</p>
    {error && <Button onClick={()=>location.reload()}>Reload saved session</Button>}
    {result && <div className="space-y-2">
      <p>{result.progress} of {result.questionCount} questions answered or skipped</p>
      <progress className="w-full" aria-label="Interview progress" value={result.progress} max={result.questionCount}/>
      {result.deadline && <p>Deadline {new Date(result.deadline).toLocaleString()}</p>}
    </div>}
    {active && current && !expired && <article className="space-y-3 rounded border border-border p-4">
      <h2 className="text-title-md">{current.position}. {current.content}</h2>
      {current.code && <pre className="overflow-auto">{current.code}</pre>}
      <fieldset disabled={busy} className="space-y-3">
        {current.options?.length ? current.options.map(option=><label key={option} className="block">
          <input type="radio" name={current.id} checked={value===option} onChange={()=>setAnswers({...answers,[current.id]:option})}/> {option}
        </label>):<textarea className={"w-full rounded border border-border bg-surface p-3 "+(current.code?"font-mono":"")}
          aria-label="Answer" maxLength={2000} value={value} onChange={e=>setAnswers({...answers,[current.id]:e.target.value})}/>}
        {voice && current.format==="DESCRIPTIVE" && <Button onClick={()=>dictate(current.id)}>Dictate</Button>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={!value.trim()} onClick={()=>send("submit",{answers:[{...entry,content:value}]})}>Submit answer</Button>
          <Button onClick={()=>send("draft",{...entry,content:value})}>Save draft</Button>
          <Button onClick={()=>send("skip",entry)}>Skip</Button>
        </div>
      </fieldset>
    </article>}
    {result && <fieldset disabled={busy} className="flex flex-wrap gap-3">
      {["DRAFT","CREATED"].includes(result.status) && <Button onClick={()=>send("start")}>Start interview</Button>}
      {active && !current && !expired && result.progress<result.questionCount && <>
        <Button onClick={()=>send("next")}>Next question</Button>
        {result.questions.at(-1)?.answers[0]?.status==="SUBMITTED" && <Button onClick={()=>send("follow",{id:result.questions.at(-1)?.id})}>Follow-up</Button>}
      </>}
      {active && (expired || result.progress===result.questionCount) && (confirming?
        <><p>Submit this interview? Answers will be locked.</p><Button onClick={()=>send("complete")}>Confirm submission</Button>
        <Button onClick={()=>setConfirming(false)}>Cancel</Button></>:<Button onClick={()=>setConfirming(true)}>Finish interview</Button>)}
      {["DRAFT","CREATED","IN_PROGRESS"].includes(result.status) && <Button onClick={()=>{if(confirm("Abandon this interview?")) void send("abandon")}}>Abandon</Button>}
      {["SUBMITTED","EVALUATING","FAILED"].includes(result.status) && <Button onClick={()=>send(result.status==="FAILED"?"retry":"evaluate")}>
        {result.status==="FAILED"?"Retry evaluation":result.status==="EVALUATING"?"Continue evaluation":"Evaluate answers"}
      </Button>}
      {result.status==="ABANDONED" && <p>Interview abandoned</p>}
    </fieldset>}
    {result?.completed && <>
      <h2>Results {result.score!==null && <span>{result.score}%</span>}</h2>
      {result.questions.map(q=><article key={q.id} className="space-y-2 rounded border border-border p-4">
        <h3>{q.position}. {q.content}</h3>
        {q.code && <pre className="overflow-auto">{q.code}</pre>}
        <p className="whitespace-pre-wrap">{q.answers[0]?.content || "Skipped"}</p>
        {q.answers[0]?.evaluation && <p>{q.answers[0].evaluation.overallScore}% ? {q.answers[0].evaluation.improvementSuggestions.join(" ")} {q.answers[0].evaluation.missingConcepts.join(", ")}</p>}
        <p>Reference answer {q.referenceAnswer}</p>
      </article>)}
    </>}
  </section>;
}
