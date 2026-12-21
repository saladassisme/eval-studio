import test from 'node:test'
import assert from 'node:assert/strict'
import {compare} from './compare.mjs'
import {run} from './judge.mjs'

function fixture(values){
 return {version:'test',source:'AI 参考标注',judge:'规则模拟',rubric:['1','2','3','4','5'],criteria:{chat:'respond'},
  rows:values.map((score,i)=>({id:String(i),prompt:'hello',answer:'hi',scene:'chat',
   ref:{score:i%2?2:5,reason:'ref'},judge:{score,reason:'mock'}}))}
}
test('higher agreement cannot hide new false accepts',()=>{
 const a=fixture([2,2,2,2]),b=fixture([5,5,5,2])
 b.rows.reverse()
 const result=compare(a,b)
 assert.equal(result.fixed,2)
 assert.equal(result.regressed,1)
 assert.equal(result.candidate.agreement,.75)
 assert.equal(result.decision,'BLOCK')
})
test('paired significance, not a release even with perfect agreement',()=>{
 const r=compare(fixture([2,5,2,2]),fixture([5,2,5,2]))
 assert.ok(Math.abs(r.exactP-.25)<1e-10)
 assert.equal(r.decision,'HOLD')
 assert.equal(r.candidate.kappa,1)
 assert.equal(compare(fixture([5]),fixture([5])).candidate.kappa,null)
})
for(const [name,change] of Object.entries({
 duplicate:r=>r.rows.push(r.rows[0]),missing:r=>r.rows.pop(),prompt:r=>r.rows[0].prompt='changed',
 score:r=>r.rows[0].judge.score=6,source:r=>r.source='人工标注',reason:r=>r.rows[1].ref.reason='edited',
 rubric:r=>r.rubric[0]='changed',criteria:r=>r.criteria.chat='edited',empty:r=>r.rows=[]
}))test('reject '+name,()=>{
 const b=fixture([5,2]);change(b)
 assert.throws(()=>compare(fixture([5,2]),b))
})
const env={JUDGE_MODEL:'test',JUDGE_KEY:'dummy',JUDGE_URL:'https://example.invalid/test'}
const success=()=>Response.json({choices:[{message:{content:'{"score":4,"reason":"ok"}'}}]})
test('bounded retry, no reference leakage or invented usage',async()=>{
 let calls=0
 const result=await run({...env,JUDGE_RETRIES:'1'},async(_,req)=>{
  const input=JSON.parse(JSON.parse(req.body).messages[1].content)
  assert.deepEqual(Object.keys(input),['scene','prompt','answer'])
  return calls++===0?new Response(null,{status:429}):success()
 },async()=>{})
 assert.equal(calls,21)
 assert.equal(Object.keys(result.scores).length,20)
 assert.deepEqual(result.scores.CS01.trace.statuses,[429,200])
 assert.equal(result.scores.CS01.trace.inputTokens,null)
 assert.ok(!JSON.stringify(result).includes(env.JUDGE_KEY))
})
test('no retry by default and no silent simulation',async()=>{
 let calls=0
 await assert.rejects(run(env,async()=>{calls++;return new Response(null,{status:503})}),/503/)
 assert.equal(calls,1)
 await assert.rejects(run(env,async()=>Response.json({})),/invalid JSON/)
 await assert.rejects(run({...env,JUDGE_URL:'http://example.invalid'}),/HTTPS/)
})
test('missing telemetry stays unknown, zero is valid',()=>{
 const a=fixture([5,2]), b=fixture([5,2])
 b.rows.forEach((r,i)=>r.judge.trace={latencyMs:10+i,costUSD:0})
 const {baseline,candidate}=compare(a,b)
 assert.equal(baseline.telemetry.costUSD,null)
 assert.equal(candidate.telemetry.costUSD,0)
 assert.equal(candidate.telemetry.p95Ms,11)
})
