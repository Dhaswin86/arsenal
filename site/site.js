/* Arsenal start page: interactions. Every control works with a mouse, touch and the keyboard.
   Scroll progress comes from GSAP ScrollTrigger when it loaded, otherwise from a plain scroll listener. */
(function () {
  const html = document.documentElement, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const RM = html.classList.contains('rm'), CINE = html.classList.contains('cine'), SWIPE = html.classList.contains('swipe');
  const MOBILE = matchMedia('(max-width: 899px)').matches || matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const vt = fn => (document.startViewTransition && !RM ? document.startViewTransition(fn) : fn());
  if (!document.startViewTransition) html.classList.add('no-vt');

  /* scroll progress of an element: 0 when `start` is met, 1 at `end` (ScrollTrigger syntax) */
  function progress(el, start, end, cb) {
    if (window.ScrollTrigger && window.gsap) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.create({ trigger: el, start, end, onUpdate: s => cb(s.progress), onRefresh: s => cb(s.progress) }); return; }
    const parse = (str, h, vh) => { const [a, b] = str.split(' '); const f = x => (x === 'top' ? 0 : x === 'bottom' ? 1 : x === 'center' ? .5 : parseFloat(x) / 100); return [f(a) * h, f(b) * vh]; };
    const run = () => { const r = el.getBoundingClientRect(), vh = innerHeight; const [e1, v1] = parse(start, r.height, vh), [e2, v2] = parse(end, r.height, vh);
      const p0 = r.top + e1 - v1, p1 = r.top + e2 - v2; cb(clamp(p0 / (p0 - p1 || 1), 0, 1)); };
    addEventListener('scroll', () => requestAnimationFrame(run), { passive: true }); addEventListener('resize', run); run();
  }

  /* typing that stays: types at a readable pace once, then the lines remain */
  function typeLines(pre, lines, opts) {
    opts = opts || {};
    if (pre._typing) clearTimeout(pre._typing);
    const html_ = l => l.cls ? `<span class="${l.cls}">${esc(l.t)}</span>` : esc(l.t || l);
    const all = lines.map(l => (typeof l === 'string' ? { t: l } : l));
    if (RM || opts.instant) { pre.innerHTML = all.map(html_).join('\n'); return; }
    let li = 0, ci = 0; pre.innerHTML = '';
    const step = () => {
      if (li >= all.length) { pre.innerHTML = all.map(html_).join('\n'); return; }
      const done = all.slice(0, li).map(html_).join('\n'), cur = all[li], part = (cur.t || '').slice(0, ci);
      pre.innerHTML = (done ? done + '\n' : '') + (cur.cls ? `<span class="${cur.cls}">${esc(part)}</span>` : esc(part)) + '<span class="cur"></span>';
      if (ci < (cur.t || '').length) { ci += 2; pre._typing = setTimeout(step, opts.speed || 26); } else { li++; ci = 0; pre._typing = setTimeout(step, 240); }
    };
    step();
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  /* ---------- buttons: energy from the click point ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn'); if (!b || RM) return;
    const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px');
    b.classList.remove('zap'); void b.offsetWidth; b.classList.add('zap');
  });
  /* copy: every command has its own button; big Install buttons copy the install command */
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const text = b.dataset.copy, lab = b.querySelector('.lab') || b, was = lab.textContent, big = b.classList.contains('btn');
    const ok = () => { if (big) { lab.textContent = (b.dataset.copyLabel || 'Copied') + ' ✓'; } else { b.classList.add('done'); lab.textContent = 'Copied'; }
      clearTimeout(b._t); b._t = setTimeout(() => { lab.textContent = was; b.classList.remove('done'); }, 1800); hero && hero.pulse(); };
    const fail = () => { const code = (b.closest('.cmd') || document).querySelector('code') || $('.hero .cmd code'); const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); lab.textContent = 'Press ⌘C'; setTimeout(() => (lab.textContent = was), 1800); };
    navigator.clipboard ? navigator.clipboard.writeText(text).then(ok, fail) : fail();
  }));

  /* ---------- navigation: transparent over the hero, a narrow graphite bar after; the energy bar marks the section ---------- */
  const nav = $('#nav'), ind = $('.nav-ind'), navLinks = $$('.nav-mid a');
  const onScrollNav = () => nav.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScrollNav, { passive: true }); onScrollNav();
  function markNav(id) {
    navLinks.forEach(a => a.classList.toggle('on', a.dataset.sec === id));
    const a = navLinks.find(x => x.dataset.sec === id);
    if (!a) { ind.style.opacity = 0; return; }
    ind.style.opacity = 1; ind.style.transform = `translateX(${a.offsetLeft + 12}px) scaleX(${a.offsetWidth - 24})`;
  }
  const secIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) markNav(e.target.id === 'policy' ? 'how' : e.target.id === 'start' ? '' : e.target.id); }), { rootMargin: '-48% 0px -48% 0px' });
  ['top', 'context', 'agents', 'demo', 'how', 'policy', 'safety', 'start'].forEach(id => secIO.observe(document.getElementById(id)));

  /* ---------- the logo robot: eyes follow, it blinks, and says hi after the first interaction ---------- */
  (function () {
    const logo = $('.alogo'), look = $('.ae-look', logo), brand = $('.brand');
    const blink = () => { logo.classList.add('blink'); setTimeout(() => logo.classList.remove('blink'), 140); };
    setInterval(() => Math.random() < .5 && blink(), 3200);
    const hi = () => { brand.classList.add('hi'); blink(); setTimeout(blink, 260); setTimeout(() => brand.classList.remove('hi'), 1800); };
    addEventListener('pointerdown', hi, { once: true }); addEventListener('keydown', hi, { once: true });
    if (RM || MOBILE) return;
    let gx = 0, gy = 0, x = 0, y = 0;
    addEventListener('pointermove', e => { gx = e.clientX / innerWidth * 2 - 1; gy = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    (function f() { x += (gx - x) * .08; y += (gy - y) * .08; look.setAttribute('transform', `translate(${(x * 9).toFixed(1)} ${(y * 5).toFixed(1)})`); requestAnimationFrame(f); })();
  })();

  /* ---------- 1 hero: the 3D scene; the core is a real button that sits over the 3D core ---------- */
  const heroSec = $('#top'), heroHost = $('#heroScene'), coreHit = $('#coreHit');
  const has3d = !!(window.ArsenalWorld && ArsenalWorld.supported());
  html.classList.add(has3d ? 'has3d' : 'no3d');
  let hero = null;
  if (has3d) {
    hero = ArsenalWorld.hero(heroHost, { reduce: RM, mobile: MOBILE, onCore: (x, y, r) => {
      coreHit.style.left = heroHost.offsetLeft + x + 'px'; coreHit.style.top = heroHost.offsetTop + y + 'px';
      const d = clamp(r * 2, 70, 150); coreHit.style.width = coreHit.style.height = d + 'px'; coreHit.style.margin = -d / 2 + 'px 0 0 ' + -d / 2 + 'px';
    } });
    if (!hero) { html.classList.replace('has3d', 'no3d'); }
  }
  if (!hero) {   // no 3D: the button sits over the CSS core in the poster
    const place = () => { coreHit.style.left = heroHost.offsetLeft + heroHost.offsetWidth * (MOBILE ? 0.5 : 0.7) + 'px'; coreHit.style.top = heroHost.offsetTop + heroHost.offsetHeight * 0.52 + 'px'; };
    place(); addEventListener('resize', place);
  }
  coreHit.addEventListener('pointerenter', () => hero && hero.hoverCore(true));
  coreHit.addEventListener('pointerleave', () => hero && hero.hoverCore(false));
  coreHit.addEventListener('focus', () => hero && hero.hoverCore(true));
  coreHit.addEventListener('blur', () => hero && hero.hoverCore(false));

  /* ---------- composer: grows out of the core (a shared-element view transition) ---------- */
  const dlg = $('#composer'), form = $('#composerForm'), taskText = $('#taskText');
  function openComposer() {
    coreHit.style.viewTransitionName = 'core';
    vt(() => { coreHit.style.viewTransitionName = 'none'; dlg.style.viewTransitionName = 'core'; dlg.showModal(); taskText.focus(); taskText.select(); });
  }
  function closeComposer(after) {
    const t = vt(() => { dlg.close(); dlg.style.viewTransitionName = 'none'; coreHit.style.viewTransitionName = 'core'; });
    const end = () => { coreHit.style.viewTransitionName = 'none'; after && after(); };
    t && t.finished ? t.finished.then(end, end) : end();
  }
  coreHit.addEventListener('click', openComposer);
  $$('.chip', dlg).forEach(c => c.addEventListener('click', () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true')));
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeComposer(() => coreHit.focus()); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const deploy = e.submitter && e.submitter.value === 'deploy';
    closeComposer(() => {
      if (!deploy) { coreHit.focus(); return; }
      const t = taskText.value.trim() || 'your task';
      $('.measure').textContent = 'TASK · ' + (t.length > 46 ? t.slice(0, 44) + '…' : t).toUpperCase();
      hero && hero.pulse(); taskState = 'DEPLOYED';
      document.getElementById('context').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    });
  });

  /* ---------- 2 intake: drag a fragment into the core, press it, or just scroll ---------- */
  const frags = $$('.frag'), icore = $('#intakeCore'), ringsG = $('.rings', icore), stateEl = $('#intakeState'), led = $('#intakeLed'), soundBtn = $('#soundBtn');
  let loaded = 0, sound = false, actx = null, taskState = '';
  icore.dataset.n = 0;
  soundBtn.addEventListener('click', () => { sound = !sound; soundBtn.setAttribute('aria-pressed', sound); soundBtn.textContent = sound ? 'SOUND ON' : 'SOUND OFF'; if (sound && !actx) try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} });
  const blip = () => { if (!sound || !actx) return; const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(520 + loaded * 90, t); o.frequency.exponentialRampToValueAtTime(980 + loaded * 90, t + .12);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.08, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + .3); };
  function load(i, from) {
    const f = frags[i]; if (!f || f.classList.contains('in')) return;
    const fr = f.getBoundingClientRect(), cr = icore.getBoundingClientRect();
    const dx = cr.left + cr.width / 2 - (fr.left + fr.width / 2), dy = cr.top + cr.height / 2 - (fr.top + fr.height / 2);
    const start = from || getComputedStyle(f).transform;
    const finish = () => {
      f.classList.add('in'); f.disabled = true; f.setAttribute('aria-label', f.textContent.trim() + ' loaded');
      loaded++; icore.dataset.n = loaded;
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', 100); c.setAttribute('cy', 100); c.setAttribute('r', 46 + loaded * 9);
      c.setAttribute('stroke-width', loaded % 2 ? 1.6 : 1); c.setAttribute('stroke-dasharray', ['', '3 5', '24 6', '1 4', '60 10'][loaded - 1]); c.setAttribute('opacity', .4 + loaded * .1); if (loaded % 2 === 0) c.style.stroke = 'var(--amber)';
      c.classList.add('new'); ringsG.appendChild(c);
      icore.classList.remove('pulse'); void icore.offsetWidth; icore.classList.add('pulse');
      $('.ic-glow', icore).style.width = $('.ic-glow', icore).style.height = 32 + loaded * 4 + '%';
      led.className = 'led ' + (loaded < 5 ? 'amber' : 'cobalt');
      stateEl.textContent = loaded < 5 ? `LOADING ${loaded}/5` : 'CONTEXT LOADED';
      blip(); hero && hero.addRing();
    };
    if (RM || !f.animate) return finish();
    f.style.transform = '';
    f.animate([{ transform: start === 'none' ? 'none' : start, opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.6,0,.3,1)' }).onfinish = finish;
  }
  frags.forEach((f, i) => {
    let sx = 0, sy = 0, moved = false, dragging = false;
    f.addEventListener('pointerdown', e => { if (f.classList.contains('in')) return; sx = e.clientX; sy = e.clientY; moved = false; dragging = true; f.setPointerCapture(e.pointerId); });
    f.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true; f.classList.add('drag'); f.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`; });
    const up = e => {
      if (!dragging) return; dragging = false; f.classList.remove('drag');
      if (!moved) return;
      const cr = icore.getBoundingClientRect(), near = Math.hypot(e.clientX - (cr.left + cr.width / 2), e.clientY - (cr.top + cr.height / 2)) < cr.width * 0.5;
      if (near) load(i, f.style.transform); else f.style.transform = '';
    };
    f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
    f.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); return; } load(i); });
  });
  // scrolling through the chamber loads the fragments one by one (never unloads)
  progress($('#context'), CINE ? 'top top' : 'top 60%', CINE ? 'bottom bottom' : 'bottom 70%', p => { const want = Math.min(5, Math.floor(p * 6.2)); let d = 0; for (let i = 0; i < want; i++) if (!frags[i].classList.contains('in') && !frags[i]._q) { frags[i]._q = 1; setTimeout(() => { frags[i]._q = 0; load(i); }, d); d += 170; } });

  /* ---------- 3 orchestration ---------- */
  const orch = $('#agents'), stationsEl = $('#stations'), stations = $$('.station'), railLis = $$('.rail li'), orchHost = $('#orchScene');
  let chamber = null, curK = -1, lastS = 0, lastDone = false; const flagsNow = {};
  const mountChamber = () => { if (chamber || !has3d) return; if (document.fonts && document.fonts.status !== 'loaded') { document.fonts.ready.then(mountChamber); return; } chamber = ArsenalWorld.chamber(orchHost, { reduce: RM, mobile: SWIPE }); if (!chamber) return; if (!CINE && !SWIPE) chamber.setDone(1); if (SWIPE) chamber.jumpS(Math.max(0, curK)); if (CINE) { chamber.jumpS(lastS); chamber.setDone(lastDone); } Object.keys(flagsNow).forEach(k => chamber.set(k, flagsNow[k])); };
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); 'requestIdleCallback' in window ? requestIdleCallback(mountChamber, { timeout: 600 }) : setTimeout(mountChamber, 100); } }, { rootMargin: '900px 0px' }).observe(orch);
  if (!has3d) orchHost.style.display = CINE ? '' : 'none';
  const setFlag = (k, v) => { flagsNow[k] = v; chamber && chamber.set(k, v); };
  function activate(k) {
    if (k === curK) return; curK = k;
    stations.forEach((s, i) => s.classList.toggle('on', i === k));
    railLis.forEach((l, i) => { l.classList.toggle('on', i === k); l.classList.toggle('past', i < k); });
    stationEnter(k);
  }
  const entered = new Set();
  function stationEnter(k) {
    if (entered.has(k)) return; entered.add(k);
    if (k === 3) { const pre = $('#st-3 .term pre'); typeLines(pre, $('#st-3 .term').dataset.lines.split('|').map((t, i) => (i === 0 ? { t, cls: 'dim' } : i === 3 ? { t, cls: 'ok' } : t))); }
  }
  if (CINE) {
    progress(orch, 'top top', 'bottom bottom', p => {
      const q = clamp(p / 0.88, 0, 1), S = clamp(q * 6 - 0.5, 0, 5), k = Math.round(S);
      activate(k); $('.rail').style.setProperty('--p', q.toFixed(4));
      const isDone = p > 0.9; orch.classList.toggle('done', isDone);
      // the camera rests at each station for most of its stretch, then travels to the next
      const f0 = Math.floor(S), fr = S - f0, ease = x => x * x * (3 - 2 * x), Sc = Math.min(5, f0 + ease(clamp((fr - 0.32) / 0.36, 0, 1)));
      lastS = Sc; lastDone = isDone;
      if (chamber) { chamber.setS(Sc); chamber.setDone(isDone); }
      taskState = isDone ? 'DONE' : ['WITH ANALYST', 'WITH SOURCE FINDER', 'WITH RESEARCHER', 'WITH BUILDER', 'WITH EVALUATOR', 'WITH TUTOR'][k];
    });
  } else {
    stations.forEach((s, i) => s.classList.add('on'));
    if (SWIPE) {
      const dots = $('.swipe-dots'); stations.forEach(() => dots.appendChild(document.createElement('i')));
      const pick = () => { const w = stations[0].offsetWidth + 12, k = clamp(Math.round(stationsEl.scrollLeft / w), 0, 5); [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k)); if (k !== curK) { curK = k; stationEnter(k); chamber && chamber.setS(k); } };
      stationsEl.addEventListener('scroll', () => requestAnimationFrame(pick), { passive: true }); pick();
      new IntersectionObserver(es => es.forEach(e => e.isIntersecting && stationEnter(+e.target.dataset.k)), { threshold: .5 }).observe(stations[3]);
    } else stations.forEach((s, i) => stationEnter(i));
  }
  // analyst: explode the plan (hover previews it, a press pins it)
  (function () {
    const w = $('#st-0 .w-plan'), b = $('.w-btn', w); let pinned = false;
    const set = on => { w.classList.toggle('open', on); setFlag('explode', on); };
    b.addEventListener('click', () => { pinned = !pinned; b.setAttribute('aria-pressed', pinned); set(pinned); });
    w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(true); });
    w.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pinned) set(false); });
  })();
  // source finder: the constellation; point at a source to see what it connects to
  (function () {
    const box = $('#st-1 .w-const'), svg = $('svg', box), keys = $('.const-keys', box), note = $('.const-note', box), linksG = $('.links', svg);
    const N = [{ l: 'task core', x: 50, y: 48, core: 1 }, { l: 'REST guide', x: 14, y: 18 }, { l: 'JPA guide', x: 84, y: 18 }, { l: 'MVC validation', x: 12, y: 74 },
      { l: 'Error responses', x: 86, y: 74 }, { l: 'MockMvc', x: 50, y: 92 }, { l: 'pom.xml', x: 50, y: 8 }];
    const L = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 3], [2, 6], [3, 4], [5, 1], [4, 5]];
    const lines = L.map(([a, b]) => { const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('x1', N[a].x * 3.2); ln.setAttribute('y1', N[a].y * 1.5); ln.setAttribute('x2', N[b].x * 3.2); ln.setAttribute('y2', N[b].y * 1.5); linksG.appendChild(ln); return ln; });
    const btns = N.map((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n.l; b.style.left = n.x + '%'; b.style.top = n.y + '%'; if (n.core) b.classList.add('core'); keys.appendChild(b);
      b.addEventListener('pointerenter', () => hl(i)); b.addEventListener('focus', () => hl(i)); b.addEventListener('click', () => hl(i)); return b; });
    function hl(i) {
      const rel = new Set([i]); L.forEach(([a, b], j) => { const on = a === i || b === i; lines[j].classList.toggle('lit', on); if (on) { rel.add(a); rel.add(b); } });
      btns.forEach((b, j) => b.classList.toggle('lit', rel.has(j) && j !== i));
      note.textContent = N[i].l.toUpperCase() + ' → ' + [...rel].filter(j => j !== i).map(j => N[j].l).join(' · ');
    }
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / (r.height - 26) * 100;
      let best = 0, bd = 1e9; N.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = i; } }); hl(best); });
  })();
  // researcher: switch to path B briefly; the system compares and keeps path A
  (function () {
    const w = $('#st-2 .w-paths'), bs = $$('.seg button', w), cells = $$('.cmp td', w), verdict = $('.verdict', w); let t = 0;
    const show = p => { bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p)); cells.forEach(td => { const v = td.dataset[p]; td.textContent = v === 'yes' ? '✓ YES' : '✗ NO'; td.classList.toggle('no', v !== 'yes'); }); setFlag('path', p); };
    show('a');
    bs.forEach(b => b.addEventListener('click', () => {
      clearTimeout(t); show(b.dataset.p);
      if (b.dataset.p === 'a') { verdict.classList.remove('busy'); verdict.textContent = 'LOCKED · PATH A'; return; }
      verdict.classList.add('busy'); verdict.textContent = 'COMPARING…';
      t = setTimeout(() => { verdict.textContent = 'PATH A WINS · 3 OF 3 CHECKS'; t = setTimeout(() => { show('a'); verdict.classList.remove('busy'); verdict.textContent = 'LOCKED · PATH A'; }, 1800); }, 900);
    }));
  })();
  // builder: press a file for its summary
  (function () {
    const note = $('#st-3 .mod-note'), mods = $$('#st-3 .mod');
    mods.forEach(m => m.addEventListener('click', () => { mods.forEach(x => x.classList.toggle('lit', x === m)); note.textContent = m.textContent + ' · ' + m.dataset.s; note.classList.add('on'); }));
  })();
  // evaluator: break the build, watch it get caught, restore it
  (function () {
    const out = $('#evalOut'), brk = $('#breakBtn'), fix = $('#fixBtn'), st = $('#st-4');
    const good = [{ t: '6/6 tests passed', cls: 'ok' }, 'Clean-copy run passed', 'Requirements verified'];
    typeLines(out, good, { instant: true });
    brk.addEventListener('click', () => {
      st.classList.add('broken'); setFlag('broken', true); brk.disabled = true; fix.disabled = false; fix.focus();
      typeLines(out, [{ t: '5/6 tests passed', cls: 'bad' }, { t: '✗ blankTitleReturns400: expected 400, got 201', cls: 'bad' }, '→ TaskController.java: @Valid is missing'], { speed: 14 });
    });
    fix.addEventListener('click', () => { st.classList.remove('broken'); setFlag('broken', false); fix.disabled = true; brk.disabled = false; brk.focus(); typeLines(out, good, { speed: 14 }); });
  })();
  // tutor: build view or explain view
  (function () {
    const w = $('#st-5 .w-explain'), bs = $$('.seg button', w);
    bs.forEach(b => b.addEventListener('click', () => { const ex = b.dataset.v === 'explain'; bs.forEach(x => x.setAttribute('aria-pressed', x === b)); w.classList.toggle('explain', ex); setFlag('explain', ex); }));
  })();

  /* ---------- 4 viewer: pick an agent to see its hand-off (layout transitions, nothing is torn down) ---------- */
  (function () {
    const D = [
      { f: 'brief.md', s: '9 checklist items, 2 deliverables, 4 questions.', l: '- [x] POST /api/tasks returns 201 + Location\n- [x] GET /api/tasks/1 returns 200 + JSON\n- [x] Blank title returns 400\n- [x] Missing id returns 404' },
      { f: 'sources.md', s: '12 sources, all official, no gaps.', l: '1. Building a RESTful Web Service · spring.io\n2. Accessing Data with JPA · spring.io\n4. Spring MVC Validation · docs.spring.io\n7. MockMvc · docs.spring.io' },
      { f: 'research.md', s: '10 facts, 9 cross-checked. An 8-file build plan.', l: 'F2 @RestController returns JSON\nF4 @Valid failure → 400\nF6 ProblemDetail gives RFC 9457 error bodies\nF7 ResponseEntity.created(uri) → 201 + Location' },
      { f: 'process/run-proof.md', s: 'API built. 6/6 tests pass. Clean-copy run passes.', l: '$ ./mvnw -q test          Tests run: 6, Failures: 0\n$ curl -X POST /api/tasks  201 Created\n$ curl /api/tasks/999      404 ProblemDetail\nClean copy: README steps  pass' },
      { f: 'evaluation.md', s: '91/100 PASS. 2 small fixes.', l: '1. TaskController: take a TaskRequest record,\n   not the Task entity, so clients cannot set id\n2. TaskControllerTest: assert the 400 body\n   names the title field' },
      { f: 'playground/', s: 'One request, the whole stack: 6 activities.', l: '- Trace one POST through twelve hops\n- Predict the status code across seven requests\n- Map the entity, watch the CREATE TABLE\n- Check yourself' },
    ];
    const app = $('#vapp'), bs = $$('.vtl button', app), f = $('#vFile'), s = $('#vSum'), l = $('#vLog');
    const pick = i => vt(() => { bs.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); f.textContent = D[i].f; s.textContent = D[i].s; l.textContent = D[i].l; });
    bs.forEach((b, i) => { b.addEventListener('click', () => pick(i));
      b.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (i + d + 6) % 6; bs[n].focus(); pick(n); }); });
    new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect(); app.classList.add('lit');
      const num = $('#vNum'); if (RM) return; const t0 = performance.now(); (function c(now) { const k = Math.min(1, (now - t0) / 1600); num.textContent = Math.round(91 * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(c); })(t0);
    }, { threshold: .35 }).observe(app);
  })();

  /* ---------- 5 install track ---------- */
  (function () {
    const tabs = $$('.track .step'), track = $('.track'), pre = $('#stepTerm pre'), panel = $('#stepTerm');
    const OUT = [
      [{ t: '$ npx Dhaswin86/arsenal install', cls: 'dim' }, 'Installed 6 agents in ~/.claude/agents', 'Installed the skill in ~/.claude/skills/arsenal', 'Installed the command at ~/.local/bin/arsenal', { t: 'Arsenal is installed. There is nothing to set up.', cls: 'ok' }],
      [{ t: '$ claude', cls: 'dim' }, '> /arsenal', 'Where is the assignment?', '> Build a Spring Boot REST API for tasks, with tests', { t: 'Analyst: 9 checks written to brief.md', cls: 'ok' }],
      [{ t: '$ arsenal view', cls: 'dim' }, { t: 'Viewer running at http://127.0.0.1:8860/', cls: 'ok' }, 'Analyst ✓  Source Finder ✓  Researcher ✓', 'Builder ✓  Evaluator ✓  Tutor ✓'],
    ];
    let cur = 0;
    const sel = (i, focus) => {
      cur = i; tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; }); if (focus) tabs[i].focus();
      track.style.setProperty('--s', i); panel.setAttribute('aria-labelledby', 'tab-' + i); typeLines(pre, OUT[i], { speed: 16 });
    };
    tabs.forEach((t, i) => { t.addEventListener('click', () => sel(i));
      t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); sel((i + d + 3) % 3, true); } }); });
    typeLines(pre, OUT[0], { instant: true });
  })();

  /* ---------- 6 policy lever ---------- */
  (function () {
    const lever = $('.lever'), rs = $$('[role=radio]', lever), sys = $('#ringSys'), lab = $('#polLabel'), txt = $('#polText');
    const M = { build: ['AI preferred', 'Builds, tests, and reviews.', 0, 'var(--cobalt)'], coach: ['AI not preferred', 'Plans, scaffolds, and teaches.', 1, 'var(--amber)'], research: ['AI banned', 'Research and learning only.', 2, 'var(--amber)'] };
    const set = (m, focus) => { const v = M[m]; rs.forEach(r => { const on = r.dataset.m === m; r.setAttribute('aria-checked', on); r.tabIndex = on ? 0 : -1; if (on && focus) r.focus(); });
      lever.style.setProperty('--k', v[2]); lever.style.setProperty('--kc', v[3]); sys.dataset.m = m; lab.textContent = v[0]; txt.textContent = v[1]; };
    rs.forEach((r, i) => { r.addEventListener('click', () => set(r.dataset.m));
      r.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); set(rs[(i + d + 3) % 3].dataset.m, true); } }); });
    // drag the knob along the slot
    const slot = $('.lever-slot');
    slot.addEventListener('pointerdown', e => { const go = ev => { const r = lever.getBoundingClientRect(); const k = clamp(Math.round(((ev.clientX - r.left) / r.width) * 3 - 0.5), 0, 2); set(['build', 'coach', 'research'][k]); };
      go(e); slot.setPointerCapture(e.pointerId); slot.onpointermove = go; slot.onpointerup = () => (slot.onpointermove = null); });
    set('build');
  })();

  /* ---------- 7 safety orbit: drag to turn, or pick a boundary ---------- */
  (function () {
    const o3 = $('.orbit-3d'), spin = $('.o-spin'), rings = $$('.o-ring'), bs = $$('.orbit-keys button'), say = $('#orbitSay');
    const T = ['Shipping stays under your control.', 'Arsenal never submits the work for you.', 'Everything stays inside the project.', 'Credentials remain in environment variables.'];
    let ry = 0, cur = 0;
    const sel = i => { cur = i; bs.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); rings.forEach((r, j) => r.classList.toggle('sel', j === i)); say.textContent = T[i]; };
    bs.forEach((b, i) => b.addEventListener('click', () => { sel(i); ry = -i * 40; spin.style.setProperty('--ry', ry + 'deg'); }));
    let sx = 0, base = 0, moved = false;
    o3.addEventListener('pointerdown', e => { sx = e.clientX; base = ry; moved = false; o3.setPointerCapture(e.pointerId); o3.classList.add('drag'); });
    o3.addEventListener('pointermove', e => { if (!o3.classList.contains('drag')) return; const d = e.clientX - sx; if (Math.abs(d) > 4) moved = true; ry = base + d * 0.6; spin.style.setProperty('--ry', ry + 'deg'); });
    const end = () => { if (!o3.classList.contains('drag')) return; o3.classList.remove('drag'); if (!moved) sel((cur + 1) % 4); else sel(((Math.round(-ry / 40) % 4) + 4) % 4); };
    o3.addEventListener('pointerup', end); o3.addEventListener('pointercancel', end);
    sel(0);
  })();

  /* ---------- 8 the core returns; its six layers align and lock ---------- */
  (function () {
    const fc = $('#finalCore'), ready = $('#ready');
    const set = p => { fc.style.setProperty('--p', p.toFixed(3)); const locked = p > 0.97; fc.classList.toggle('locked', locked); ready.classList.toggle('on', locked); if (locked) taskState = 'READY FOR REVIEW'; };
    if (RM) return set(1);
    set(0); progress($('#start'), 'top 90%', 'top 25%', set);
  })();

  /* ---------- the task tracker: where the task is right now ---------- */
  (function () {
    const tr = $('#tracker'), lab = $('#ttLabel'), ids = ['top', 'context', 'agents', 'demo', 'how', 'policy', 'safety', 'start'];
    const run = () => {
      const mid = innerHeight / 2; let pos = 0;
      ids.forEach((id, i) => { const r = document.getElementById(id).getBoundingClientRect(); if (r.top < mid) pos = i + clamp((mid - r.top) / r.height, 0, 1); });
      tr.style.setProperty('--tp', (pos / ids.length).toFixed(4)); tr.querySelector('.tt-line').style.setProperty('--tp', (pos / ids.length).toFixed(4));
      $('.tt-dot', tr).style.top = (pos / ids.length * 100).toFixed(2) + '%';
      tr.classList.toggle('show', scrollY > innerHeight * 0.6);
      const sec = ids[Math.min(ids.length - 1, Math.floor(pos))];
      lab.textContent = 'TASK · ' + (sec === 'top' ? (taskState === 'DEPLOYED' ? 'DEPLOYED' : 'WAITING') : sec === 'context' ? (loaded < 5 ? `CONTEXT ${loaded}/5` : 'CONTEXT LOADED') : sec === 'agents' ? (CINE ? taskState || 'WITH ANALYST' : 'WITH THE AGENTS') : sec === 'start' && taskState === 'READY FOR REVIEW' ? 'READY FOR REVIEW' : 'DONE · TESTED');
    };
    addEventListener('scroll', () => requestAnimationFrame(run), { passive: true }); run();
  })();

  // crossing the phone/desktop line changes the whole choreography: reload into the right mode
  const mq = matchMedia('(max-width: 899px)'); (mq.addEventListener ? mq.addEventListener('change', () => location.reload()) : mq.addListener(() => location.reload()));
})();
