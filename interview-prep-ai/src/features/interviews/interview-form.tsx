"use client";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { choices, configuration, counts, difficulties, durations, modes, sessions, sources, topicsFor, type Configuration } from "./config";

const initial: Configuration = {source:"AI_GENERATED",mode:"TECHNICAL",sessionMode:"PRACTICE",topic:"JavaScript",format:"Mixed",difficulty:"MEDIUM",questionCount:5,duration:null};
const label = (value: string | number) => typeof value === "string" && /^[A-Z_]+$/.test(value) && !["MCQ","SQL","DSA","DBMS"].includes(value)
  ? value.toLowerCase().replaceAll("_"," ") : String(value);

export default function InterviewForm({ draft, draftId = "", debugging=false }: { debugging?:boolean; draft?: Configuration; draftId?: string }) {
  const [data,setData] = useState<Configuration>(draft ?? {...initial,mode:debugging?"DEBUGGING":"TECHNICAL"});
  const [id,setId] = useState(draftId);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const request = useRef({key:"",payload:"",pending:false});
  async function save(event: FormEvent) {
    event.preventDefault();
    if (request.current.pending) return;
    const parsed = configuration.safeParse(data);
    if (!parsed.success) { setMessage(parsed.error.issues[0].message); return; }
    const payload = JSON.stringify(parsed.data);
    if (request.current.payload !== payload) request.current = {key:crypto.randomUUID(),payload,pending:false};
    request.current.pending = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(id ? "/api/interviews/"+id : "/api/interviews", {method:id?"PATCH":"POST",
        headers:{"Content-Type":"application/json","X-Interview-Draft":"true","Idempotency-Key":request.current.key},body:payload});
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "Unable to save your draft."); return; }
      setId(result.id);
      window.history.replaceState(null, "", "/interviews/new?draft=" + encodeURIComponent(result.id));
      setMessage("Draft saved. You can continue editing this configuration.");
    } catch { setMessage("Save could not be confirmed. Retry to recover your draft."); }
    finally { request.current.pending = false; setBusy(false); }
  }
  function field(key: keyof Configuration, title: string, options: readonly (number|string)[]) {
    return <label className="grid gap-2 text-label-lg">{title}
      <select className="min-h-11 w-full rounded border border-border bg-surface px-3 capitalize" value={data[key] ?? ""} onChange={event => {
        const value = event.target.value;
        setMessage("");
        setData(current => ({...current,[key]:key==="duration" || key==="questionCount" ? Number(value) : value,
          ...(key==="mode"?{format:"Mixed",topic:topicsFor(value as Configuration["mode"]).includes(current.topic)?current.topic:"JavaScript"}:{}),...(key==="sessionMode"?{duration:value==="PRACTICE"?null:30}:{})}));
      }}>{options.map(option => <option key={option} value={option}>{label(option)}</option>)}</select></label>;
  }
  return <div className="space-y-6"><h1 className="font-display text-headline-lg">{debugging?"Debugging Arena":"Configure interview"}</h1>
    <p className="text-on-surface-secondary">Save your configuration before starting an interview.</p>
    <form onSubmit={save} className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
      <Card className="p-5"><fieldset disabled={busy} className="grid gap-5 sm:grid-cols-2">
        {field("source","Question source",sources)}{field("mode","Interview mode",modes)}
        {field("sessionMode","Session mode",sessions)}{field("topic","Topic",topicsFor(data.mode))}
        {field("format","Question format",choices[data.mode])}{field("difficulty","Difficulty",difficulties)}
        {field("questionCount","Question count",counts)}{data.sessionMode==="MOCK_INTERVIEW" && field("duration","Duration (minutes)",durations)}
      </fieldset></Card>
      <Card className="space-y-4 p-5"><h2 className="text-title-md">Configuration summary</h2>
        <p className="text-body-md">{data.topic} · {label(data.mode)} · {label(data.source)} · {label(data.sessionMode)} · {data.format} · {label(data.difficulty)} · {data.questionCount} questions{data.duration && " · "+data.duration+" minutes"}</p>
        <Button type="submit" disabled={busy}>{busy?"Saving…":id?"Update draft":"Save draft"}</Button>
        {id && <a className="block underline" href={"/interviews/"+id}>Open saved interview</a>}
        <p role="status" className="text-body-md">{message}</p>
      </Card>
    </form></div>;
}
