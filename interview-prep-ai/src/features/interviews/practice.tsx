"use client";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";

type Result={
  questions:{id:string;content:string;code:string|null;options:string[]|null;kind:string;
    answers:{content:string;evaluation:{overallScore:number;improvementSuggestions:string[];missingConcepts:string[]}|null}[]}[];
  score:number|null;state:string;completed:boolean;deadline:string|null;
};
export default function Practice({id,voice=false}:{id:string;voice?:boolean}) {
  const [result,setResult]=useState<Result>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [answers,setAnswers]=useState<Record<string,string>>({});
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
      else setResult(data);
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
  return <section className="space-y-5">
    <p role="status">{busy?"Working...":error}</p>
    {result?.deadline && <p>Deadline {new Date(result.deadline).toLocaleString()}</p>}
    {result?.questions.map((q,index)=>{
      const answer=q.answers[0];
      return <article key={q.id} className="space-y-3 rounded border border-border p-4">
        <h2 className="text-title-md">{index+1}. {q.content}</h2>
        {q.code && <pre className="overflow-auto">{q.code}</pre>}
        {answer ? <><p className="whitespace-pre-wrap">{answer.content}</p>
          {answer.evaluation?<p>{answer.evaluation.overallScore}% - {answer.evaluation.improvementSuggestions.join(" ")} {answer.evaluation.missingConcepts.join(", ")}</p>:<p>Evaluation pending</p>}
          {!result.completed && q.kind==="PRIMARY" && <Button disabled={busy} onClick={()=>send("follow",{id:q.id})}>Follow-up</Button>}
        </>:<fieldset disabled={busy}>
          {q.options?.length ? q.options.map(option=><label key={option} className="block"><input type="radio" name={q.id} checked={answers[q.id]===option} onChange={()=>setAnswers(a=>({...a,[q.id]:option}))}/> {option}</label>):
            <textarea className="w-full rounded border border-border bg-surface p-3" aria-label={"Answer "+(index+1)} maxLength={2000} value={answers[q.id]??""} onChange={e=>setAnswers(a=>({...a,[q.id]:e.target.value}))}/>}
          {voice && !q.options?.length && <Button onClick={()=>dictate(q.id)}>Dictate</Button>}
        </fieldset>}
      </article>;
    })}
    {result && !result.completed && <div className="flex flex-wrap gap-3">
      {!result.questions.length ? <Button disabled={busy} onClick={()=>send("start")}>Start interview</Button>:<>
        <Button disabled={busy || !result.questions.some(q=>!q.answers.length && answers[q.id]?.trim())} onClick={()=>send("submit",{answers:result.questions.filter(q=>!q.answers.length && answers[q.id]?.trim()).map(q=>({id:q.id,content:answers[q.id]}))})}>Submit answers</Button>
        {result.questions.some(q=>q.answers.length && !q.answers[0].evaluation) && <Button disabled={busy} onClick={()=>send("retry")}>Retry evaluation</Button>}
        {result.questions.every(q=>q.answers[0]?.evaluation) && <Button disabled={busy} onClick={()=>send("summary")}>Finish interview</Button>}
      </>}
    </div>}
    {result?.score!=null && <p>Average score {result.score}%</p>}
  </section>;
}
