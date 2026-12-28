"""Browser smoke test using the Chrome/ChromeDriver included in GitHub's runner."""
import json, os, shutil, subprocess, sys, time, urllib.request
from pathlib import Path

def request(method, url, value=None):
    data = None if value is None else json.dumps(value).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type':'application/json'}, method=method)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read()).get('value')

def wait_for(f, seconds=20, message='condition'):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        try:
            value=f()
            if value:return value
        except (OSError, ValueError): pass
        time.sleep(.25)
    raise RuntimeError('Timed out: '+message)

chrome=shutil.which('google-chrome') or shutil.which('chromium')
driver=shutil.which('chromedriver') or str(Path(os.environ.get('CHROMEWEBDRIVER','/usr/local/share/chromedriver-linux64'))/'chromedriver')
if not chrome or not Path(driver).exists(): raise RuntimeError('Chrome or ChromeDriver not found')
port=9515;base=f'http://127.0.0.1:{port}'
server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory','public'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
proc=subprocess.Popen([driver,f'--port={port}'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
session=None
try:
    wait_for(lambda:request('GET',base+'/status'),message='ChromeDriver startup')
    paths={'binary':chrome,'args':['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],'mobileEmulation':{'deviceMetrics':{'width':390,'height':844,'pixelRatio':2,'touch':True,'mobile':True}}}
    result=request('POST',base+'/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:chromeOptions':paths}}})
    session=base+'/session/'+result['sessionId']
    request('POST',session+'/url',{'url':'http://127.0.0.1:8765/'})
    def js(script):return request('POST',session+'/execute/sync',{'script':script,'args':[]})
    wait_for(lambda:js("return document.querySelector('#disc')?.dataset.rendered === 'yes'"),message='WebGL model')
    assert js('return document.documentElement.scrollWidth === innerWidth'), 'horizontal overflow'
    assert js("return document.querySelector('#particles').width > 0"), 'particles canvas'
    def click(css):
        e=request('POST',session+'/element',{'using':'css selector','value':css})
        eid=e['element-6066-11e4-a52e-4f735466cecf']
        request('POST',session+'/element/'+eid+'/click',{})
    click('#back')
    wait_for(lambda:js("return document.querySelector('#back').getAttribute('aria-pressed') === 'true'"),message='Back side')
    click('#front')
    wait_for(lambda:js("return document.querySelector('#front').getAttribute('aria-pressed') === 'true'"),message='Front side')
    click('#spin')
    assert js("return document.querySelector('#spin').getAttribute('aria-pressed') === 'true'")
    click('#reset')
    assert js("return document.querySelector('#spin').getAttribute('aria-pressed') === 'false'")
    print('PASS: mobile viewport, live WebGL, particles, front/back, spin/reset.')
finally:
    if session:
        try:request('DELETE',session)
        except Exception:pass
    proc.terminate();server.terminate()
