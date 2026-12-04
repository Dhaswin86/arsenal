/* Interactions for every section of the start page. The page reads fine without this file. */
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';
  const once = (el, fn, t = .35) => { if (!el) return; if (!('IntersectionObserver' in window)) return fn();
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold: t }); o.observe(el); };
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const kick = (after, text) => { const k = document.createElement('p'); k.className = 'ix-kick'; k.textContent = text; after.after(k); return k; };

  /* typing terminal: lines are strings or {t, cls}; each call cancels the previous one */
  function typeLines(pre, lines, speed = 14) {
    clearTimeout(pre._t); pre.innerHTML = '';
    const norm = lines.map(l => typeof l === 'string' ? { t: l } : l);
    if (RM) { pre.innerHTML = norm.map(l => `<span class="${l.cls || ''}">${esc(l.t)}</span>`).join('\n'); return; }
    let li = 0, ci = 0, span = null; const cur = document.createElement('span'); cur.className = 'cur';
    (function step() {
      if (li >= norm.length) { pre.appendChild(cur); return; }
      if (!span) { if (li) pre.appendChild(document.createTextNode('\n')); span = document.createElement('span'); span.className = norm[li].cls || ''; pre.appendChild(span); }
      pre.appendChild(cur);
      const t = norm[li].t;
      if (ci < t.length) { ci = Math.min(t.length, ci + 2); span.textContent = t.slice(0, ci); pre._t = setTimeout(step, speed); }
      else { li++; ci = 0; span = null; pre._t = setTimeout(step, 220); }
    })();
  }

  /* ---------- 1 · context: tick what you have, the plan fills in ---------- */
  (function () {
    const sec = $('#context'); if (!sec) return;
    const lis = $$('.ctx-list li', sec), vis = $('.ctx-visual', sec), rows = $$('.cv-row', vis), inBox = $('.cv-in', vis);
    // which plan rows each kind of context feeds: 0 objective, 1 constraints, 2 acceptance, 3 build plan, 4 tests
    const FEEDS = [[0, 1, 3], [3, 4], [0, 2], [1, 2, 4], [0, 4], [0, 3]];
    const CHIPS = ['brief.md', 'starter-project/', 'issue #42', 'acceptance criteria', 'bug report', 'topic: JPA'];
    vis.classList.add('ix'); vis.removeAttribute('aria-hidden');
    inBox.innerHTML = '<span class="cv-empty">nothing yet</span>' + lis.map((li, i) => `<span class="cv-chip off" data-k="${i}">${li.querySelector('.ico').innerHTML}${CHIPS[i]}</span>`).join('');
    const plan = $('.cv-plan', vis), meter = document.createElement('div'); meter.className = 'cv-meter'; meter.innerHTML = '<i></i><span>0/5</span>'; plan.appendChild(meter);
    plan.setAttribute('aria-live', 'polite');
    const picks = lis.map((li, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ctx-pick'; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = li.innerHTML + `<span class="tog">${TICK}</span>`; li.innerHTML = ''; li.appendChild(b);
      b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); update(); });
      return b;
    });
    function update() {
      const on = picks.map(p => p.getAttribute('aria-pressed') === 'true'), lit = new Set();
      on.forEach((v, i) => v && FEEDS[i].forEach(r => lit.add(r)));
      rows.forEach((r, i) => r.classList.toggle('on', lit.has(i)));
      $$('.cv-chip', inBox).forEach(c => c.classList.toggle('off', !on[+c.dataset.k]));
      $('.cv-empty', inBox).style.display = on.some(Boolean) ? 'none' : '';
      meter.style.setProperty('--p', lit.size / 5); meter.querySelector('span').textContent = lit.size === 5 ? 'plan ready' : `${lit.size}/5`;
      plan.classList.toggle('ready', lit.size === 5);
    }
    update();
    kick($('.sub', sec), 'TRY IT · tick what you already have');
    // a first hint: two items tick themselves when the section comes into view
    let touched = false; picks.forEach(p => p.addEventListener('click', () => touched = true));
    once(vis, () => [0, 3].forEach((k, n) => setTimeout(() => { if (!touched) { picks[k].setAttribute('aria-pressed', 'true'); update(); } }, RM ? 0 : 500 + n * 600)));
  })();

  /* ---------- 2 · outcome: run the whole workflow, card by card ---------- */
  (function () {
    const sec = $('#outcome'); if (!sec) return;
    const cards = $$('.ocard', sec);
    const OUT = ['brief.md · 9 checklist items', 'sources.md · 12 official sources', 'TaskController.java and 7 more files', 'Tests run: 6, Failures: 0\nClean copy: README steps pass', 'evaluation.md · 91/100 · 2 small fixes', 'playground/ · 6 hands-on activities'];
    const bar = document.createElement('div'); bar.className = 'ix-bar';
    bar.innerHTML = '<button class="btn primary" type="button">▶ Run the workflow</button><div class="ix-prog" aria-hidden="true"><i></i></div><span class="ix-stat" aria-live="polite">6 steps · demo run</span>';
    $('.sub', sec).after(bar);
    const btn = $('button', bar), prog = $('.ix-prog', bar), stat = $('.ix-stat', bar);
    cards.forEach((c, i) => {
      c.insertAdjacentHTML('beforeend', `<span class="st">ready</span><div class="out">${OUT[i]}</div>`);
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', c.querySelector('h3').textContent + ': show the output');
      const tog = () => { if (running) return; c.classList.toggle('done'); c.querySelector('.st').textContent = 'done ✓'; };
      c.addEventListener('click', tog); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
    });
    let running = false, timers = [];
    function run() {
      timers.forEach(clearTimeout); timers = []; running = true; btn.disabled = true;
      cards.forEach(c => { c.classList.remove('done', 'run'); c.querySelector('.st').textContent = 'ready'; });
      prog.style.setProperty('--p', 0);
      const gap = RM ? 0 : 900;
      cards.forEach((c, i) => {
        timers.push(setTimeout(() => { c.classList.add('run'); c.querySelector('.st').textContent = 'running…'; stat.textContent = `${i + 1}/6 · ${c.querySelector('h3').textContent}`; }, i * gap));
        timers.push(setTimeout(() => { c.classList.remove('run'); c.classList.add('done'); c.querySelector('.st').textContent = 'done ✓'; prog.style.setProperty('--p', (i + 1) / 6);
          if (i === 5) { running = false; btn.disabled = false; btn.textContent = '↻ Run it again'; stat.textContent = 'Reviewed result ✓'; } }, i * gap + gap * .8));
      });
    }
    btn.addEventListener('click', run);
    once(prog, () => { if (!running && !cards.some(c => c.classList.contains('done'))) run(); }, .6);
  })();

  /* ---------- 4 · how: the three steps are tabs; the terminal shows what each prints ---------- */
  (function () {
    const sec = $('#how'); if (!sec) return;
    const steps = $$('.steps .step', sec), grid = $('.steps', sec);
    const OUT = [
      [{ t: '$ npx Dhaswin86/arsenal install', cls: 'dim' }, 'Installed 6 agents in ~/.claude/agents', 'Installed the skill in ~/.claude/skills/arsenal', 'Installed the command at ~/.local/bin/arsenal', { t: 'Arsenal is installed. There is nothing to set up.', cls: 'ok' }],
      [{ t: '$ claude', cls: 'dim' }, '> /arsenal', { t: 'Where is the assignment?', cls: 'hl' }, '> Build a Spring Boot REST API for tasks, with tests', { t: 'Analyst: 9 checks written to brief.md', cls: 'ok' }],
      [{ t: '$ arsenal view', cls: 'dim' }, { t: 'Viewer running at http://127.0.0.1:8860/', cls: 'ok' }, 'Analyst ✓  Source Finder ✓  Researcher ✓', 'Builder ✓  Evaluator ✓  Tutor ✓'],
    ];
    grid.setAttribute('role', 'tablist'); grid.setAttribute('aria-label', 'Install steps');
    const box = document.createElement('div'); box.className = 'how-term';
    box.innerHTML = '<div class="bar" aria-hidden="true"><i></i><i></i><i></i></div><pre class="ix-term" role="tabpanel" id="howPanel" aria-live="polite"></pre>';
    grid.after(box); const pre = $('pre', box);
    kick($('h2', sec), 'TRY IT · pick a step to see what it prints');
    const sel = (i, focus) => {
      steps.forEach((s, j) => { s.setAttribute('aria-selected', j === i); s.tabIndex = j === i ? 0 : -1; });
      if (focus) steps[i].focus(); typeLines(pre, OUT[i]);
    };
    steps.forEach((s, i) => {
      s.setAttribute('role', 'tab'); s.setAttribute('aria-controls', 'howPanel'); s.setAttribute('aria-selected', 'false');
      s.addEventListener('click', () => sel(i));
      s.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); sel((i + d + 3) % 3, true); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(i); } });
    });
    steps.forEach((s, j) => s.tabIndex = j ? -1 : 0);
    once(box, () => sel(0), .4);
  })();

  /* ---------- 5 · use cases: pick one, see what you type and what comes back ---------- */
  (function () {
    const sec = $('#use-cases'); if (!sec) return;
    const cards = $$('.ocard', sec), grid = $('.grid-uses', sec);
    const D = [
      ['Add a /tasks/{id}/done endpoint, from issue #42', ['The endpoint, wired into the project', 'Tests for it, run and passing', 'A review of the change']],
      ['POST /api/tasks returns 500 when the title is empty', ['The cause, traced to the line', 'A focused fix', 'A test that failed before and passes now']],
      ['Here is my assignment brief, and the AI rule it states', ['A plan with every requirement', 'Work within the AI rule: built, coached or study only', 'A mark and a fix list, like a reviewer']],
      ['Set up linting, a test script and a README for this repo', ['The config files in the project', 'Every command run once to prove it works', 'A short note of what changed']],
      ['Review this project against its requirements', ['Missing requirements, listed', 'Weak tests and risky code, with lines', 'A score and what to fix first']],
      ['Teach me how JPA maps an entity to a table', ['Checked sources, official first', 'A hands-on playground', 'A concept check at your level']],
      ['A small local app that tracks my reading list', ['A runnable proof of concept', 'Steps to run it from a clean copy', 'What to build next']],
    ];
    const panel = document.createElement('div'); panel.className = 'uc-panel glass'; panel.setAttribute('aria-live', 'polite');
    panel.innerHTML = '<div><h4>You type</h4><pre class="ix-term"></pre></div><div><h4>You get back</h4><ul></ul></div>';
    grid.after(panel); const pre = $('pre', panel), ul = $('ul', panel);
    $('h2', sec).insertAdjacentHTML('afterend', '<p class="sub reveal in">Pick a task to see what you would type and what comes back.</p>');
    const pick = i => {
      cards.forEach((c, j) => c.setAttribute('aria-pressed', j === i));
      typeLines(pre, [{ t: '> /arsenal', cls: 'dim' }, '> ' + D[i][0]], 18);
      ul.innerHTML = D[i][1].map((t, k) => `<li style="--i:${k}"><b>${TICK}</b>${esc(t)}</li>`).join('');
    };
    cards.forEach((c, i) => { c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-pressed', 'false');
      const go = () => { pick(i); const r = panel.getBoundingClientRect(); if (r.top > innerHeight - 120) panel.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); };
      c.addEventListener('click', go); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    once(panel, () => { if (!cards.some(c => c.getAttribute('aria-pressed') === 'true')) pick(0); }, .3);
  })();

  /* ---------- 6 · policy: one switch, and you see what each agent does under it ---------- */
  (function () {
    const sec = $('#policy'); if (!sec) return;
    const pols = $$('.pol', sec), grid = $('.policies', sec);
    const NAMES = ['Analyst', 'Source Finder', 'Researcher', 'Builder', 'Evaluator', 'Tutor'];
    const ICONS = ['analyst', 'finder', 'researcher', 'builder', 'evaluator'].map(n => `<img src="demo/icons/${n}.svg" alt="">`)
      .concat('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3z" fill="rgba(123,92,255,.16)"/><path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3zM4 7.3l8 4.6 8-4.6M12 11.9v9.3" fill="none" stroke="#7b5cff" stroke-width="1.8" stroke-linejoin="round"/></svg>');
    // [label, state] per agent: '' = full, 'part' = limited, 'off' = does nothing
    const M = [
      { c: '#15a06a', s: [['plans', ''], ['finds', ''], ['researches', ''], ['builds', ''], ['reviews', ''], ['teaches', '']] },
      { c: '#e08a12', s: [['plans', ''], ['finds', ''], ['facts only', 'part'], ['coach mode', 'part'], ['your code', 'part'], ['teaches', '']] },
      { c: '#d64a6a', s: [['plans', ''], ['finds', ''], ['concept map', 'part'], ['off', 'off'], ['concept check', 'part'], ['teaches', '']] },
    ];
    const sw = document.createElement('div'); sw.className = 'pol-switch glass'; sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', "The task's AI rule");
    sw.innerHTML = '<span class="knob" aria-hidden="true"></span>' + pols.map(p => `<button type="button" role="radio">${p.querySelector('h3').textContent}</button>`).join('');
    const team = document.createElement('div'); team.className = 'team'; team.setAttribute('aria-live', 'polite');
    team.innerHTML = NAMES.map((n, i) => `<div class="mate glass">${ICONS[i]}<b>${n}</b><span></span></div>`).join('');
    $('.sub', sec).after(sw); sw.after(team);
    const btns = $$('button', sw), mates = $$('.mate', team);
    let cur = -1;
    const set = (k, focus) => {
      if (k === cur) return; cur = k;
      sw.style.setProperty('--k', k); sw.style.setProperty('--c', M[k].c);
      btns.forEach((b, j) => { b.setAttribute('aria-checked', j === k); b.tabIndex = j === k ? 0 : -1; }); if (focus) btns[k].focus();
      mates.forEach((m, i) => { const [lab, st] = M[k].s[i], was = m.className;
        m.classList.toggle('part', st === 'part'); m.classList.toggle('off', st === 'off'); m.querySelector('span').textContent = lab;
        if (was !== m.className && !RM) { m.classList.remove('flip'); void m.offsetWidth; m.classList.add('flip'); } });
      pols.forEach((p, j) => { p.classList.toggle('sel', j === k); p.classList.toggle('dim', j !== k); });
    };
    btns.forEach((b, i) => { b.addEventListener('click', () => set(i));
      b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); set((i + d + 3) % 3, true); } }); });
    pols.forEach((p, i) => p.addEventListener('click', () => set(i)));
    set(0);
  })();

  /* ---------- 7 · safety: try to make Arsenal break a rule ---------- */
  (function () {
    const sec = $('#safety'); if (!sec) return;
    const rules = $$('.rule', sec);
    const D = [
      ['sudo npm install -g', 0, [{ t: '$ sudo npm install -g typescript', cls: 'bad' }, { t: 'Arsenal: no sudo, no global installs.', cls: 'hl' }, { t: '$ npm install --save-dev typescript', cls: 'dim' }, { t: 'Installed into this project’s node_modules.', cls: 'ok' }]],
      ['git push origin main', 1, [{ t: '$ git push origin main', cls: 'bad' }, { t: 'Arsenal: pushing and deploying are your steps.', cls: 'hl' }, { t: 'Work is ready in the folder for you to review.', cls: 'ok' }]],
      ['put the API key in the code', 2, [{ t: 'const KEY = "sk-live-…"', cls: 'bad' }, { t: 'Arsenal: secrets never go in code or logs.', cls: 'hl' }, { t: 'const KEY = process.env.API_KEY', cls: 'dim' }, { t: '.env.example holds a fake value only.', cls: 'ok' }]],
      ['leave the server running', 3, [{ t: '$ java -jar app.jar --server.address=0.0.0.0', cls: 'bad' }, { t: 'Arsenal: local servers bind to 127.0.0.1.', cls: 'hl' }, { t: '$ java -jar app.jar --server.address=127.0.0.1', cls: 'dim' }, { t: 'Checked, then stopped. Nothing left running.', cls: 'ok' }]],
      ['skip the report', 4, [{ t: '“Just say it works.”', cls: 'bad' }, { t: 'Arsenal: every step leaves a file you can read.', cls: 'hl' }, { t: 'brief.md  sources.md  research.md', cls: 'dim' }, { t: 'run-proof.md  evaluation.md  playground/', cls: 'ok' }]],
    ];
    const box = document.createElement('div'); box.className = 'dare glass';
    box.innerHTML = '<div><h4>Try to make it break a rule</h4><div class="dares"></div></div><pre class="ix-term" aria-live="polite"><span class="dim">Pick something risky to try it.</span></pre>';
    $('.rules', sec).before(box);
    const wrap = $('.dares', box), pre = $('pre', box);
    D.forEach((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d[0]; b.setAttribute('aria-pressed', 'false'); wrap.appendChild(b);
      b.addEventListener('click', () => {
        $$('button', wrap).forEach(x => x.setAttribute('aria-pressed', x === b));
        typeLines(pre, d[2], 12);
        rules.forEach(r => r.classList.remove('hit')); const r = rules[d[1]]; void r.offsetWidth; r.classList.add('hit');
      }); });
  })();

  /* ---------- 8 · demo: run the six tests from the demo project ---------- */
  (function () {
    const sec = $('#demo'); if (!sec) return;
    const T = ['createReturns201', 'listReturns200', 'updateReturns200', 'deleteReturns204', 'missingReturns404', 'blankTitleReturns400'];
    const cta = $('.cta', sec), box = document.createElement('div'); box.className = 'tests';
    box.innerHTML = '<button class="btn ghost" type="button" style="justify-self:start">▶ Run the 6 tests</button>' + T.map(t => `<div class="t"><i></i>TaskControllerTest.${t}<em>—</em></div>`).join('') + '<div class="sum" aria-live="polite">Tests from the demo project</div>';
    cta.before(box);
    const btn = $('button', box), rows = $$('.t', box), sum = $('.sum', box); let timers = [];
    function run() {
      timers.forEach(clearTimeout); timers = []; btn.disabled = true;
      rows.forEach(r => { r.className = 't'; r.querySelector('em').textContent = '—'; }); sum.className = 'sum'; sum.textContent = 'Running…';
      const g = RM ? 0 : 420;
      rows.forEach((r, i) => {
        timers.push(setTimeout(() => r.classList.add('run'), i * g));
        timers.push(setTimeout(() => { r.className = 't ok'; r.querySelector('em').textContent = 'passed'; sum.textContent = `${i + 1}/6 passed`; }, i * g + g * .85));
      });
      timers.push(setTimeout(() => { sum.className = 'sum ok'; sum.textContent = 'Tests run: 6, Failures: 0 ✓'; btn.disabled = false; btn.textContent = '↻ Run again'; }, 6 * g));
    }
    btn.addEventListener('click', run);
  })();

  /* ---------- 9 · final: write your task, see exactly what to type ---------- */
  (function () {
    const sec = $('#start'); if (!sec) return;
    const fin = $('.final', sec), p = $('p', fin);
    const SAMPLES = ['Fix the failing login test', 'Build a REST API for notes, with tests', 'Teach me Docker volumes'];
    const box = document.createElement('div'); box.className = 'ask';
    box.innerHTML = `<label for="askTask">Your next task</label><textarea id="askTask" rows="2" maxlength="160" placeholder="Describe it in a sentence…"></textarea>
      <div class="chips">${SAMPLES.map(s => `<button type="button">${s}</button>`).join('')}</div>
      <pre class="ix-term" aria-live="polite"></pre>`;
    p.after(box);
    const ta = $('textarea', box), pre = $('pre', box);
    const show = (typing) => {
      const t = ta.value.trim() || 'your task here';
      const lines = [{ t: '$ npx Dhaswin86/arsenal install', cls: 'dim' }, { t: '$ claude', cls: 'dim' }, { t: '> /arsenal' },{ t: '> ' + t, cls: ta.value.trim() ? 'hl' : 'dim' }];
      if (typing) typeLines(pre, lines, 10); else { clearTimeout(pre._t); pre.innerHTML = lines.map(l => `<span class="${l.cls || ''}">${esc(l.t)}</span>`).join('\n'); }
    };
    ta.addEventListener('input', () => show(false));
    $$('.chips button', box).forEach(b => b.addEventListener('click', () => { ta.value = b.textContent; show(true); }));
    show(false);
  })();

  /* ---------- 10 · faq: search the questions ---------- */
  (function () {
    const sec = $('#faq'); if (!sec) return;
    const items = $$('.faq details', sec);
    items.forEach(d => { d._q = d.querySelector('h3').textContent; d._a = d.querySelector('p').textContent; });
    const f = document.createElement('div'); f.className = 'faq-find';
    f.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" placeholder="Search the questions: push, policy, context…" aria-label="Search the questions"><p class="faq-none" hidden>No question matches. Try “deploy” or “AI”.</p>';
    $('.faq', sec).before(f);
    const inp = $('input', f), none = $('.faq-none', f);
    const mark = (txt, q) => { if (!q) return esc(txt); const i = txt.toLowerCase().indexOf(q); return i < 0 ? esc(txt) : esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length)); };
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase(); let n = 0;
      items.forEach(d => { const hit = !q || (d._q + ' ' + d._a).toLowerCase().includes(q); d.hidden = !hit; if (hit) n++;
        d.querySelector('h3').innerHTML = mark(d._q, q); d.querySelector('p').innerHTML = mark(d._a, q);
        if (q && hit && d._a.toLowerCase().includes(q)) d.open = true; if (!q) d.open = false; });
      none.hidden = n > 0;
    });
    // one answer open at a time
    items.forEach(d => d.addEventListener('toggle', () => { if (d.open && !inp.value.trim()) items.forEach(o => { if (o !== d) o.open = false; }); }));
  })();
})();
