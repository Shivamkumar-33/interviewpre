import assert from "node:assert/strict";
import test from "node:test";
import {startDictation} from "../../src/features/interviews/dictation.ts";

test("dictation preserves final text, replaces interim text and releases the microphone",()=>{
  const engines=[];
  let preview="",status="",ends=0;
  const text=[];
  class Recognition {
    constructor(){engines.push(this);}
    start(){}
    stop(){this.onend();}
    abort(){this.aborted=true;}
  }
  const args=[v=>text.push(v),v=>preview=v,v=>status=v,()=>ends++];
  assert.equal(startDictation({},...args),undefined);
  assert.match(status,/unavailable/);
  const session=startDictation({webkitSpeechRecognition:Recognition},...args);
  const [engine]=engines;
  const result=(transcript,isFinal)=>({0:{transcript},isFinal});
  engine.onresult({resultIndex:0,results:[result("SQL",false)]});
  assert.equal(preview,"SQL");
  const results=[result("SQL indexes",true),result("help",false)];
  engine.onresult({resultIndex:0,results});
  engine.onresult({resultIndex:0,results});
  assert.deepEqual(text,["SQL indexes"]);
  assert.equal(preview,"help");
  engine.onerror({error:"not-allowed"});
  assert.match(status,/denied/);
  session.stop();
  assert.equal(ends,1);
  assert.equal(preview,"");
  session.dispose();
  assert.equal(engine.aborted,true);
  assert.equal(engine.onresult,null);
});

