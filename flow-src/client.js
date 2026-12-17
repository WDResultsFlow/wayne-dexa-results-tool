(function () {
  var TECH = "__TECH__", RULES = __RULES__, TONES = __TONES__;
  var KEY = 'wd_visit';
  var FIELDS = ['age', 'weight', 'bmi', 'fat', 'pct', 'almi', 'almiPct', 'fatMass', 'leanMass', 'android', 'gynoid', 'vat'];
  var MRN_RE = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), tpl = $('tpl').content, start = $('start');
  var visit = null, timer = null, saving = false, dirty = false;

  function keep() { try { if (visit) sessionStorage.setItem(KEY, JSON.stringify(visit)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  try { visit = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { visit = null; }

  var comp = {
    state: null,
    props: { live: true, patient: '', signals: 'Clear signals', vatLine: 'On', start: 0, mrn: '', tech: TECH, saveLine: '',
      onFinish: function () { finish(); }, onPrint: function () { save(false); } },
    setState: function (s) {
      comp.state = Object.assign({}, comp.state, s);
      if (visit) { visit.state = comp.state; keep(); }
      render(); later();
    }
  };

  /* The same small renderer the tested demo uses. */
  function vals() { var v = window.WDFlow.vals(comp); if (v && v.ok) { var b = parseFloat(v.bmiValue); v.bmiTone = (isNaN(b) || b < 25) ? 'inherit' : b < 30 ? TONES[0] : b < 35 ? TONES[1] : TONES[2]; } return v || {}; }
  function get(scope, path) { path = path.trim(); if (path === 'true') return true; if (path === 'false') return false; var parts = path.split('.'), o = scope; for (var i = 0; i < parts.length; i++) { if (o == null) return undefined; o = o[parts[i]]; } return o; }
  var WHOLE = /^\s*\{\{\s*([\w.$]+)\s*\}\}\s*$/;
  function fill(str, scope) { return str.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, function (_, p) { var x = get(scope, p); return x == null ? '' : String(x); }); }
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase(), i, m;
    if (tag === 'sc-if') { m = WHOLE.exec(node.getAttribute('value') || ''); if (m && get(scope, m[1])) for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, out); return; }
    if (tag === 'sc-for') { m = WHOLE.exec(node.getAttribute('list') || ''); var list = m ? get(scope, m[1]) : null, as = node.getAttribute('as'); (list || []).forEach(function (item) { var s = Object.create(scope); s[as] = item; for (var j = 0; j < node.childNodes.length; j++) build(node.childNodes[j], s, out); }); return; }
    var el = document.createElement(tag);
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], n = a.name.toLowerCase(), v = a.value;
      if (n.indexOf('hint-') === 0) continue;
      if (n === 'onclick' || n === 'onchange') { m = WHOLE.exec(v); var fn = m ? get(scope, m[1]) : null; if (typeof fn === 'function') el.addEventListener(n === 'onclick' ? 'click' : 'change', fn); continue; }
      v = fill(v, scope); if (n === 'value') el.value = v; el.setAttribute(a.name, v);
    }
    for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, el);
    out.appendChild(el);
  }
  function boxes() { return Array.prototype.slice.call(stage.querySelectorAll('input')); }
  function render() {
    // Redrawing must never cost the technician their place: keep the box being typed in, its text and the cursor.
    var act = document.activeElement, idx = -1, val = '', s0 = null, s1 = null;
    if (act && act.tagName === 'INPUT' && stage.contains(act)) { idx = boxes().indexOf(act); val = act.value; try { s0 = act.selectionStart; s1 = act.selectionEnd; } catch (e) {} }
    var frag = document.createDocumentFragment(), v = vals(); window.__v = v;
    for (var i = 0; i < tpl.childNodes.length; i++) build(tpl.childNodes[i], v, frag);
    stage.replaceChildren(frag);
    if (idx >= 0) { var n = boxes()[idx]; if (n) { n.value = val; n.focus(); try { if (s0 != null) n.setSelectionRange(s0, s1); } catch (e) {} } }
  }
  /* Tab and Enter move to the next box (Shift+Tab to the one before). Leaving a box saves what was typed. */
  stage.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'INPUT' || (e.key !== 'Tab' && e.key !== 'Enter')) return;
    var list = boxes(), i = list.indexOf(t), j = i + (e.key === 'Tab' && e.shiftKey ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) { if (e.key === 'Enter') t.blur(); return; }
    e.preventDefault();
    t.blur();
    var n = boxes()[j];
    if (n) { n.focus(); try { n.select(); } catch (err) {} }
  });
  function fit() { var k = Math.min(window.innerWidth / 1440, window.innerHeight / 810); stage.style.transform = 'translate(' + ((window.innerWidth - 1440 * k) / 2) + 'px,' + ((window.innerHeight - 810 * k) / 2) + 'px) scale(' + k + ')'; }
  window.addEventListener('resize', fit);

  /* Saving. One row per visit: saving again replaces the row. */
  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { status: res.status, ok: res.ok && j.ok, data: j }; }); });
  }
  function line(text) { if (comp.props.saveLine !== text) { comp.props.saveLine = text; render(); } }
  function payload(done) {
    var st = comp.state || {}, v = window.__v || {}, f = {};
    FIELDS.forEach(function (k) { f[k] = st[k] == null ? '' : String(st[k]); });
    return { id: visit.id, mrn: visit.mrn, startedAt: visit.startedAt, rulesVersion: RULES, sex: st.sex || 'f', fields: f, answers: st.sel || {}, rec: v.saveRec || null, printed: !!st.printed, finished: !!done };
  }
  function later() { if (!visit || !(window.__v && window.__v.saveRec)) return; dirty = true; clearTimeout(timer); timer = setTimeout(function () { save(false); }, 2000); }
  function save(done) {
    if (!visit) return Promise.resolve(false);
    if (saving) { dirty = true; return Promise.resolve(false); }
    clearTimeout(timer); saving = true; dirty = false;
    return post('/api/visits', payload(done)).then(function (r) {
      saving = false;
      if (r.ok) { line('This visit is saved.'); if (dirty && !done) later(); return true; }
      line(r.status === 401 ? 'You have been signed out. This visit is not saved yet. Press Finish visit to sign in again.' : 'This visit is not saved yet. Check the internet connection, then press Finish visit again.');
      return r.status === 401 ? 'out' : false;
    }, function () { saving = false; line('This visit is not saved yet. Check the internet connection, then press Finish visit again.'); return false; });
  }
  function finish() {
    if (!visit) return;
    if (saving) { setTimeout(finish, 300); return; }
    save(true).then(function (ok) {
      if (ok === 'out') { window.location.assign('/login'); return; }
      if (!ok) return;
      visit = null; keep(); comp.state = null; comp.props.mrn = ''; comp.props.saveLine = '';
      render(); show('The visit is saved. Ready for the next one.');
    });
  }

  /* The start card: record number in, then the visit begins. */
  function show(note) {
    $('who').textContent = 'Signed in as ' + TECH + '.';
    $('mrn').value = ''; $('mrn2').value = ''; $('earlier').textContent = ''; $('go').disabled = true;
    $('startMsg').textContent = '';
    $('earlier').textContent = note || '';
    var has = !!visit;
    $('resume').hidden = !has; $('newVisit').hidden = has;
    if (has) $('resumeText').textContent = 'A visit for record number ' + visit.mrn + ' is still open on this screen.';
    start.style.display = 'flex';
    if (!has) $('mrn').focus();
  }
  function begin(v) {
    visit = v; keep();
    comp.state = v.state || null; comp.props.mrn = v.mrn; comp.props.saveLine = '';
    render(); start.style.display = 'none';
    var d = document.documentElement, r = d.requestFullscreen || d.webkitRequestFullscreen;
    if (r && !document.fullscreenElement) { try { var p = r.call(d); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }
  var lookedUp = '';
  function check() {
    var a = $('mrn').value.trim(), b = $('mrn2').value.trim(), good = MRN_RE.test(a) && a === b;
    $('go').disabled = !good;
    $('startMsg').textContent = (b && a !== b && b.length >= a.length) ? 'The two record numbers do not match.' : (a && !MRN_RE.test(a)) ? 'Use letters, numbers and dashes only.' : '';
    if (!good) { $('earlier').textContent = ''; lookedUp = ''; return; }
    if (lookedUp === a) return;
    lookedUp = a; $('earlier').textContent = 'Checking for earlier visits.';
    post('/api/lookup', { mrn: a }).then(function (r) {
      if (lookedUp !== a) return;
      if (r.status === 401) { window.location.assign('/login'); return; }
      if (!r.ok) { $('earlier').textContent = 'Earlier visits could not be checked. You can still start the visit.'; return; }
      var n = r.data.visits.length;
      if (!n) { $('earlier').textContent = 'No earlier visits are on file for this record number.'; return; }
      var d = new Date(r.data.visits[0].startedAt), when = isNaN(d) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      $('earlier').textContent = n + (n === 1 ? ' earlier visit is' : ' earlier visits are') + ' on file.' + (when ? ' The most recent was ' + when + '.' : '');
    }, function () { if (lookedUp === a) $('earlier').textContent = 'Earlier visits could not be checked. You can still start the visit.'; });
  }
  $('mrn').addEventListener('input', check); $('mrn2').addEventListener('input', check);
  $('newVisit').addEventListener('submit', function (e) {
    e.preventDefault();
    var a = $('mrn').value.trim();
    if (!MRN_RE.test(a) || a !== $('mrn2').value.trim()) return;
    var id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    begin({ id: id, mrn: a, startedAt: new Date().toISOString(), state: null });
  });
  $('continue').addEventListener('click', function () { begin(visit); });
  $('discard').addEventListener('click', function () { visit = null; keep(); comp.state = null; show(''); });
  $('out').addEventListener('click', function () { post('/api/logout', {}).then(go, go); function go() { window.location.assign('/login'); } });

  window.__wd = { comp: comp, render: render };
  render(); fit(); show('');
})();
