from playwright.sync_api import sync_playwright
import http.server,threading,os
import pathlib
os.chdir(pathlib.Path(__file__).resolve().parents[1]/'public')
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
http.server.ThreadingHTTPServer.request_queue_size=64
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
 for w,h in [(375,812),(1280,800),(320,568)]:
  t=b.new_page(viewport=dict(width=w,height=h),service_workers='block',color_scheme='dark' if w==320 else 'light')
  t.set_default_timeout(15000)
  errors=[]
  t.on('pageerror',lambda e: errors.append(str(e)))
  t.goto('http://127.0.0.1:'+str(server.server_port)+'/')
  def click(n):t.get_by_role('button',name=n,exact=True).first.click()
  def replay():
   click('Settings')
   click('Take a tour')
   t.locator('#tour[open]').wait_for()
  click('Setup guide')
  for step in range(t.locator('.tour-jump option').count()-1):click('Next')
  click('Done')
  click('Create home')
  click('Continue to rooms')
  click('Create home')
  t.locator('#tour[open]').wait_for()
  titles=t.locator('.tour-jump option').all_text_contents()
  for term in ['floor plan','Skills']:
   assert sum(term in title for title in titles)==1
  for term in ['shop','chores','household']:
   assert any(term in title for title in titles),term
  for i in range(len(titles)-1):
   if i==1:
    click('Back')
    click('Next')
   assert t.locator('.tour-ring').is_visible(),(w,i)
   print(w,i,t.locator('#tour-title').inner_text(),t.locator('.tour-ring').is_visible())
   assert t.locator('.tour-card').evaluate('e=>e.scrollWidth<=e.clientWidth')
   click('Next')
  assert t.locator('.install-guide').is_visible()
  click('Done')
  t.reload()
  t.locator('#dashboard-add').wait_for()
  assert not t.locator('#tour').count()
  replay()
  click('Next')
  click('Skip tour')
  replay()
  t.keyboard.press('Escape')
  t.locator('#tour').wait_for(state='detached')
  assert not errors,errors
  t.close()
