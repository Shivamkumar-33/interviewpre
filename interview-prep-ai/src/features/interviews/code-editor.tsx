"use client";
import {useEffect,useRef,useState} from "react";
import type {editor} from "monaco-editor/editor/editor.api";
import {Button} from "@/components/ui/button";

type Props={language:string; original:string; value:string; onChange:(value:string)=>void};

export default function CodeEditor({language,original,value,onChange}:Props) {
  const host=useRef<HTMLDivElement>(null);
  const instance=useRef<editor.IStandaloneCodeEditor | null>(null);
  const latest=useRef({value,onChange});
  const [plain,setPlain]=useState(false);
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);

  useEffect(()=>{
    latest.current={value,onChange};
    if (instance.current && instance.current.getValue()!==value) instance.current.setValue(value);
  },[value,onChange]);

  useEffect(()=>{
    if (plain || failed) return;
    let disposed=false;
    async function initialize() {
      const [monaco]=await Promise.all([
        import("monaco-editor/editor/editor.api"),
        import("monaco-editor/basic-languages/monaco.contribution")
      ]);
      if (disposed || !host.current) return;
      const id=language.toLowerCase();
      const syntax=monaco.languages.getLanguages().find(l=>l.id===id || l.aliases?.some(a=>a.toLowerCase()===id))?.id;
      if (id==="pseudocode" && !monaco.languages.getLanguages().some(l=>l.id===id)) {
        monaco.languages.register({id});
        monaco.languages.setMonarchTokensProvider(id,{ignoreCase:true,tokenizer:{root:[
          [/\b(if|then|else|end|for|while|do|return|function|procedure|repeat|until|to|and|or)\b/,"keyword"],
          [/\d+/,"number"],[/\/\/.*$/,"comment"]
        ]}});
      }
      const ed=monaco.editor.create(host.current,{value:latest.current.value,language:syntax??id,
        ariaLabel:"Code answer",automaticLayout:true,lineNumbers:"on",minimap:{enabled:false},
        wordWrap:"on",scrollBeyondLastLine:false,tabSize:2});
      instance.current=ed;
      ed.onDidChangeModelContent(()=>latest.current.onChange(ed.getValue()));
      setReady(true);
    }
    initialize().catch(()=>{if (!disposed) setFailed(true);});
    return ()=>{disposed=true;instance.current?.dispose();instance.current=null;};
  },[language,plain,failed]);

  return <div className="min-w-0 space-y-2">
    <p>{language}</p>
    {!plain && !failed && <div ref={host} className="h-72 w-full min-w-0 overflow-hidden rounded border border-border"/>}
    {!ready && !plain && !failed && <p role="status">Loading code editor…</p>}
    {failed && <p role="status">Editor unavailable. Continue in the text field.</p>}
    {(plain || failed) && <textarea aria-label="Code answer" spellCheck={false} className="h-72 w-full rounded border border-border bg-surface p-3 font-mono" value={value} onChange={e=>onChange(e.target.value)}/>}
    <div className="flex flex-wrap gap-2">
      <Button onClick={()=>onChange(original)}>Reset to original code</Button>
      {!failed && <Button onClick={()=>{setReady(false);setPlain(!plain);}}>{plain?"Use code editor":"Use plain text"}</Button>}
    </div>
  </div>;
}
