"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import CodeEditor from "./code-editor";
import {Button} from "@/components/ui/button";

import {startDictation,type SpeechBrowser} from "./dictation";

function VoiceInput({append,onActive}:{append:(text:string)=>void;onActive:(active:boolean)=>void}) {
  const active=useRef<ReturnType<typeof startDictation>>(undefined);
  const [listening,setListening]=useState(false);
  const [message,setMessage]=useState("");
  const [interim,setInterim]=useState("");
  useEffect(()=>()=>{active.current?.dispose();onActive(false);},[onActive]);
  function start() {
    setMessage("");
    active.current=startDictation(window as SpeechBrowser,append,setInterim,setMessage,()=>{
      active.current=undefined;setListening(false);onActive(false);
    });
    setListening(Boolean(active.current));onActive(Boolean(active.current));
  }
  return <div className="space-y-2">
    <p>Type below or dictate. Availability and speech processing depend on your browser. Starting dictation requests microphone access. This app saves the transcript only.</p>
    <Button onClick={listening?()=>active.current?.stop():start}>{listening?"Stop dictation":"Start dictation"}</Button>
    <p role="status">{message || (listening?"Microphone active. Listening?":"")}</p>
    {interim && <p>Interim transcript: {interim}</p>}
  </div>;
}
type Result={
  mode:string;status:string;questionCount:number;progress:number;
  questions:{id:string;position:number;format:string;language:string|null;expectedBehavior?:string;explanation?:string;referenceAnswer?:string;correctAnswer?:string;content:string;code:string|null;options:string[]|null;kind:string;
    answers:{revision:number;status:string;content:string;evaluation:{aiModel:string;sampleAnswer:string;weaknesses:string[];practiceTopics:string[];overallScore:number;strengths:string[];improvementSuggestions:string[];missingConcepts:string[]}|null}[]}[];
  score:number|null;elapsedSeconds:number|null;completed:boolean;deadline:string|null;
};
export default function Practice({id,voice=false}:{id:string;voice?:boolean}) {
  const [result,setResult]=useState<Result>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [dictating,setDictating]=useState(false);
  const [confirming,setConfirming]=useState(false);
  const url="/api/interviews/"+id+"/run";
  useEffect(()=>{
    const controller=new AbortController();
    fetch(url,{signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(setResult)
      .catch(()=>{if (!controller.signal.aborted) setError("Unable to load the interview.");});
    return ()=>controller.abort();
  },[url]);
  const pending=useRef(false);
  const send=useCallback(async (task:string,extra:object={})=>{
    if (pending.current) return;
    pending.current=true;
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
    finally {pending.current=false;setBusy(false);}
  },[url]);
  const current=result?.questions.find(q=>!q.answers.length || q.answers[0].status==="DRAFT");
  const active=result?.status==="IN_PROGRESS";
  const [expired,setExpired]=useState(false);
  useEffect(()=>{
    if (!result?.deadline) return;
    const timer=setTimeout(()=>setExpired(true),Math.max(0,Date.parse(result.deadline)-Date.now()));
    return ()=>clearTimeout(timer);
  },[result?.deadline]);
  const editing=result?.mode==="DEBUGGING" && current?.format!=="OUTPUT_PREDICTION";
  const starter=editing ? current?.code??"" : "";
  const value=current ? answers[current.id]??current.answers[0]?.content??starter : "";
  const entry={id:current?.id,revision:current?.answers[0]?.revision??0};
  const questionId=current?.id;
  const revision=entry.revision;
  const saved=current?.answers[0]?.content??starter;
  useEffect(()=>{
    if (!active || expired || busy || error || !questionId || current?.format==="MCQ" || value===saved || value.length>2000) return;
    const timer=setTimeout(()=>void send("draft",{id:questionId,revision,content:value}),750);
    return ()=>clearTimeout(timer);
  },[active,expired,busy,error,questionId,current?.format,value,saved,revision,send]);
  const attempted=result?.questions.flatMap(q=>q.answers.filter(a=>a.status==="SUBMITTED"))??[];
  const exact=attempted.filter(a=>a.evaluation?.aiModel==="local");
  const correct=exact.filter(a=>a.evaluation?.overallScore===100).length;
  return <section className="space-y-5">
    <p role="status">{busy?"Working?":error || (active && current?.answers[0]?.status==="DRAFT" && value===saved?"Draft saved":"")}</p>
    {error && <Button onClick={()=>location.reload()}>Reload saved session</Button>}
    {result && <div className="space-y-2">
      <p>{result.progress} of {result.questionCount} questions answered or skipped</p>
      <progress className="w-full" aria-label="Interview progress" value={result.progress} max={result.questionCount}/>
      {result.deadline && <p>Deadline {new Date(result.deadline).toLocaleString()}</p>}
    </div>}
    {active && current && !expired && <article className="min-w-0 space-y-3 rounded border border-border p-4">
      <h2 className="text-title-md">{current.position}. {current.content}</h2>
      {result.mode==="DEBUGGING" && <p className="capitalize">{current.format.toLowerCase().replaceAll("_"," ")}</p>}
      {current.expectedBehavior && current.expectedBehavior!==current.content && <p>{current.expectedBehavior}</p>}
      {current.code && !editing && <pre className="overflow-auto">{current.code}</pre>}
      <fieldset className="min-w-0 space-y-3"><legend>Your answer</legend>
        {current.options?.length ? current.options.map(option=><label key={option} className="block">
          <input type="radio" name={current.id} checked={value===option} onChange={()=>setAnswers({...answers,[current.id]:option})}/> {option}
        </label>):editing?<CodeEditor key={current.id} language={current.language??"plaintext"} original={starter} value={value} onChange={text=>setAnswers(previous=>({...previous,[current.id]:text}))}/>:<textarea className={"w-full rounded border border-border bg-surface p-3 "+(current.code?"font-mono":"")}
          aria-label="Answer" aria-describedby="answer-length" maxLength={2000} value={value} onChange={e=>setAnswers({...answers,[current.id]:e.target.value})}/>}
        {!current.options && <p id="answer-length">{value.length} / 2000 characters. Enter at least one non-space character.</p>}
        {voice && current.format==="DESCRIPTIVE" && <VoiceInput key={current.id} onActive={setDictating} append={text=>setAnswers(previous=>({
          ...previous,[current.id]:[previous[current.id]??saved,text].filter(Boolean).join(" ")
        }))}/>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || dictating || !value.trim() || value.length>2000} onClick={()=>send("submit",{answers:[{...entry,content:value}]})}>Submit answer</Button>
          <Button disabled={busy || value.length>2000} onClick={()=>send("draft",{...entry,content:value})}>Save draft</Button>
          <Button disabled={busy} onClick={()=>send("skip",entry)}>Skip</Button>
        </div>
      </fieldset>
    </article>}
    {result && <fieldset disabled={busy} className="flex flex-wrap gap-3">
      {["DRAFT","CREATED"].includes(result.status) && <Button onClick={()=>send("start")}>Start interview</Button>}
      {active && !current && !expired && result.progress<result.questionCount && <>
        <Button onClick={()=>send("next")}>Next question</Button>
        {result.mode!=="TECHNICAL" && result.questions.at(-1)?.answers[0]?.status==="SUBMITTED" && <Button onClick={()=>send("follow",{id:result.questions.at(-1)?.id})}>Follow-up</Button>}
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
      <p>{attempted.length} attempted ? {result.questionCount-attempted.length} skipped ? {correct} correct ? {exact.length-correct} incorrect (deterministic questions)</p>
      <p>Duration {result.elapsedSeconds === null ? "unavailable" : Math.floor(result.elapsedSeconds/60)+"m "+result.elapsedSeconds%60+"s"}</p>
      {result.questions.map(q=><article key={q.id} className="space-y-2 rounded border border-border p-4">
        <h3>{q.position}. {q.content}</h3>
        {q.code && <pre className="overflow-auto">{q.code}</pre>}
        <p className="whitespace-pre-wrap">{q.answers[0]?.status==="SUBMITTED" ? q.answers[0].content : "Skipped"}</p>
        {q.answers[0]?.evaluation && <div>
          <p>{q.answers[0].evaluation.aiModel==="local"?"Deterministic":"AI-assessed"} ? {q.answers[0].evaluation.overallScore}%</p>
          {!!q.answers[0].evaluation.strengths.length && <p>Demonstrated understanding: {q.answers[0].evaluation.strengths.join(", ")}</p>}
          {!!q.answers[0].evaluation.missingConcepts.length && <p>Missing concepts: {q.answers[0].evaluation.missingConcepts.join(", ")}</p>}
          <p>{q.answers[0].evaluation.improvementSuggestions.join(" ")}</p>
          {!!q.answers[0].evaluation.weaknesses.length && <p>Weaknesses ? {q.answers[0].evaluation.weaknesses.join(", ")}</p>}
          {!!q.answers[0].evaluation.practiceTopics.length && <p>Practice topics ? {q.answers[0].evaluation.practiceTopics.join(", ")}</p>}
          {q.answers[0].evaluation.aiModel!=="local" && q.answers[0].evaluation.sampleAnswer && <p className="whitespace-pre-wrap">Improved answer ? {q.answers[0].evaluation.sampleAnswer}</p>}
        </div>}
        {q.format==="MCQ" && <p>Correct option: {q.correctAnswer}</p>}
        {q.format==="OUTPUT_PREDICTION" && <pre className="overflow-auto">Expected output{String.fromCharCode(10)}{q.correctAnswer}</pre>}
        <p className="whitespace-pre-wrap">Reference answer {q.referenceAnswer}</p>
        {q.explanation && <p>{q.explanation}</p>}
      </article>)}
    </>}
  </section>;
}
