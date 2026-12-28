"""Walks every screen the way a person would. Run: python3 tests/screens.py"""
import http.server, threading, json, os, datetime as dt
from playwright.sync_api import sync_playwright, expect
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a): super().__init__(*a, directory='docs')
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/app/'; os.makedirs('/tmp/shots', exist_ok=True)
iso = lambda k: (dt.date.today() + dt.timedelta(k)).isoformat()
done = 0
def ok(c, what):
    global done; assert c, what; done += 1; print('ok', what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def page(**k):
        c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, **k); g = c.new_page(); g.errs = []
        g.on('pageerror', lambda e: g.errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and g.errs.append(m.text)); return g
    g = page(); g.goto(U); shot = lambda n: g.screenshot(path=f'/tmp/shots/{n}.png')
    do = lambda n, i=0: g.locator(f'[data-do={n}]').nth(i).click()
    save = lambda: g.locator('#sheet button.btn').first.click()
    shot('01-welcome'); do('person'); save(); ok('first name' in g.locator('.err').inner_text(), 'empty name is refused')
    g.fill('[name=name]', '<img src=x onerror=alert(1)>'); g.select_option('[name=home]', 'AE'); ok(g.input_value('[name=awayLimit]') == '180', 'UAE fills in 180 days')
    shot('02-you'); save(); expect(g.locator('#sheet h2')).to_have_text('Add a document')
    ok(g.locator('#view img').count() == 0, 'typed code is shown as text, not run')
    save(); ok('expiry' in g.locator('.err').inner_text(), 'missing expiry is refused')
    g.fill('[name=issued]', iso(-800)); g.fill('[name=expiry]', iso(2000)); save(); expect(g.locator('#sheet')).to_be_hidden()
    ok('clear to travel' in g.locator('h1').inner_text(), 'home says clear')
    do('trip'); g.select_option('[name=country]', 'FR'); g.fill('[name=from]', iso(30)); g.fill('[name=to]', iso(20)); save(); ok('before' in g.locator('.err').inner_text(), 'backwards dates are refused')
    g.fill('[name=to]', iso(43)); save(); ok(g.locator('.stamp').inner_text() == 'Good to go', 'good trip is stamped good'); shot('03-good')
    do('keep'); ok(g.locator('.list .tag.ok').count() == 1, 'trip is saved')
    do('trip'); g.select_option('[name=country]', 'ES'); g.fill('[name=from]', iso(60)); g.fill('[name=to]', iso(145)); save(); ok(g.locator('.stamp').inner_text() == 'Do not book yet', 'over-limit trip is stopped'); shot('04-stop')
    do('change'); ok(g.input_value('[name=country]') == 'ES', 'change keeps what was typed'); do('close')
    g.click('[data-tab=family]'); do('person', 1); ok('Plus' in g.locator('#sheet h2').inner_text(), 'second person opens Plus'); shot('05-plus')
    txt = g.locator('#sheet').inner_text(); ok('$9.99' in txt and '$3.99' in txt and 'Renews automatically' in txt and 'Restore' in txt, 'paywall shows price, renewal and restore')
    do('buy'); do('person', 1); g.fill('[name=name]', 'Sam'); save(); ok(g.locator('.card').count() == 2, 'family member added')
    g.reload(); ok(g.locator('.big').count() == 2, 'data survives a reload')
    g.click('[data-tab=more]'); shot('06-more')
    with g.expect_download() as d: do('report')
    t = open(d.value.path()).read(); ok('"France"' in t and '"14"' in t, 'travel record has the trip')
    with g.expect_download() as d: do('backup')
    bk = d.value.path(); do('wipe'); do('wipe'); ok('Can we all' in g.locator('h1').inner_text(), 'delete everything works')
    do('person'); g.fill('[name=name]', 'Z'); save(); do('close'); g.click('[data-tab=more]')
    g.set_input_files('#file', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"v":1}'}); expect(g.locator('#toast')).to_contain_text('not a Paperkin')
    g.set_input_files('#file', bk); expect(g.locator('#toast')).to_have_text('Backup restored'); ok(True, 'bad backup refused, good one restored')
    ok(not g.errs, f'no script errors {g.errs}')
    for dark in ('light', 'dark'):
        g = page(color_scheme=dark); g.goto(U + '?demo=1'); expect(g.locator('h1')).to_contain_text('to sort out')
        for t in ('home', 'trips', 'family', 'more'):
            g.click(f'[data-tab={t}]'); g.wait_for_timeout(80); g.screenshot(path=f'/tmp/shots/demo-{dark}-{t}.png')
            for w in (320, 390, 820):
                g.set_viewport_size({'width': w, 'height': 844}); ok(g.evaluate('document.documentElement.scrollWidth<=innerWidth'), f'{dark} {t} fits at {w}px')
            g.set_viewport_size({'width': 390, 'height': 844})
            small = g.evaluate("[...document.querySelectorAll('button,main label')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().height<44).map(e=>e.innerText)")
            ok(not small, f'{dark} {t} tap targets {small}')
        g.click('[data-tab=trips]'); g.locator('[data-do=see]').first.click(); g.wait_for_timeout(350); g.screenshot(path=f'/tmp/shots/demo-{dark}-result.png'); ok(not g.errs, f'{dark} no script errors {g.errs}')
    b.close()
print(done, 'checks passed')
