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
 p.screenshot(path="report.png")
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
 p.set_input_files('#load',{'name':'test.json','mimeType':'application/json','buffer':json.dumps(dict(model='fixture',scores=scores,version='consumer-1')).encode()})
 assert p.evaluate('report.percent')==55
 p.set_viewport_size({'width':390,'height':844})
 p.reload()
 assert p.evaluate('document.documentElement.scrollWidth')<=390
 p.locator('button.row').first.click()
 assert p.locator('#panel').is_visible()
 assert not errors,errors
 print('PASS')
