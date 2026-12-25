import test from "node:test";
import assert from "node:assert/strict";
import {APICallError} from "ai";
import {parseItems, validQuestion, retryDelay, grade} from "../../src/features/interviews/provider.ts";

test("reject malformed responses and independently validate items",()=>{
  assert.deepEqual(parseItems("bad"),[]);
  const items=parseItems('{"items":[{"content":"Q","referenceAnswer":"A"},{}]}');
  assert.equal(items.filter(item=>validQuestion(item,"DESCRIPTIVE")).length,1);
  assert.equal(validQuestion(items[0],"MCQ"),undefined);
  assert.equal(grade.safeParse({score:101}).success,false);
});
test("provider retry policy",()=>{
  const error=(statusCode,responseBody="")=>new APICallError({message:"fixture",url:"https://example.test",requestBodyValues:{},statusCode,responseBody,responseHeaders:{"retry-after":"2"}});
  assert.equal(retryDelay(error(429),0),2000);
  assert.equal(retryDelay(error(429,"daily quota"),0),null);
  assert.equal(retryDelay(error(401),0),null);
  assert.ok(retryDelay(new DOMException("timeout","TimeoutError"),2)>=1200);
});

test("debugging questions require complete private grading material and exact output",async()=>{
  const {outputMatches,technicalGrade}=await import("../../src/features/interviews/provider.ts");
  const item={content:"Sum two numbers",code:"return a-b",language:"python",referenceAnswer:"return a+b",
    explanation:"Subtraction changes the result.",metadata:{expectedBehavior:"Return the sum",criteria:["Handle negative integers"]}};
  for(const format of ["PSEUDOCODE_FIX","CODE_COMPLETION","CODE_DEBUGGING","OUTPUT_PREDICTION"]) {
    const complete={...item,correctAnswer:"  4"};
    assert.ok(validQuestion(complete,format));
    for(const field of ["metadata","language","code","explanation","referenceAnswer"]) assert.equal(validQuestion({...complete,[field]:undefined},format),undefined);
  }
  assert.equal(validQuestion(item,"OUTPUT_PREDICTION"),undefined);
  assert.equal(outputMatches(" x\r\ny"," x\ny"),true);
  assert.equal(outputMatches("x"," x"),false);
  assert.equal(outputMatches("X","x"),false);
  assert.equal(technicalGrade.safeParse({id:crypto.randomUUID(),score:100,feedback:"Passed"}).success,false);
});
