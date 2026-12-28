"""Makes the App Store screenshots (1320 x 2868) from the running app."""
import http.server, threading, base64, os, re
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a): super().__init__(*a, directory='docs')
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
OUT = 'store/screenshots'; os.makedirs(OUT, exist_ok=True)
def result(i): return lambda g: (g.click('[data-tab=trips]'), g.locator('[data-do=see]').nth(i).click())
def scroll(g): g.evaluate("document.querySelector('#sheet').scrollTop=document.querySelectorAll('#sheet .card')[2].offsetTop-90")
def app_more(g):
    # The browser cannot send reminders, so show this row as the iPhone app does.
    g.click('[data-tab=more]')
    g.evaluate("const r=document.querySelector('#rem');r.disabled=false;r.checked=true;r.closest('label').querySelector('.soft').textContent='Sent by this iPhone, even offline'")
S = [('1-check', 'Can we all<br>take this trip?', result(0)),
     ('2-reason', 'See exactly what<br>needs fixing', lambda g: (result(0)(g), g.wait_for_timeout(100), scroll(g))),
     ('3-home', 'Schengen days,<br>counted for you', lambda g: None),
     ('4-family', 'Every passport,<br>visa and permit', lambda g: g.click('[data-tab=family]')),
     ('5-private', 'It all stays<br>on your phone', app_more)]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for name, cap, go in S:
        g = b.new_page(viewport={'width': 400, 'height': 800}, device_scale_factor=3)
        g.goto(f'http://127.0.0.1:{srv.server_port}/app/?demo=1'); g.wait_for_selector('h1')
        g.add_style_tag(content='#demo{display:none!important}main{padding-top:44px}.stamp{animation:none!important}')
        go(g); g.wait_for_timeout(250); png = g.screenshot(); open(f'/tmp/raw-{name}.png', 'wb').write(png)
        c = b.new_page(viewport={'width': 440, 'height': 956}, device_scale_factor=3)
        c.set_content(f'''<style>body{{margin:0;background:#1d3461;color:#fff;font:700 42px/1.08 -apple-system,Inter,"Segoe UI",Roboto,sans-serif;letter-spacing:-.025em;text-align:center;height:956px;overflow:hidden}}
        h1{{font:inherit;margin:58px 0 38px}}img{{width:372px;border-radius:46px 46px 0 0;border:9px solid #0c1626;border-bottom:0;display:block;margin:auto;background:#eef1f5}}</style><h1>{cap}</h1><img src="data:image/png;base64,{base64.b64encode(png).decode()}">''')
        c.wait_for_timeout(150); c.screenshot(path=f'{OUT}/{name}.png')
