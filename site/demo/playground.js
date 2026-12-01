/* Arsenal playground page: one run's playground in a sandboxed frame, with a small header.
   A separate page from the dashboard. It only reads; the playground itself never gets this page's origin. */
const API = { runs: 'data/runs.json', run: id => 'data/run-' + id + '.json', play: id => 'play/' + id + '/index.html' };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GLYPH = '<svg class="cube-ico" viewBox="0 0 24 24" aria-hidden="true"><path class="cf" d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3z"/><path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3zM4 7.3l8 4.6 8-4.6M12 11.9v9.3"/></svg>';
const asked = new URLSearchParams(location.search).get('run');
let runId = asked !== null && /^\d+$/.test(asked) ? +asked : null, lastHead = '', lastFrame = '';

function empty(title, line, busy) {
  return `<div class="play-stage"><div class="play-empty" id="empty"><span class="glyph cube-tile${busy ? ' busy' : ''}">${GLYPH}</span><b>${esc(title)}</b><span>${esc(line)}</span></div></div>`;
}
function head(run, p) {
  const n = (p.activities || []).length;
  return `<div class="play-head"><h1>${esc(p.title || run.title || 'Playground')}</h1>
    <div class="chips">${(p.concepts || []).map(c => `<span class="chipx">${esc(c)}</span>`).join('')}
      ${n ? `<span class="tag go">${n} activities</span>` : ''}${p.minutes ? `<span class="tag idle">${esc(p.minutes)} min</span>` : ''}</div>
    ${p.hasFile ? `<a class="btn-pill sm" id="full" href="${API.play(runId)}" target="_blank" rel="noopener">Open full screen</a>` : ''}</div>`;
}
async function tick() {
  try {
    const rs = await (await fetch(API.runs)).json();
    const withPlay = rs.filter(r => r.playground && r.playground.state !== 'none');
    if (runId === null || !rs.some(r => r.id === runId)) runId = withPlay.length ? withPlay[0].id : (rs[0] ? rs[0].id : null);
    const sel = $('#runSel'), here = rs.find(r => r.id === runId);
    // the picker lists the runs that have a playground, newest first; the run that was asked for is always in it
    const listed = withPlay.some(r => r.id === runId) || !here ? withPlay : [here, ...withPlay];
    const opts = listed.map(r => `<option value="${r.id}">${esc(r.title)}${r.playground && r.playground.state !== 'none' ? '' : ' (no playground)'}</option>`).join('');
    if (sel.innerHTML !== opts) sel.innerHTML = opts;
    if (runId !== null) sel.value = runId;
    $('#back').href = 'index.html';
    if (!here) { show('none', empty('No runs yet', 'Start one with /arsenal in Claude Code.')); return done(true); }
    const run = await (await fetch(API.run(runId))).json(), p = run.playground || { state: 'none' };
    document.title = (p.title || run.title || 'Playground') + ' · Arsenal playground';
    if (p.hasFile && p.state !== 'running') {
      const h = head(run, p), f = runId + '|' + (p.finished || '') ;
      if (lastFrame !== f) {      // (re)load the frame only when the run or the finished file changes
        $('#main').innerHTML = `<div class="play-stage play-fill"><iframe id="play" sandbox="allow-scripts allow-popups" referrerpolicy="no-referrer"
          title="Playground: ${esc(p.title || run.title || '')}"></iframe></div>`;
        lastFrame = f; lastHead = h;
        // Load the file as text into srcdoc, not by address: a sandboxed frame has no origin, so hosts that
        // send "X-Frame-Options: SAMEORIGIN" (most static hosts) would refuse to show it. The meta tag keeps
        // the playground offline, as the viewer's own server does with a header.
        const frame = $('#play'), url = API.play(runId);
        const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:">`;
        fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
          .then(t => { if ($('#play') === frame) frame.srcdoc = CSP + t; })
          .catch(() => { if ($('#play') === frame) frame.src = url; });
      }
      fullLink(true);
    } else if (p.state === 'running') {
      show('running', head(run, p) + empty('The Tutor is making your playground', 'This page opens it by itself when it is ready.', true));
    } else if (p.state === 'skipped') {
      show('skipped', empty('No playground for this run', p.summary || 'The Tutor was skipped.'));
    } else if (p.state === 'error') {
      show('error', empty('The playground could not be made', p.summary || 'Run the Tutor again from Claude Code.'));
    } else {
      show('none', empty('No playground yet', 'In Claude Code, say: /arsenal make the playgrounds. Every assignment gets one.'));
    }
    if (!(p.hasFile && p.state !== 'running')) fullLink(false);
    done(true);
  } catch (e) { done(false); }
}
/* the playground fills the page; "Open full screen" lives in the top bar */
function fullLink(on) {
  const a = $('#full');
  a.hidden = !on;
  if (on) a.href = API.play(runId);
}
function show(kind, html) {
  const key = kind + '|' + runId + '|' + html.length;
  if (lastFrame === key) return;
  $('#main').innerHTML = html; lastFrame = key; lastHead = '';
}
function done(ok) { $('#live').classList.toggle('off', !ok); $('#live span').textContent = ok ? 'live' : 'offline'; }
$('#runSel').addEventListener('change', e => {
  runId = +e.target.value; lastFrame = '';
  try { history.replaceState(null, '', 'playground.html?run=' + runId); } catch (err) {}
  tick();
});
tick(); setInterval(tick, 3000);

/* the logo's eyes: they look toward the pointer the way the hero robot's head does, and blink when it blinks
   (or on their own every few seconds on pages without the robot) */
(function () {
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let gx = 0, gy = 0, tx = 0, ty = 0, last = performance.now();
  const blink = () => {
    last = performance.now();
    document.querySelectorAll('.alogo').forEach(l => { l.classList.add('blink'); setTimeout(() => l.classList.remove('blink'), 150); });
  };
  window.addEventListener('arsenal:blink', blink);
  setInterval(() => { if (performance.now() - last > 4500 + Math.random() * 2000) blink(); }, 700);
  if (reduce) return;
  window.addEventListener('pointermove', e => { gx = e.clientX / window.innerWidth * 2 - 1; gy = e.clientY / window.innerHeight * 2 - 1; });
  let lastT = performance.now();
  (function frame(now) {
    now = now || performance.now(); const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const ke = 1 - Math.exp(-dt * 3.6); tx += (gx - tx) * ke; ty += (gy - ty) * ke;
    document.querySelectorAll('.alogo .ae-look').forEach(g => g.setAttribute('transform', `translate(${(tx * 9).toFixed(2)} ${(ty * 5).toFixed(2)})`));
    requestAnimationFrame(frame);
  })();
})();
