type SpeechResult={isFinal:boolean;0:{transcript:string}};
type Recognition={
  continuous:boolean;interimResults:boolean;
  onresult:((e:{resultIndex:number;results:ArrayLike<SpeechResult>})=>void)|null;
  onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;
  start():void;stop():void;abort():void;
};
export type SpeechBrowser={SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};

export function startDictation(browser:SpeechBrowser, append:(text:string)=>void, interim:(text:string)=>void,
  status:(message:string)=>void, ended:()=>void) {
  const Speech=browser.SpeechRecognition??browser.webkitSpeechRecognition;
  if (!Speech) {status("Speech recognition is unavailable in this browser. Type your answer below.");return;}
  const recognition=new Speech();
  recognition.continuous=true;
  recognition.interimResults=true;
  let committed=0;
  recognition.onresult=event=>{
    const preview=[];
    for (let i=Math.max(committed,event.resultIndex);i<event.results.length;i++) {
      const result=event.results[i];
      if (result.isFinal) {append(result[0].transcript.trim());committed=i+1;}
    }
    for(let i=committed;i<event.results.length;i++) preview.push(event.results[i][0].transcript);
    interim(preview.join(" "));
  };
  recognition.onerror=e=>status(["not-allowed","service-not-allowed"].includes(e.error)
    ?"Microphone access denied. Type your answer or allow microphone access in browser settings."
    :"Speech recognition was interrupted. Type your answer or try again.");
  recognition.onend=()=>{interim("");ended();};
  try {recognition.start();}
  catch {status("Microphone could not start. Type your answer or try again.");return;}
  return {stop:()=>recognition.stop(),dispose:()=>{
    recognition.onresult=null;recognition.onerror=null;recognition.onend=null;recognition.abort();
  }};
}
