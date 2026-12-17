"""End-to-end check against a locally running copy (npm run build && npm start).
Uses throwaway test sign-ins made here; nothing real. Run: python3 tests/e2e.py http://localhost:3111
Needs ADMIN_PASSCODE in the environment (the local .env.local value)."""
import json, os, sys, pathlib
from playwright.sync_api import sync_playwright

base = sys.argv[1]; admin = os.environ['ADMIN_PASSCODE']; fails = []
def ok(cond, what):
    print(('pass  ' if cond else 'FAIL  ') + what)
    if not cond: fails.append(what)

OVER = """()=>{const out=[];document.querySelectorAll('#stage *').forEach(e=>{const cs=getComputedStyle(e);if(e.scrollHeight>e.clientHeight+2&&(cs.overflowY==='auto'||cs.overflowY==='hidden'||cs.overflowY==='scroll')&&e.clientHeight>0)out.push((e.innerText||'').slice(0,40)+' | over by '+(e.scrollHeight-e.clientHeight));});const r=document.querySelector('#stage').firstElementChild;if(r&&r.scrollHeight>812)out.push('ROOT over '+(r.scrollHeight-810));return out;}"""
MARIA = {'age':'58','sex':'f','bmi':'31.0','fat':'52.4','pct':'95','almi':'5.1','almiPct':'6','fatMass':'95.4','leanMass':'82.0','weight':'183','android':'55.0','gynoid':'52.0','vat':'1450'}

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':1440,'height':810}); ctx.add_init_script("window.__printed=0;window.print=function(){window.__printed++;};"); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '/'); ok(pg.url.endswith('/login'), 'signed-out visitor is sent to sign-in')

    # physicians' page: wrong then right passcode, add two technicians
    pg.goto(base + '/admin'); pg.fill('input[type=password]', 'wrong-passcode-here'); pg.click('button[type=submit]')
    pg.wait_for_selector('.msg:not(:empty)'); ok('does not match' in pg.inner_text('.msg'), 'admin page refuses a wrong passcode')
    pg.fill('input[type=password]', admin); pg.click('button[type=submit]'); pg.wait_for_selector('table')
    for name, code in (('Test Tech', 'test-code-1'), ('Lock Test', 'test-code-2')):
        pg.fill('form.row input >> nth=0', name); pg.fill('form.row input >> nth=1', code); pg.click('form.row button'); pg.wait_for_selector('td:has-text("%s")' % name)
    ok(pg.locator('tbody tr').count() == 2, 'two technicians added')
    pg.fill('form.row input >> nth=0', 'Short'); pg.fill('form.row input >> nth=1', 'abc')
    ok(pg.evaluate("()=>!document.querySelector('form.row').checkValidity()"), 'a short passcode is refused')

    # lockout after five wrong tries, and the right passcode stays refused while locked
    def signin(name, code):
        pg.goto(base + '/login'); pg.fill('input >> nth=0', name); pg.fill('input >> nth=1', code); pg.click('button[type=submit]'); pg.wait_for_timeout(700)
    for i in range(5): signin('Lock Test', 'nope-%d' % i)
    ok('locked' in pg.inner_text('.msg'), 'fifth wrong try locks the sign-in')
    signin('Lock Test', 'test-code-2'); ok(pg.url.endswith('/login') and 'locked' in pg.inner_text('.msg'), 'locked sign-in refuses even the right passcode')
    signin('Nobody Here', 'whatever-1'); ok('do not match' in pg.inner_text('.msg'), 'unknown name gets the same plain refusal')

    signin('test tech', 'test-code-1'); pg.wait_for_selector('#start'); ok(not pg.url.endswith('/login'), 'technician signs in (name is not case sensitive)')
    ok('Signed in as Test Tech.' in pg.inner_text('#who'), 'start card names the technician')

    # record number: mismatch blocks, match looks up earlier visits
    pg.fill('#mrn', 'WD-10042'); pg.fill('#mrn2', 'WD-10043'); ok(pg.is_disabled('#go'), 'mismatched record numbers cannot start a visit')
    pg.fill('#mrn2', 'WD-10042'); pg.wait_for_function("document.getElementById('earlier').textContent.indexOf('No earlier')===0")
    ok(True, 'first visit: no earlier visits on file')
    pg.click('#go'); ok(pg.evaluate("getComputedStyle(document.getElementById('start')).display")=='none', 'visit starts')
    ok('Record number WD-10042' in pg.inner_text('#stage') and 'Test patients' not in pg.inner_text('#stage'), 'first screen shows the record number and no test patients')

    # fill answers by clicking the first option of every unanswered question on the four question screens
    def answer_all():
        for s in range(4):
            pg.evaluate("""()=>{document.querySelectorAll('#stage [data-q]').forEach(()=>{});}""")
            # click first pill in each question group that has none selected: groups are rows of buttons under a question
            n = pg.evaluate("""()=>{let n=0;const v=window.__v;(v.dSec.qs||[]).forEach(q=>{if(!q.answered&&q.opts&&q.opts.length){q.opts[0].pick();n++;}});return n;}""")
            for _ in range(12):
                m = pg.evaluate("""()=>{let n=0;const v=window.__v;(v.dSec.qs||[]).forEach(q=>{if(!q.answered&&q.opts&&q.opts.length&&!n){q.opts[0].pick();n++;}});return n;}""")
                if not m: break
            pg.locator('#stage > div > div:first-child > div:last-child button').last.click(); pg.wait_for_timeout(100)
    nxt = pg.locator('#stage > div > div:first-child > div:last-child button').last
    ok(pg.evaluate("window.__v.dSec.qs.every(q=>!q.answered)"), 'booking answers start empty in a live visit')
    nxt.click(); pg.wait_for_timeout(100); ok('From the booking form' in pg.inner_text('#stage') and 'Tap an answer for every question' in pg.inner_text('#stage'), 'Next is held until every booking question has an answer')
    pg.click('button:has-text("Mark all as no")'); pg.wait_for_timeout(100)
    sel = pg.evaluate("window.__wd.comp.state.sel"); ok(all(sel.get(k)==v for k,v in {'C1':'no','B6':'no','B4D1':'no','B2B':'none','C3':'no'}.items()) and 'A5' not in sel, 'Mark all as no sets the five yes-or-no items and leaves the email choice')
    nxt.click(); pg.wait_for_timeout(100); ok('From the booking form' in pg.inner_text('#stage'), 'still held until the email choice is tapped')
    pg.click('button:has-text("Print only")'); pg.wait_for_timeout(100); ok('Tap an answer for every question' not in pg.inner_text('#stage'), 'hint clears once all are answered')
    answer_all()
    # keyboard entry on the scan results screen: Tab, Shift+Tab and Enter move between boxes and keep what was typed
    pg.locator('#stage input').first.click(); pg.keyboard.type('58'); pg.keyboard.press('Tab'); pg.keyboard.type('183'); pg.keyboard.press('Tab'); pg.keyboard.type('31.0'); pg.keyboard.press('Enter'); pg.keyboard.type('52.4')
    pg.keyboard.press('Shift+Tab'); at = pg.evaluate("Array.prototype.indexOf.call(document.querySelectorAll('#stage input'),document.activeElement)")
    st = pg.evaluate("window.__wd.comp.state"); ok(st.get('age')=='58' and st.get('weight')=='183' and st.get('bmi')=='31.0' and st.get('fat')=='52.4' and at==2, 'Tab, Enter and Shift+Tab move between the number boxes and keep each value (%s, box %s)' % ([st.get(k) for k in ('age','weight','bmi','fat')], at))
    pg.locator('#stage input').nth(4).click(); pg.keyboard.type('9'); pg.evaluate("window.__wd.render()"); pg.keyboard.type('5'); pg.keyboard.press('Tab')
    ok(pg.evaluate("window.__wd.comp.state.pct")=='95', 'a redraw in the middle of typing does not lose the text or the cursor')
    pg.evaluate("(n)=>window.__wd.comp.setState(n)", MARIA); pg.wait_for_timeout(200)
    rec = pg.evaluate("window.__v.saveRec"); ok(rec is not None, 'rules produce an outcome once answers and results are in: %s' % (rec and rec['outcome']))
    over = []
    for i in range(4, 11):
        r = pg.evaluate(OVER)
        if r: over.append((i+1, r))
        if i < 10: pg.locator('#stage > div > div:first-child > div:last-child button').last.click(); pg.wait_for_timeout(120)
    ok(not over, 'no screen scrolls or clips at 1440 by 810 %s' % (over or ''))
    pg.screenshot(path='/tmp/e2e_last.png')
    pg.wait_for_timeout(2600); ok('This visit is saved.' in pg.inner_text('#stage'), 'visit saves itself and the last screen says so')
    ok('Email the plan' not in pg.inner_text('#stage') and 'Demo only' not in pg.inner_text('#stage'), 'no email button and no demo wording in a live visit')
    pg.click('button:has-text("Print the plan")'); pg.wait_for_timeout(300)
    pr=pg.evaluate("[window.__printed,(document.getElementById('wd-print-root')||{}).innerText||'']"); ok(pr[0]==1 and 'grams a day' in pr[1], 'Print calls the browser print once with the plan (%s, %d characters)' % (pr[0], len(pr[1])))
    pg.reload(); pg.wait_for_selector('#resume:not([hidden])'); ok('WD-10042' in pg.inner_text('#resumeText'), 'an accidental reload keeps the open visit')
    pg.click('#continue'); pg.wait_for_timeout(200); ok('Sent to the printer.' in pg.inner_text('#stage'), 'continue returns to the same screen')
    pg.click('button:has-text("Finish visit")'); pg.wait_for_selector('#start', state='visible'); pg.wait_for_function("document.getElementById('earlier').textContent.indexOf('The visit is saved')===0")
    ok(pg.evaluate("sessionStorage.getItem('wd_visit')") is None, 'finishing saves, clears the screen and returns to the start card')

    pg.fill('#mrn', 'WD-10042'); pg.fill('#mrn2', 'WD-10042'); pg.wait_for_function("document.getElementById('earlier').textContent.indexOf('1 earlier visit is on file')===0")
    ok(True, 'repeat visit: the earlier visit is found by record number')

    # a signed-out browser cannot save or look up
    c2 = b.new_context(); r = c2.request.post(base + '/api/visits', data=json.dumps({'id':'x'}), headers={'Origin': base, 'Content-Type':'application/json'}); ok(r.status == 401, 'saving without a sign-in is refused')
    r = ctx.request.post(base + '/api/visits', data=json.dumps({'id':'abcdefgh','mrn':'=SUM(1)','answers':{}}), headers={'Origin': base, 'Content-Type':'application/json'}); ok(r.status == 400, 'a record number that is not letters, numbers and dashes is refused')
    r = ctx.request.post(base + '/api/visits', data=json.dumps({'id':'x'}), headers={'Origin': 'https://example.com', 'Content-Type':'application/json'}); ok(r.status == 403, 'a request from another site is refused')
    pg.click('#out'); pg.wait_for_url('**/login'); pg.goto(base + '/'); ok(pg.url.endswith('/login'), 'sign out ends the session')
    ok(not errs, 'no page errors %s' % errs[:2])
    b.close()

d = json.load(open(pathlib.Path(os.environ.get('WD_DATA_DIR', '.data')) / 'store.json'))
v = d['Visits']; ok(len(v) == 2, 'one row for the one finished visit (plus the header)')
row = dict(zip(v[0], v[1])); ok(row['record_number']=='WD-10042' and row['tech']=='Test Tech' and row['printed'] is True and row['finished'] is True and row['age']==58 and row['rules_version'].startswith('r-'), 'the row holds record number, technician, typed results, rules version, printed and finished')
ok(not any(k in v[0] for k in ('name','dob','email','phone')), 'no name, birth date, email or phone column exists')
ev = [r[2] for r in d['Access log'][1:]]; ok(all(e in ev for e in ('signed in','sign-in refused','visit started','visit finished','looked up record','signed out','admin signed in','technician saved')), 'access log has sign-ins, refusals, lookups, visits and admin changes')
ok(all(str(r[1]).startswith('s1$') for r in d['Techs'][1:]), 'passcodes are stored scrambled')
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
