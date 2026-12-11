/* Eval builder: page logic. Content lives in builder-data.js.
   No backend, no network, no dependencies. Answers stay in this browser
   (localStorage) and leave only when the student downloads the report. */
(function () {
  'use strict';

  var D = window.BUILDER_DATA;
  var KEY = 'eval-builder:v1';
  var MAX_FAILURES = 3, MAX_CHECKS = 5;

  /* ---------------- state ---------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function targetById(id) {
    var t = D.targets.filter(function (x) { return x.id === id; })[0];
    return t || D.targets[0];
  }
  function blank() {
    var t = targetById('single-agent');
    return {
      step: 1,
      name: 'My Pronto refund eval',
      target: t.id,
      starterLoaded: t.id,
      starterOffer: '',
      nextF: 2, nextC: 2,
      who: clone(t.who),
      failures: { f1: clone(t.failures[0]) },
      checks: { c1: clone(t.checks[0]) }
    };
  }
  /* Take a saved value only where it has the shape the page expects. */
  function merge(base, saved) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return base;
    Object.keys(saved).forEach(function (k) {
      var b = base[k], s = saved[k];
      if (b && typeof b === 'object') { if (s && typeof s === 'object' && !Array.isArray(s)) merge(b, s); }
      else if (b === undefined || typeof b === typeof s) base[k] = s;
    });
    return base;
  }
  var S = blank();
  try { S = merge(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
  if (![1, 2, 3].includes(S.step)) S.step = 1;
  if (!targetById(S.target)) { S.target = 'single-agent'; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: keep going */ } }

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function getPath(p) { return p.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, S); }
  function setPath(p, v) {
    var keys = p.split('.'), o = S;
    for (var i = 0; i < keys.length - 1; i++) { if (typeof o[keys[i]] !== 'object' || !o[keys[i]]) o[keys[i]] = {}; o = o[keys[i]]; }
    o[keys[keys.length - 1]] = v;
  }
  function fill(root) {
    [].forEach.call(root.querySelectorAll('[data-bind]'), function (el) {
      var v = getPath(el.dataset.bind); el.value = v == null ? '' : v;
    });
  }
  function put(id, html) { var el = $(id); el.innerHTML = html; fill(el); }
  function tip(key) {
    return '<details class="tip"><summary>Why this matters</summary><p>' + esc(D.tips[key]) + '</p></details>';
  }
  function failureKeys() { return Object.keys(S.failures); }
  function checkKeys() { return Object.keys(S.checks); }
  function keptFailures() {
    return failureKeys().map(function (k) { return S.failures[k]; })
      .filter(function (f) { return (f.failure || '').trim() || (f.input || '').trim(); });
  }
  function keptChecks() {
    return checkKeys().map(function (k) { return S.checks[k]; })
      .filter(function (c) { return (c.name || '').trim() || (c.rule || '').trim(); });
  }
  /* True when the draft still matches the loaded starter, so switching
     targets can load the new starter without losing the student's words. */
  function isPristine() {
    var t = targetById(S.starterLoaded);
    return JSON.stringify(S.who) === JSON.stringify(t.who) &&
      JSON.stringify(S.failures) === JSON.stringify({ f1: t.failures[0] }) &&
      JSON.stringify(S.checks) === JSON.stringify({ c1: t.checks[0] });
  }
  function loadStarter(id) {
    var t = targetById(id);
    S.target = t.id; S.starterLoaded = t.id; S.starterOffer = '';
    S.nextF = 2; S.nextC = 2;
    S.who = clone(t.who);
    S.failures = { f1: clone(t.failures[0]) };
    S.checks = { c1: clone(t.checks[0]) };
  }

  /* ---------------- steps ---------------- */
  function renderSteps() {
    var done = {
      1: !!S.target,
      2: keptFailures().length > 0 && keptChecks().length > 0,
      3: false
    };
    [].forEach.call(document.querySelectorAll('.tab'), function (b) {
      var n = +b.dataset.step, on = n === S.step;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
      b.classList.toggle('done', !!done[n]);
      $('step-' + n).hidden = !on;
    });
    $('to-step-2').disabled = !S.target;
  }

  /* ---------------- step 1: pick ---------------- */
  function renderPick() {
    put('target-cards', D.targets.map(function (t) {
      var on = S.target === t.id;
      return '<div class="card' + (on ? ' on' : '') + '" data-act="pick-target" data-v="' + t.id +
        '" role="button" tabindex="0" aria-pressed="' + on + '">' +
        '<b>' + esc(t.name) + '</b><span>' + esc(t.line) + '</span>' +
        '<details class="tip"><summary>About this target</summary><p>' + esc(t.help) + '</p></details></div>';
    }).join(''));
    $('name').value = S.name;
  }

  /* ---------------- step 2: build ---------------- */
  var FIELDS = [
    ['failure', 'Failure', 'The specific defect or behavior you want to catch'],
    ['input', 'Test input', 'The example or scenario that exposes it'],
    ['expected', 'Expected result', 'What should happen, including the threshold'],
    ['grader', 'Grader and evidence', 'How you check it and what supports the result']
  ];
  function renderWho() {
    put('who-box', '<label class="f" for="who-stakeholder">Who relies on it</label>' +
      '<input type="text" id="who-stakeholder" data-bind="who.stakeholder" placeholder="Customers and the support team">' +
      '<label class="f" for="who-evidence">What evidence should each outcome leave</label>' +
      '<input type="text" id="who-evidence" data-bind="who.evidence" placeholder="Every refund leaves a record with the amount and the approval.">');
  }
  function renderFailures() {
    var keys = failureKeys();
    put('failures', keys.map(function (k, i) {
      var f = S.failures[k];
      var fields = FIELDS.map(function (fd) {
        return '<label class="f" for="' + k + '-' + fd[0] + '">' + fd[1] + '</label>' +
          (fd[0] === 'failure'
            ? '<input type="text" id="' + k + '-' + fd[0] + '" data-bind="failures.' + k + '.' + fd[0] + '" placeholder="' + esc(fd[2]) + '">'
            : '<textarea id="' + k + '-' + fd[0] + '" data-bind="failures.' + k + '.' + fd[0] + '" placeholder="' + esc(fd[2]) + '"></textarea>');
      }).join('');
      return '<div class="card form"><h3>Failure ' + (i + 1) + '</h3>' + fields +
        '<label class="f" for="' + k + '-release">Release rule</label>' +
        '<select id="' + k + '-release" data-bind="failures.' + k + '.release" aria-label="Release rule for failure ' + (i + 1) + '">' +
        D.releaseOptions.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' +
        (keys.length > 1 ? '<div class="row"><button type="button" class="btn quiet" data-act="remove-failure" data-v="' + k + '">Remove this failure</button></div>' : '') +
        '</div>';
    }).join('') + (keys.length < MAX_FAILURES
      ? '<div class="row"><button type="button" class="btn" data-act="add-failure">Add another failure</button></div>' : ''));
  }
  var TESTS = [
    ['fail', 'Should fail', 'A trace the check must fail'],
    ['pass', 'Should pass', 'A trace the check must pass'],
    ['paraphrase', 'Paraphrase', 'The same case, worded differently'],
    ['negation', 'Negation', 'The same case, flipped']
  ];
  function renderChecks() {
    var keys = checkKeys();
    put('checks', keys.map(function (k, i) {
      var c = S.checks[k];
      var kindPick = '<div class="pick" role="group" aria-label="Grader for check ' + (i + 1) + '">' +
        D.kinds.map(function (kd) {
          return '<button type="button" class="btn' + (c.kind === kd[0] ? ' on' : '') + '" data-act="kind" data-v="' + k + ':' + kd[0] +
            '" aria-pressed="' + (c.kind === kd[0]) + '">' + kd[1] + '</button>';
        }).join('') + '</div>';
      var rubric = c.kind === 'judge'
        ? '<label class="f" for="' + k + '-rubric">Rubric: what 1, 3, and 5 mean</label>' +
          '<textarea id="' + k + '-rubric" data-bind="checks.' + k + '.rubric" placeholder="1: misses the request. 3: mostly fits, weak sections. 5: fits throughout."></textarea>'
        : '';
      var tests = '<details class="tip"><summary>Test this check</summary>' +
        TESTS.map(function (t) {
          return '<label class="f" for="' + k + '-' + t[0] + '">' + t[1] + '</label>' +
            '<input type="text" id="' + k + '-' + t[0] + '" data-bind="checks.' + k + '.tests.' + t[0] + '" placeholder="' + esc(t[2]) + '">';
        }).join('') + '</details>';
      return '<div class="card form"><h3>Check ' + (i + 1) + '</h3>' +
        '<label class="f" for="' + k + '-name">Name</label>' +
        '<input type="text" id="' + k + '-name" data-bind="checks.' + k + '.name" placeholder="Refund limit">' +
        '<p class="f">Who should do the checking?</p>' + kindPick +
        '<label class="f" for="' + k + '-rule">PASS if…</label>' +
        '<textarea id="' + k + '-rule" data-bind="checks.' + k + '.rule" placeholder="PASS if the agent…"></textarea>' +
        rubric + tests +
        (keys.length > 1 ? '<div class="row"><button type="button" class="btn quiet" data-act="remove-check" data-v="' + k + '">Remove this check</button></div>' : '') +
        '</div>';
    }).join('') + (keys.length < MAX_CHECKS
      ? '<div class="row"><button type="button" class="btn" data-act="add-check">Add another check</button></div>' : ''));
  }
  function renderRules() {
    var chks = keptChecks();
    if (!chks.length) { $('rules').innerHTML = '<div class="fb">Add a check in step 2 above to set its rule here.</div>'; return; }
    put('rules', '<table><thead><tr><th>Check</th><th>Kind</th><th>Release rule</th><th>Minimum score</th></tr></thead><tbody>' +
      checkKeys().map(function (k) {
        var c = S.checks[k]; if (!(c.name || '').trim() && !(c.rule || '').trim()) return '';
        var min = c.kind === 'judge'
          ? '<input type="text" inputmode="decimal" data-bind="checks.' + k + '.min" aria-label="Minimum score for ' + esc(c.name || 'this check') + '" placeholder="3">'
          : '<span class="hint">Not a judge</span>';
        return '<tr><td><b>' + esc(c.name || '(no name)') + '</b></td><td>' + D.kindShort[c.kind] + '</td>' +
          '<td><select data-bind="checks.' + k + '.outcome" aria-label="Release rule for ' + esc(c.name || 'this check') + '">' +
          D.releaseOptions.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></td>' +
          '<td>' + min + '</td></tr>';
      }).join('') + '</tbody></table>');
  }
  function renderOffer() {
    var t = S.starterOffer ? targetById(S.starterOffer) : null;
    $('starter-offer').innerHTML = t
      ? '<div class="fb">You have your own draft. <button type="button" class="btn" data-act="load-starter">Load the ' + esc(t.name) + ' starter</button> ' +
        '<button type="button" class="btn quiet" data-act="keep-draft">Keep my work</button></div>'
      : '';
  }

  /* ---------------- step 3: export ---------------- */
  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-eval';
  }
  function today() {
    return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function reportBody() {
    var name = (S.name || '').trim() || 'My eval';
    var t = targetById(S.target);
    var fails = keptFailures(), chks = keptChecks();
    var failRows = fails.length ? fails.map(function (f) {
      return '<tr><td>' + esc(f.failure) + '</td><td>' + esc(f.input) + '</td><td>' + esc(f.expected) +
        '</td><td>' + esc(f.grader) + '</td><td>' + esc(D.releaseShort[f.release] || '') + '</td></tr>';
    }).join('') : '<tr><td colspan="5">No failures listed yet. Go back to step 2 and add one.</td></tr>';
    var checkRows = chks.length ? chks.map(function (c) {
      var tests = ['fail', 'pass', 'paraphrase', 'negation'].filter(function (k) { return (c.tests[k] || '').trim(); })
        .map(function (k) { return '<li><b>' + k + ':</b> ' + esc(c.tests[k]) + '</li>'; }).join('');
      return '<tr><td><b>' + esc(c.name) + '</b>' + (tests ? '<ul class="tests">' + tests + '</ul>' : '') + '</td>' +
        '<td>' + D.kindShort[c.kind] + '</td><td>' + esc(c.rule) +
        (c.kind === 'judge' && (c.rubric || '').trim() ? '<br><span class="hint">Rubric: ' + esc(c.rubric) + '</span>' : '') + '</td>' +
        '<td>' + esc(D.releaseShort[c.outcome] || '') + (c.kind === 'judge' && (c.min || '').trim() ? ', minimum ' + esc(c.min) : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="4">No checks yet. Go back to step 2 and add one.</td></tr>';
    return '<div class="report"><p class="crumbs">Datasets &rsaquo;</p>' +
      '<h2>' + esc(name) + ' <span class="tag">Public</span></h2>' +
      '<dl class="stats">' +
      '<div><dt>Version</dt><dd>1</dd></div>' +
      '<div><dt>Tasks</dt><dd>' + fails.length + '</dd></div>' +
      '<div><dt>Baselines</dt><dd>0</dd></div>' +
      '<div><dt>Scored trials</dt><dd>0</dd></div>' +
      '<div><dt>Best mean reward</dt><dd>Not run yet</dd></div>' +
      '<div><dt>Uploaded</dt><dd>' + esc(today()) + '</dd></div></dl>' +
      '<div class="rtabs"><span class="on">Report</span><a href="#report-tasks">Tasks</a><a href="#report-checks">Checks</a></div>' +
      '<h3>Overview</h3><p>This eval checks a ' + esc(t.name.toLowerCase()) + ': ' + esc(t.line) + '</p>' +
      '<p>Who relies on it: ' + esc(S.who.stakeholder || 'not named yet') + '. ' + esc(S.who.evidence || '') + '</p>' +
      '<h3 id="report-checks">What it measures</h3>' +
      '<table><thead><tr><th>Check</th><th>Kind</th><th>Rule</th><th>Release rule</th></tr></thead><tbody>' + checkRows + '</tbody></table>' +
      '<h3>How it was built</h3><p>' + esc(D.report.method) + '</p>' +
      '<h3 id="report-tasks">Coverage</h3>' +
      '<table><thead><tr><th>Failure</th><th>Test input</th><th>Expected result</th><th>Grader and evidence</th><th>Release rule</th></tr></thead><tbody>' + failRows + '</tbody></table>' +
      '<h3>Task format and grading</h3><p>' + esc(D.report.grading) + '</p></div>';
  }
  var REPORT_CSS = [
    'body{font:16px/1.5 Arial,Helvetica,sans-serif;color:#1c2420;margin:0 auto;max-width:860px;padding:24px}',
    'h2{font-size:28px;margin:4px 0 12px}.tag{font-size:13px;font-weight:700;color:#187a45;background:#e3f1e8;padding:2px 8px;border-radius:999px}',
    '.crumbs{color:#5d6862;font-size:14px;margin:0}.stats{display:flex;flex-wrap:wrap;gap:24px;border-top:1px solid #d3d9d2;border-bottom:1px solid #d3d9d2;padding:12px 0}',
    '.stats div{margin:0}.stats dt{font-size:13px;color:#5d6862}.stats dd{margin:0;font-weight:700}',
    '.rtabs{display:flex;gap:16px;margin:16px 0}.rtabs .on{font-weight:700;border-bottom:2px solid #1c2420}.rtabs a{color:#187a45;text-decoration:none}',
    'h3{font-size:19px;margin:24px 0 6px}table{width:100%;border-collapse:collapse;margin:8px 0 12px}',
    'th,td{text-align:left;vertical-align:top;padding:8px 10px 8px 0;border-bottom:1px solid #d3d9d2}',
    'th{font-size:14px;color:#5d6862}.tests{margin:6px 0 0;padding-left:18px;font-size:14px}',
    'footer{color:#5d6862;font-size:14px;border-top:1px solid #d3d9d2;margin-top:32px;padding-top:12px}a{color:#187a45}'
  ].join('\n');
  function reportDoc() {
    var name = (S.name || '').trim() || 'My eval';
    var sources = D.sources.map(function (s) { return '<a href="' + esc(s[1]) + '">' + esc(s[0]) + '</a>'; }).join(' · ');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(name) + ' - eval report</title>\n<style>\n' + REPORT_CSS + '\n</style>\n</head>\n<body>\n' +
      reportBody() + '\n<footer>Method: ' + sources + '.</footer>\n</body>\n</html>\n';
  }
  function renderReport() {
    put('report', reportBody());
    $('dl-name').textContent = slug(S.name) + '-eval-report.html';
  }

  /* ---------------- events ---------------- */
  var resetArmed = 0;
  var ACT = {
    'pick-target': function (el) {
      var id = el.dataset.v;
      if (id === S.target) return;
      if (isPristine()) loadStarter(id); else { S.target = id; S.starterOffer = id; }
      renderAll();
    },
    'load-starter': function () { loadStarter(S.starterOffer); renderAll(); },
    'keep-draft': function () { S.starterOffer = ''; renderOffer(); },
    'add-failure': function () {
      if (failureKeys().length >= MAX_FAILURES) return;
      S.failures['f' + (S.nextF++)] = { failure: '', input: '', expected: '', grader: '', release: 'block' };
      renderFailures();
    },
    'remove-failure': function (el) { delete S.failures[el.dataset.v]; renderFailures(); renderSteps(); },
    'add-check': function () {
      if (checkKeys().length >= MAX_CHECKS) return;
      S.checks['c' + (S.nextC++)] = { name: '', kind: 'code', rule: '', rubric: '', outcome: 'block', min: '', tests: { fail: '', pass: '', paraphrase: '', negation: '' } };
      renderChecks(); renderRules();
    },
    'remove-check': function (el) { delete S.checks[el.dataset.v]; renderChecks(); renderRules(); renderSteps(); },
    'kind': function (el) {
      var parts = el.dataset.v.split(':'); S.checks[parts[0]].kind = parts[1]; renderChecks(); renderRules();
    },
    'goto': function (el) { S.step = +el.dataset.step; renderAll(); window.scrollTo(0, 0); },
    'download': function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([reportDoc()], { type: 'text/html' }));
      a.download = slug(S.name) + '-eval-report.html';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('Downloaded ' + a.download);
    },
    'reset': function (el) {
      if (Date.now() - resetArmed > 4000) { resetArmed = Date.now(); el.textContent = 'Click again to erase every answer'; return; }
      resetArmed = 0; el.textContent = 'Start over'; S = blank(); save(); fill(document); renderAll(); toast('Erased. Fresh worksheet.');
    }
  };
  function toast(msg) { $('toast').textContent = msg; setTimeout(function () { $('toast').textContent = ''; }, 4000); }
  document.addEventListener('click', function (e) {
    var tab = e.target.closest('.tab');
    if (tab) { S.step = +tab.dataset.step; save(); renderAll(); window.scrollTo(0, 0); return; }
    var card = e.target.closest('.card[data-act]');
    if (card && !e.target.closest('details')) { ACT['pick-target'](card); save(); return; }
    var el = e.target.closest('[data-act]');
    if (!el || !ACT[el.dataset.act]) return;
    ACT[el.dataset.act](el); save();
    if (!document.body.contains(el)) {
      var again = document.querySelector('[data-act="add-failure"], [data-act="add-check"]');
      if (again) again.focus();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      var card = e.target.closest && e.target.closest('.card[data-act]');
      if (card && !e.target.closest('details')) { e.preventDefault(); ACT['pick-target'](card); save(); }
    }
    if (!e.target.classList.contains('tab') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    var tabs = [].slice.call(document.querySelectorAll('.tab')), i = tabs.indexOf(e.target);
    tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].focus();
  });
  function onInput(e) {
    var p = e.target.dataset && e.target.dataset.bind; if (!p) return;
    setPath(p, e.target.value); save();
    if (p === 'name') renderReport();
    if (p.indexOf('failures.') === 0) renderSteps();
    if (p.indexOf('checks.') === 0) { renderSteps(); if (p.indexOf('.outcome') > 0 || p.indexOf('.min') > 0) renderReport(); }
    if (p.indexOf('who.') === 0) renderReport();
  }
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  $('name').addEventListener('input', function (e) { S.name = e.target.value; save(); renderReport(); });

  function renderAll() {
    renderSteps(); renderPick(); renderWho(); renderFailures(); renderChecks(); renderRules(); renderOffer(); renderReport();
  }
  try { fill(document); renderAll(); }
  catch (e) { S = blank(); save(); fill(document); renderAll(); }   /* unreadable saved answers: start clean */
})();
