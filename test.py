from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as w:
 import os
 b=w.chromium.launch(executable_path=os.getenv('CHROME'))
 p=b.new_page(viewport={'width':1380,'height':940})
 p.set_default_timeout(2200)
 errors=[]
 p.on("pageerror",lambda e: errors.append(str(e)))
 p.goto(Path("public/index.html").resolve().as_uri())
 print(errors,p.evaluate("report.matrix"),p.evaluate("report.groups"))
 if os.getenv("ARTIFACTS"):
  artifacts=Path(os.environ["ARTIFACTS"])
  artifacts.mkdir(parents=True,exist_ok=True)
  p.screenshot(path=artifacts/"report.png")
 def save_run(name):
  if os.getenv("ARTIFACTS"):
   with p.expect_download() as dl:p.click("#export")
   dl.value.save_as(artifacts/name)
 save_run("baseline.json")
 assert p.evaluate("report.evidence.badRecall")=="66.7%"
 assert "阻止发布" in p.inner_text("#audit")
 print(p.evaluate('report.rows.map(x=>[x.id,x.ref.score,x.judge.score])'))
 assert p.evaluate('report.matrix')==[[9,2],[3,6]]
 assert p.evaluate('report.percent')==75
 assert p.locator('button.row').count()==20
 p.locator('button.row').first.click()
 for i in range(20):
  assert p.locator('#panel').is_visible()
  assert 'Judge' in p.inner_text('#content')
  if i<19:p.click('#next')
 p.click('#close')
 p.click('.pattern')
 assert p.locator('button.row').count()==2
 p.select_option('#mode',index=1)
 assert p.evaluate('report.percent')==90
 save_run("candidate.json")
 assert "待验证" in p.inner_text("#audit")
 assert p.evaluate('report.delta')=={'fixed':['CS01','CH01','SH01'],'regressed':[]}
 p.select_option('#mode',index=0)
 p.select_option('#scene',index=2)
 assert p.locator('button.row').count()==5
 p.select_option('#source',index=1)
 assert p.evaluate('report.percent') is None
 p.click('#review')
 assert 'Judge' not in p.inner_text('#panel')
 p.select_option('#score','2')
 p.fill('#reason','<b>test</b>')
 p.click('form .primary')
 p.click('#close')
 assert p.evaluate('report.n')==1 and p.evaluate('report.percent')==0
 p.reload()
 p.select_option('#source',index=1)
 assert p.evaluate('report.n')==1
 with p.expect_download() as dl:p.click('#export')
 assert json.load(open(dl.value.path()))['rows'][0]['ref']['reason']=='<b>test</b>'
 p.select_option('#source',index=0)
 p.click('#guide')
 scores=p.evaluate('Object.fromEntries(samples.map(s=>[s.id,{score:5,reason:"test"}]))')
 contract=p.evaluate('({rubric:data.rubric,criteria:data.criteria,inputs:data.samples.map(r=>r.slice(0,4))})')
 def dismiss(d):
  errors.append(d.message)
  d.dismiss()
 p.once('dialog',dismiss)
 with p.expect_event('dialog'):
  p.set_input_files('#load',{'name':'bad.json','mimeType':'application/json','buffer':b'{}'})
 assert '结果无效' in errors.pop()
 assert p.evaluate('external===null')
 p.set_input_files('#load',{'name':'test.json','mimeType':'application/json','buffer':json.dumps(dict(model='fixture',contract=contract,scores=scores,version='consumer-1')).encode()})
 p.locator('#panel').wait_for(state='hidden')
 assert p.evaluate('report.percent')==55
 p.set_viewport_size({'width':390,'height':844})
 p.reload()
 assert p.evaluate('document.documentElement.scrollWidth')<=390
 p.locator('button.row').first.click()
 assert p.locator('#panel').is_visible()
 p.goto('about:blank')
 p.goto(Path("public/index.html").resolve().as_uri()+'#blind')
 assert p.locator('#panel').is_visible()
 assert p.evaluate("document.getElementById('source').selectedIndex")==1
 assert not errors,errors
 print('PASS')
