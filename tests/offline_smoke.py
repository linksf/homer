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
 t=b.new_page(viewport=dict(width=375,height=812))
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(15000)
 url='http://127.0.0.1:'+str(server.server_port)+'/'
 t.add_init_script("""if(!localStorage.getItem('homer.record.v1.guest'))localStorage.setItem('homer.record.v1.guest',JSON.stringify({record:{property:'Test',home:{rooms:[],floors:1,basement:false},rows:{schedule:[['Service heater','','','','','2020-01-01']]},selected:['schedule']},revision:0,pending:false}))""")
 t.goto(url)
 t.locator('#reminders').wait_for()
 t.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 t.context.set_offline(True)
 t.reload()
 t.locator('#offline-note').wait_for()
 t.locator('#reminders').click()
 assert 'Service heater' in t.locator('#picker').inner_text()
 t.locator('#dismiss').click()
 t.locator('#dashboard-safety').click()
 def click(name):t.get_by_role('button',name=name,exact=True).first.click()
 click('Add device')
 t.get_by_label('Exact location').fill('Test hall')
 t.get_by_label('First or next due').fill('2021-01-01')
 click('Save')
 t.reload()
 t.locator('#reminders').wait_for()
 assert t.locator('#reminders span').inner_text()=='2'
 t.locator('#settings').click()
 with t.expect_download():t.locator('#save').click()
 t.context.set_offline(False)
 t.locator('#offline-note').wait_for(state='hidden')
 t.goto(url+'#reminders')
 t.reload()
 t.locator('#sheet[open]').wait_for()
 assert 'Test hall' in t.locator('#picker').inner_text()
 assert not errors,errors
 print('Offline reload, edits, badge, export, reconnection and reminder link passed')
