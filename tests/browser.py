"""Run after scripts/build.py with Python Playwright and its Chromium installed."""
import os,http.server,threading,tempfile,pathlib,functools
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Files(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Files,directory=str(root/'docs')))
threading.Thread(target=server.serve_forever,daemon=True).start()
site='http://127.0.0.1:%d/'%server.server_port
with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
    ext=str(root/'dist/Chromium')
    if os.getenv("TEST_BRIDGE"):
        import json
        hosts=pathlib.Path(d)/"NativeMessagingHosts"
        hosts.mkdir()
        app="io.github.fire17.hushskip"
        (hosts/(app+".json")).write_text(json.dumps(dict(name=app,description="HushSkip test",path=os.environ["TEST_BRIDGE"],type="stdio",allowed_origins=["chrome-extension://ncldmaegfeddfooaokngeemahhcbjfnn/"])))
    ctx=p.chromium.launch_persistent_context(d,executable_path=os.getenv("CHROME_BIN"),headless=True,channel="chromium",args=['--disable-extensions-except='+ext,'--load-extension='+ext])
    worker=(ctx.service_workers or [ctx.wait_for_event("serviceworker")])[0]
    print(worker.url,flush=True)
    page=ctx.pages[0];errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(6000)
    page.goto(site+'test.html?installed&he');page.bring_to_front()
    print('focus',page.evaluate('document.hasFocus()'),flush=True)
    page.locator('#run').click()
    page.wait_for_function('!document.querySelector("#run").disabled')
    print(page.locator('ol').inner_text(),page.locator('#result').text_content(),errors,flush=True)
    assert page.locator('#result').get_attribute('data-ok')=='true'
    print('native',worker.evaluate("chrome.storage.local.get(null)"),flush=True)
    page.evaluate('''() => {
      document.body.innerHTML='<div class="html5-video-player"><video width="320" height="180" loop src="sample.webm"></video><button id="button">Skip intro</button></div><button id="outside">Skip Ad</button>';
      window.v=document.querySelector("video");window.r=v.parentElement;window.b=document.querySelector("#button");window.count=0;
      document.addEventListener("click",()=>count++);
      v.volume=.42;
    }''')
    def verify(condition):
        page.wait_for_function(condition,polling=60)
        print('PASS',condition,flush=True)
    def act(js):
        page.evaluate('()=>{'+js+'}')
        page.wait_for_timeout(100)
    act('r.classList.add("ad-showing")')
    verify('v.muted && count===0')
    act('b.disabled=true;b.innerText="Skip Ad"')
    verify('v.muted&&count===0')
    act('b.hidden=true;b.disabled=false')
    verify('count===0')
    act('b.hidden=false;b.setAttribute("aria-disabled","true")')
    verify('count===0')
    act('b.removeAttribute("aria-disabled")')
    verify('count===1')
    act('b.hidden=true;r.classList.remove("ad-showing")')
    verify('!v.muted && v.volume===.42')
    act('v.muted=true;r.classList.add("ad-showing")')
    act('r.classList.remove("ad-showing")')
    verify('v.muted')
    act('v.muted=false;r.classList.add("ad-showing");b.innerText="Learn more";b.hidden=false')
    verify('v.muted && count===1')
    act('v.muted=false')
    verify('!v.muted')
    act('r.classList.remove("ad-showing")')
    act('r.dataset.adState="starting"')
    verify('v.muted')
    worker.evaluate('chrome.storage.local.set({enabled:false})')
    verify('!v.muted')
    worker.evaluate('chrome.storage.local.set({enabled:true})')
    verify('v.muted')
    session=ctx.new_cdp_session(page)
    session.send("Emulation.setFocusEmulationEnabled",{"enabled":False})
    tab=ctx.new_page();tab.bring_to_front()
    print("background",page.evaluate("[document.hidden,document.hasFocus(),v.muted]"),flush=True)
    verify('!v.muted')
    page.bring_to_front()
    verify('v.muted')
    act('delete r.dataset.adState;b.innerText="Skip intro"')
    verify('!v.muted && count===1')
    act('b.innerText="דלג על הפרסומת"')
    verify('v.muted && count===2')
    act('v.remove()')
    verify('!v.muted')
    assert not errors,errors
    ctx.close()
    context=p.chromium.launch(headless=True,executable_path=os.getenv("CHROME_BIN"))
    page=context.new_page();page.goto(site+'test.html')
    page.locator('#run').click();page.wait_for_function('!document.querySelector("#run").disabled')
    assert page.locator('#result').get_attribute('data-ok')=='true'
    print('PASS standalone demo',flush=True)
    context.close()
server.shutdown()
