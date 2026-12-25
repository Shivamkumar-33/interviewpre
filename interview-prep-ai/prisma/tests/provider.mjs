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
