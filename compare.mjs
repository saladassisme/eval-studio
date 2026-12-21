// Compare paired Eval Studio exports. No network and no reliance on saved totals.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {pathToFileURL} from 'node:url'

const requireThat = (ok, message) => { if (!ok) throw Error(message) }
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const good = x => x.score >= 4
const valid = x => Number.isInteger(x?.score) && x.score >= 1 && x.score <= 5 &&
  typeof x.reason === 'string' && x.reason.trim().length > 0
const rate = (a,b) => b ? a/b : null

function validate(run) {
  requireThat(['人工标注','AI 参考标注'].includes(run.source), 'unknown source')
  requireThat(typeof run.version==='string' && run.version.trim() && typeof run.judge==='string' && run.judge.trim(), 'missing run identity')
  requireThat(Array.isArray(run.rubric) && run.rubric.length===5 && run.rubric.every(x=>typeof x==='string'&&x.trim()),'bad rubric')
  requireThat(Array.isArray(run.rows) && run.rows.length>0,'empty report')
  const map = new Map()
  for (const r of run.rows) {
    requireThat([r.id,r.prompt,r.answer,r.scene,run.criteria?.[r.scene]].every(x=>typeof x==='string'&&x.trim()),'invalid sample')
    requireThat(!map.has(r.id), 'duplicate ID '+r.id)
    requireThat(valid(r.ref) && valid(r.judge), 'invalid score or reason '+r.id)
    map.set(r.id,r)
  }
  return map
}

function telemetry(rows){
  const traces=rows.map(r=>r.judge.trace)
  const valid=x=>Number.isFinite(x)&&x>=0
  const latencies=traces.map(t=>t?.latencyMs).filter(valid).sort((a,b)=>a-b)
  const total=k=>traces.every(t=>valid(t?.[k]))?traces.reduce((n,t)=>n+t[k],0):null
  return {measured:latencies.length,p95Ms:latencies.length===rows.length?latencies[Math.ceil(rows.length*.95)-1]:null,
    inputTokens:total('inputTokens'),outputTokens:total('outputTokens'),costUSD:total('costUSD')}
}

function summarize(rows) {
  let tp=0, tn=0, fp=0, fn=0
  for (const r of rows) {
    if (good(r.ref)) good(r.judge) ? tp++ : fn++
    else good(r.judge) ? fp++ : tn++
  }
  const n=rows.length, agreement=(tp+tn)/n
  const chance=((tp+fn)*(tp+fp)+(tn+fp)*(tn+fn))/(n*n)
  return {n,tp,tn,fp,fn,telemetry:telemetry(rows),agreement,kappa:rate(agreement-chance,1-chance),
    badRecall:rate(tn,tn+fp),badPrecision:rate(tn,tn+fn)}
}

export function compare(a,b) {
  const left=validate(a),right=validate(b)
  for(const field of ['version','source','criteria','rubric']) {
    requireThat(isDeepStrictEqual(a[field],b[field]),'changed '+field)
  }
  requireThat(left.size===right.size,'different coverage')
  const cases=[], evidence=[]
  const ids=[...left.keys()].sort()
  for(const id of ids) {
    const x=left.get(id),y=right.get(id)
    requireThat(y,'missing ID '+id)
    for(const field of ['scene','prompt','answer','ref']) {
      requireThat(isDeepStrictEqual(x[field],y[field]),'changed '+field+' '+id)
    }
    const ok = r => good(r.judge)===good(r.ref)
    const status = ok(x) ? (ok(y)?'stable':'regressed') : (ok(y)?'fixed':'unresolved')
    cases.push({id,scene:x.scene,status,reference:x.ref.score,baseline:x.judge.score,candidate:y.judge.score})
    evidence.push([id,x.scene,x.prompt,x.answer,x.ref.score,x.ref.reason])
  }
  const rows=ids.map(id=>right.get(id))
  const baseline=summarize([...left.values()]),candidate=summarize(rows)
  const slices=[...new Set(rows.map(r=>r.scene))].map(scene=>({
    scene,baseline:summarize([...left.values()].filter(r=>r.scene===scene)),
    candidate:summarize(rows.filter(r=>r.scene===scene))
  }))
  const count=s=>cases.filter(c=>c.status===s).length
  const fixed=count('fixed'),regressed=count('regressed')
  // Exact two-sided McNemar test conditional on discordant pairs.
  const m=fixed+regressed
  let logTerm=-m*Math.LN2, tail=Math.exp(logTerm)
  for(let i=1;i<=Math.min(fixed,regressed);i++){
    logTerm+=Math.log(m-i+1)-Math.log(i)
    tail+=Math.exp(logTerm)
  }
  const blockers=[]
  if([baseline,candidate].some(r=>r.telemetry.costUSD===null||r.telemetry.p95Ms===null)) blockers.push('MISSING_COST_OR_LATENCY')
  if(regressed) blockers.push('NEW_REGRESSION')
  if(candidate.fp) blockers.push('FALSE_ACCEPT')
  if(candidate.badRecall===null||candidate.badPrecision===null||!candidate.tp&&!candidate.fn) blockers.push('INSUFFICIENT_CLASS_COVERAGE')
  if(a.source!=='人工标注') blockers.push('AI_REFERENCE')
  if([a,b].some(r=>r.judge.startsWith('规则模拟'))) blockers.push('SIMULATED_JUDGE')
  blockers.push('INDEPENDENCE_AND_ORIGIN_UNVERIFIED','NO_APPROVED_RELEASE_POLICY')
  return {schema:1,version:a.version,source:a.source,
    contractSha256:hash([a.version,a.source,a.rubric,Object.entries(a.criteria).sort(),evidence]),
    runs:[a,b].map(r=>({judge:r.judge,sha256:hash(r)})),
    baseline,candidate,slices,fixed,regressed,exactP:Math.min(1,2*tail),cases,
    decision:regressed||candidate.fp?'BLOCK':'HOLD',blockers}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const paths=process.argv.slice(2)
    requireThat(paths.length===2,'Usage: node compare.mjs baseline.json candidate.json')
    const result=compare(...paths.map(path=>JSON.parse(readFileSync(path,'utf8'))))
    console.log(JSON.stringify(result,null,2))
    process.exitCode=result.decision==='BLOCK'?1:2
  } catch(error) { console.error(error.message); process.exitCode=3 }
}
