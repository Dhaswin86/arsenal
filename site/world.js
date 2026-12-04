/* Arsenal start page: the two WebGL scenes (Three.js r128, global THREE).
   ArsenalWorld.hero(host, opts)    the robot on its platform, six orbiting agent modules, the task core
   ArsenalWorld.chamber(host, opts) six agent stations in a ring; the task core travels between them
   Both: capped pixel ratio, no real-time shadows, pause off screen and in hidden tabs, return null without WebGL. */
(function () {
  const W = (window.ArsenalWorld = {});
  const COBALT = 0x4d8dff, COBALT_HI = 0x9cc2ff, AMBER = 0xffb547, RED = 0xff5a52;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const outCubic = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const outBack = k => { k = clamp(k, 0, 1); const c = 1.4; k -= 1; return 1 + (c + 1) * k * k * k + c * k * k; };

  function webgl() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } }
  W.supported = () => !!window.THREE && webgl();

  // ---------- shared pieces ----------
  function renderer(host, maxDpr) {
    let r;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    r.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(r.domElement);
    return r;
  }
  // a dim graphite studio with a few bright strips, so metal and the white shell get real highlights
  function studioEnv(r) {
    const pm = new THREE.PMREMGenerator(r), st = new THREE.Scene();
    const g = new THREE.SphereGeometry(20, 32, 16), cols = [], top = new THREE.Color(0x2a3140), bot = new THREE.Color(0x050608);
    for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 20; const c = bot.clone().lerp(top, (y + 1) / 2); cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    st.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
    const strip = (x, y, z, w, h, c) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c })); p.position.set(x, y, z); p.lookAt(0, 0, 0); st.add(p); };
    strip(7, 7, 6, 10, 1.4, 0xffffff); strip(-9, 3, 4, 2, 9, 0xbfd3ff); strip(0, 11, -2, 14, 2, 0xeef2ff); strip(5, -1, -8, 6, 2, 0x4d8dff); strip(-6, -2, 7, 5, 1.2, 0xffb547);
    const tex = pm.fromScene(st, 0.03).texture; pm.dispose(); g.dispose();
    return tex;
  }
  let glowTex = null;
  function glow() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return (glowTex = new THREE.CanvasTexture(c));
  }
  const halo = (color, opacity) => new THREE.MeshBasicMaterial({ map: glow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = (color, opacity, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.set(s, s, 1); return sp; };
  // brushed metal: fine streak noise used as both colour and roughness
  let brushTex = null;
  function brushed() {
    if (brushTex) return brushTex;
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 900; i++) { const v = 100 + Math.random() * 70 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(Math.random() * 512, Math.random() * 64, 30 + Math.random() * 160, 1); }
    brushTex = new THREE.CanvasTexture(c); brushTex.wrapS = brushTex.wrapT = THREE.RepeatWrapping; brushTex.repeat.set(2, 1);
    return brushTex;
  }
  const metal = (color, rough) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: rough == null ? 0.38 : rough, roughnessMap: brushed(), envMapIntensity: 1 });
  // the floor: engraved rings, degree ticks and labels, like a machine drawing
  function floorTex(label) {
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2;
    x.strokeStyle = 'rgba(160,180,215,.22)'; x.lineWidth = 1.2;
    [0.2, 0.3, 0.42, 0.62, 0.86].forEach((r, i) => { x.setLineDash(i === 3 ? [6, 10] : []); x.beginPath(); x.arc(m, m, r * m, 0, Math.PI * 2); x.stroke(); });
    x.setLineDash([]);
    for (let a = 0; a < 360; a += 2) {
      const rad = a * Math.PI / 180, long = a % 30 === 0, r1 = 0.86 * m, r2 = (long ? 0.8 : 0.835) * m;
      x.strokeStyle = long ? 'rgba(170,190,225,.4)' : 'rgba(170,190,225,.18)';
      x.beginPath(); x.moveTo(m + Math.cos(rad) * r1, m + Math.sin(rad) * r1); x.lineTo(m + Math.cos(rad) * r2, m + Math.sin(rad) * r2); x.stroke();
      if (long) { x.fillStyle = 'rgba(170,190,225,.35)'; x.font = '15px monospace'; x.textAlign = 'center'; x.fillText(String(a).padStart(3, '0'), m + Math.cos(rad) * 0.77 * m, m + Math.sin(rad) * 0.77 * m + 5); }
    }
    x.strokeStyle = 'rgba(160,180,215,.12)'; x.beginPath(); x.moveTo(m, m * 0.1); x.lineTo(m, m * 1.9); x.moveTo(m * 0.1, m); x.lineTo(m * 1.9, m); x.stroke();
    if (label) { x.fillStyle = 'rgba(255,181,71,.45)'; x.font = '600 16px monospace'; x.textAlign = 'center'; x.fillText(label, m, m * 1.74); }
    const g = x.createRadialGradient(m, m, m * 0.5, m, m, m); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function textTex(text, w, h, color, font) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = color; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2);
    return new THREE.CanvasTexture(c);
  }

  // the Arsenal robot (the viewer's mascot), glossy white shell, cobalt accents
  function robot() {
    const white = new THREE.MeshPhysicalMaterial({ color: 0xeef1f8, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 });
    const accent = new THREE.MeshPhysicalMaterial({ color: 0x3b4a6b, roughness: 0.32, metalness: 0.4, clearcoat: 0.6, envMapIntensity: 0.9 });
    const visorM = new THREE.MeshPhysicalMaterial({ color: 0x020309, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9 });
    const glowM = new THREE.MeshStandardMaterial({ color: COBALT, emissive: 0x2f66ff, emissiveIntensity: 1.4, roughness: 0.3 });
    const earGlow = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, emissive: 0x7fa6ff, emissiveIntensity: 1.5 });
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xeef7ff });
    const bot = new THREE.Group(), head = new THREE.Group(); head.position.y = 0.95; bot.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), white); skull.scale.set(1.32, 1.02, 1.06); head.add(skull);
    const vg = new THREE.SphereGeometry(1, 48, 32), vp = vg.attributes.position;
    for (let i = 0; i < vp.count; i++) { const x = vp.getX(i), y = vp.getY(i); vp.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 0.55)); vp.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.62)); }
    vg.computeVertexNormals();
    const visor = new THREE.Mesh(vg, visorM); visor.scale.set(1.2, 0.68, 0.6); visor.position.set(0, 0.02, 0.74); head.add(visor);
    const eyes = [-0.46, 0.46].map(x => {
      const g = new THREE.Group(); g.position.set(x, -0.06, 1.39); g.rotation.y = x * 0.42; head.add(g);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.068, 14, 40, Math.PI), eyeM));
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.65), halo(0x4f8bff, 0.35)); hl.position.set(0, 0.1, 0.03); g.add(hl); return g;
    });
    [-1, 1].forEach(side => {
      const ear = new THREE.Group(); ear.position.set(side * 1.76, -0.02, 0); ear.rotation.z = side * -Math.PI / 2; head.add(ear);
      ear.add(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.34, 48), accent));
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 48), earGlow); face.position.y = 0.18; ear.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 10, 48), glowM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; ear.add(ring);
    });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.3, 32), accent); neck.position.y = -0.3; bot.add(neck);
    const prof = []; for (let i = 0; i <= 32; i++) { const t = i / 32 * Math.PI; prof.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * 0.6 * (1 + 0.14 * Math.cos(t))), -Math.cos(t) * 0.74)); }
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), white); body.position.y = -1.08; bot.add(body);
    const tri = new THREE.Shape(); tri.moveTo(0, 0.13); tri.lineTo(0.12, -0.08); tri.lineTo(-0.12, -0.08); tri.closePath();
    const chest = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshBasicMaterial({ color: 0x9fc4ff })); chest.position.set(0, -0.98, 0.6); chest.rotation.x = -0.12; bot.add(chest);
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), halo(0x4f8bff, 0.8)); ch.position.set(0, -0.98, 0.59); bot.add(ch);
    [-1, 1].forEach(side => {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.6, -0.78, 0.02); bot.add(pivot);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), white); arm.scale.set(1, 2.0, 1); arm.position.set(side * 0.1, -0.28, 0); pivot.add(arm); pivot.rotation.z = side * 0.32;
    });
    return { bot, head, eyes };
  }

  // six agent modules, each a different machine: plates, a dish, a branching crystal, a block, a scanner gate, an open book
  function agentModule(k, big) {
    const g = new THREE.Group(), body = metal(0x343b47, 0.34), dark = metal(0x1d2129, 0.45);
    const lit = new THREE.MeshStandardMaterial({ color: COBALT, emissive: COBALT, emissiveIntensity: big ? 0.9 : 1.4, roughness: 0.3 });
    const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
    if (k === 0) { [0, 1, 2].forEach(i => { add(new THREE.BoxGeometry(1.1, 0.12, 0.8), i === 1 ? body : dark, i * 0.08, i * 0.24 - 0.24, 0); add(new THREE.BoxGeometry(0.9, 0.02, 0.02), lit, i * 0.08, i * 0.24 - 0.17, 0.41); }); }
    if (k === 1) { add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), dark, 0, -0.2, 0); add(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), body, 0, 0.12, 0, -0.5); add(new THREE.SphereGeometry(0.07, 12, 8), lit, 0, 0.32, 0.22); add(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: COBALT_HI, wireframe: true }), 0.55, 0.35, 0); }
    if (k === 2) { add(new THREE.OctahedronGeometry(0.42, 0), body, 0, 0, 0); [-1, 0, 1].forEach(i => { const b = add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), lit, i * 0.28, 0.5, 0, 0, 0, -i * 0.5); b.userData.branch = i; }); }
    if (k === 3) { add(new THREE.BoxGeometry(0.7, 0.7, 0.7), body, 0, 0, 0); add(new THREE.BoxGeometry(0.32, 0.32, 0.32), dark, 0.42, 0.42, 0.1); add(new THREE.BoxGeometry(0.72, 0.03, 0.72), lit, 0, 0.12, 0); }
    if (k === 4) { add(new THREE.TorusGeometry(0.48, 0.07, 10, 40), body, 0, 0.05, 0); add(new THREE.TorusGeometry(0.48, 0.015, 6, 40), lit, 0, 0.05, 0.06); add(new THREE.BoxGeometry(0.2, 0.5, 0.2), dark, 0, -0.55, 0); }
    if (k === 5) { add(new THREE.BoxGeometry(0.62, 0.04, 0.82), body, -0.3, 0, 0, 0, 0, 0.35); add(new THREE.BoxGeometry(0.62, 0.04, 0.82), body, 0.3, 0, 0, 0, 0, -0.35); add(new THREE.SphereGeometry(0.14, 16, 10), lit, 0, 0.35, 0); }
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: AMBER })); light.position.set(0.5, -0.32, 0.3); g.add(light);
    g.userData.light = light; g.userData.lit = lit;
    return g;
  }
  // the task core: a faceted shell around a bright centre, with a glow and room for one ring per agent
  function taskCore(size) {
    const g = new THREE.Group();
    const shellM = new THREE.MeshStandardMaterial({ color: 0x163fb8, emissive: 0x1f5bff, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.3, flatShading: true, transparent: true, opacity: 0.88, envMapIntensity: 0.6 });
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), shellM); g.add(shell);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(size * 0.46, 20, 14), new THREE.MeshBasicMaterial({ color: 0xd6e6ff })); g.add(inner);
    const gl = sprite(COBALT, 0.9, size * 6); g.add(gl);
    const rings = new THREE.Group(); g.add(rings);
    return { g, shell, shellM, inner, gl, rings };
  }
  function ringFor(core, k, size) {
    const col = k % 2 ? AMBER : COBALT_HI;
    const m = new THREE.Mesh(new THREE.TorusGeometry(size * (1.35 + k * 0.22), 0.012 + 0.004 * (k % 3), 6, 72), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }));
    m.rotation.set(k * 0.55 + 0.3, k * 0.9, k * 0.3); m.userData.spin = (k % 2 ? -1 : 1) * (0.25 + k * 0.05);
    core.rings.add(m); return m;
  }
  function loop(host, renderer, frame) {
    let raf = 0, on = true, vis = true;
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; vis ? go() : stop(); }, { rootMargin: '120px' }); io.observe(host);
    const onVis = () => (document.hidden ? stop() : go()); document.addEventListener('visibilitychange', onVis);
    let last = performance.now();
    function tick(now) { raf = 0; if (!on || !vis || document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt, now / 1000); raf = requestAnimationFrame(tick); }
    function go() { if (!raf && on && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    go();
    return { go, stop, dispose() { on = false; stop(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); renderer.dispose(); } };
  }

  // ================= HERO =================
  W.hero = function (host, opts) {
    opts = opts || {};
    const reduce = !!opts.reduce, mobile = !!opts.mobile;
    const r = renderer(host, mobile ? 1.5 : 1.75); if (!r) return null;
    const scene = new THREE.Scene(); scene.environment = studioEnv(r);
    scene.fog = new THREE.FogExp2(0x0b0d10, 0.03);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
    scene.add(new THREE.HemisphereLight(0x8fa6d6, 0x0a0c10, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(4, 7, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fa6ff, 1.2); rim.position.set(-6, 3, -5); scene.add(rim);
    const amberL = new THREE.PointLight(AMBER, 0, 7); amberL.position.set(0, -2.1, 2.4); scene.add(amberL);
    const coreL = new THREE.PointLight(COBALT, 0, 8); scene.add(coreL);

    // haze behind the robot and a soft beam from above: the room's atmosphere
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), halo(0x2a58c8, 0.0)); haze.position.set(0, 0.6, -5); scene.add(haze);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(5, 9), halo(0x7fa6ff, 0)); beam.position.set(0, 2.4, -1.4); scene.add(beam);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: floorTex('ARSENAL · OPERATIONS PLATFORM'), transparent: true, opacity: 0, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.83; scene.add(floor);

    // the circular platform, its groove and its perimeter lights (one instanced mesh)
    const plat = new THREE.Group(); plat.position.y = -2.55; scene.add(plat);
    plat.add(new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.85, 0.5, 96), metal(0x2c323c, 0.36)));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.04, 96), metal(0x1b1f26, 0.5)); top.position.y = 0.26; plat.add(top);
    const groove = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.02, 6, 128), new THREE.MeshBasicMaterial({ color: COBALT })); groove.rotation.x = Math.PI / 2; groove.position.y = 0.27; plat.add(groove);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), halo(0x2f66ff, 0)); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.3; plat.add(pool);
    const N = 56, lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    const dummy = new THREE.Object3D(), off = new THREE.Color(0x1a1d22), amberC = new THREE.Color(AMBER), cob = new THREE.Color(COBALT_HI);
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; dummy.position.set(Math.sin(a) * 2.79, 0.05, Math.cos(a) * 2.79); dummy.rotation.set(0, a, 0); dummy.updateMatrix(); lights.setMatrixAt(i, dummy.matrix); lights.setColorAt(i, off); }
    plat.add(lights);

    const R = robot(); const bot = R.bot; scene.add(bot);
    const mods = [0, 1, 2, 3, 4, 5].map(k => {
      const m = agentModule(k, false); m.scale.setScalar(0.42); scene.add(m);
      return { m, k, a: k / 6 * Math.PI * 2 + 0.4, rad: 3.5 + (k % 3) * 0.45, y: -0.9 + (k % 2) * 1.5 + (k === 4 ? 0.6 : 0), sp: 0.07 + (k % 3) * 0.02, z: 0 };
    });
    const core = taskCore(0.36); core.g.position.set(-1.5, -0.7, 3.2); scene.add(core.g);
    [0, 1].forEach(k => ringFor(core, k, 0.36));

    let w = 0, h = 0;
    const size = () => {
      w = host.clientWidth; h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false);
      cam.aspect = w / h; const wide = w > 900;
      cam.position.set(0, 1.3, wide ? 19 : 20); cam.fov = wide ? 30 : 34;
      // on wide screens the scene sits to the right of the headline
      if (wide) cam.setViewOffset(w, h, -w * 0.25, 0, w, h); else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(size); ro.observe(host); size();

    let px = 0, py = 0, tx = 0, ty = 0, intro = reduce ? 9 : 0, t = 0, pulseT = 9, hoverCore = 0, hoverGoal = 0;
    const onMove = e => { tx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); ty = clamp(e.clientY / innerHeight * 2 - 1, -1, 1); };
    if (!mobile && !reduce) addEventListener('pointermove', onMove, { passive: true });
    const v = new THREE.Vector3();
    const project = () => { v.copy(core.g.position).project(cam); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; };

    const lp = loop(host, r, (dt) => {
      t += dt; intro += dt;
      px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3);
      // entrance, once: darkness → perimeter lights → robot rises → orbit forms → core wakes
      const e0 = smooth(intro / 0.2), e1 = clamp((intro - 0.2) / 0.3, 0, 1), e2 = outCubic((intro - 0.4) / 0.3), e3 = outCubic((intro - 0.55) / 0.25), e4 = outBack((intro - 0.65) / 0.25);
      r.toneMappingExposure = 0.15 + 0.95 * e0;
      floor.material.opacity = 0.9 * e0; haze.material.opacity = 0.32 * e0; beam.material.opacity = 0.12 * e0 + Math.sin(t * 0.6) * 0.02;
      if (intro < 1.2) { for (let i = 0; i < N; i++) { const on = e1 * N > i; lights.setColorAt(i, on ? (i % 7 === 0 ? cob : amberC) : off); } lights.instanceColor.needsUpdate = true; }
      amberL.intensity = 1.4 * e1; pool.material.opacity = 0.35 * e1;
      bot.position.y = -0.6 + 0.6 * e2 + (reduce ? 0 : Math.sin(t * 1.3) * 0.05 * e2);
      // robot turns slightly toward the pointer; light slides across the metal
      bot.rotation.y = px * 0.3; R.head.rotation.y = px * 0.18; R.head.rotation.x = py * 0.08;
      key.position.x = 4 + px * 4; key.position.y = 7 - py * 2;
      mods.forEach(o => {
        if (!reduce) o.a += o.sp * dt;
        const rr = o.rad * (0.35 + 0.65 * e3);
        o.m.position.set(Math.sin(o.a) * rr + px * 0.15 * (o.k % 3), o.y + Math.sin(t * 0.7 + o.k) * 0.08, Math.cos(o.a) * rr * 0.75 - 0.6);
        o.m.scale.setScalar(0.42 * e3); if (!reduce) o.m.rotation.y += dt * 0.25;
      });
      // the core follows the pointer inside a small box, and breathes
      const cx = -1.5 + clamp(px * 0.7, -0.6, 0.6), cy = clamp(-py * 0.4, -0.35, 0.3);
      core.g.position.x += (cx - core.g.position.x) * Math.min(1, dt * 4); core.g.position.y += (-0.7 + cy - core.g.position.y) * Math.min(1, dt * 4);
      hoverCore += (hoverGoal - hoverCore) * Math.min(1, dt * 8);
      pulseT += dt; const pulse = pulseT < 0.6 ? Math.sin(pulseT / 0.6 * Math.PI) : 0;
      const s = e4 * (1 + (reduce ? 0 : Math.sin(t * 2.2) * 0.03) + hoverCore * 0.12 + pulse * 0.25);
      core.g.scale.setScalar(Math.max(0.0001, s));
      core.shell.rotation.y += dt * 0.5; core.shell.rotation.x += dt * 0.2;
      if (!reduce) core.rings.children.forEach(m => { m.rotation.z += m.userData.spin * dt; });
      core.gl.material.opacity = 0.75 + hoverCore * 0.25 + pulse * 0.3;
      coreL.position.copy(core.g.position); coreL.intensity = 2.2 * clamp(e4, 0, 1);
      if (!mobile && !reduce) { cam.position.x = px * 0.25; cam.position.y = 1.3 - py * 0.15; }
      cam.lookAt(0, -0.45, 0);
      r.render(scene, cam);
      if (opts.onCore && w) { const p = project(); opts.onCore(p.x, p.y, 60 * core.g.scale.x / Math.max(0.6, cam.position.z / 19)); }
      if (opts.onReady && intro > 0.05 && !lp._ready) { lp._ready = true; opts.onReady(); }
    });
    return {
      hoverCore(on) { hoverGoal = on ? 1 : 0; },
      pulse() { pulseT = 0; },
      addRing() { if (core.rings.children.length < 6) ringFor(core, core.rings.children.length, 0.36); },
      dispose() { lp.dispose(); ro.disconnect(); removeEventListener('pointermove', onMove); },
    };
  };

  // ================= CHAMBER =================
  W.chamber = function (host, opts) {
    opts = opts || {};
    const reduce = !!opts.reduce, mobile = !!opts.mobile;
    const r = renderer(host, mobile ? 1.5 : 1.6); if (!r) return null;
    const scene = new THREE.Scene(); scene.environment = studioEnv(r);
    scene.fog = new THREE.FogExp2(0x0b0d10, mobile ? 0.03 : 0.045);
    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0x8fa6d6, 0x0a0c10, 0.3));
    const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(6, 10, 8); scene.add(key);
    const coreL = new THREE.PointLight(COBALT, 2.4, 9); scene.add(coreL);
    const RAD = 7, ANG = k => -k * Math.PI / 3;          // station k sits at this angle on the ring
    const at = (k, rad, y) => new THREE.Vector3(Math.sin(ANG(k)) * rad, y, Math.cos(ANG(k)) * rad);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: floorTex(null), transparent: true, opacity: 0.95, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; scene.add(floor);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.3, 64), metal(0x262b34, 0.4)); hub.position.y = 0.15; scene.add(hub);
    const NAMES = ['01 · ANALYST', '02 · SOURCE FINDER', '03 · RESEARCHER', '04 · BUILDER', '05 · EVALUATOR', '06 · TUTOR'];
    // the connections that light up when all six are done
    const linkM = new THREE.LineBasicMaterial({ color: COBALT_HI, transparent: true, opacity: 0 });
    const lp_ = []; for (let k = 0; k <= 6; k++) lp_.push(at(k % 6, RAD - 1.1, 0.4));
    for (let k = 0; k < 6; k++) { lp_.push(at(k, RAD - 1.1, 0.4)); lp_.push(new THREE.Vector3(0, 0.4, 0)); }
    const links = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp_.slice(0, 7)), linkM); scene.add(links);
    const spokesG = new THREE.BufferGeometry().setFromPoints(lp_.slice(7)); const spokes = new THREE.LineSegments(spokesG, linkM); scene.add(spokes);

    const stations = NAMES.map((name, k) => {
      const g = new THREE.Group(); g.position.copy(at(k, RAD, 0)); g.rotation.y = ANG(k); scene.add(g);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.5, 64), metal(0x2b313b, 0.36)); ped.position.y = 0.25; g.add(ped);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.025, 6, 80), new THREE.MeshBasicMaterial({ color: AMBER })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.5; g.add(ring);
      const mod = agentModule(k, true); mod.position.y = 1.55; mod.scale.setScalar(1.25); g.add(mod);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.32), new THREE.MeshBasicMaterial({ map: textTex(name, 512, 64, 'rgba(233,237,244,.8)', '600 30px "IBM Plex Mono", Menlo, monospace'), transparent: true, depthWrite: false }));
      lab.rotation.set(-Math.PI / 2, 0, Math.PI); lab.position.set(0, 0.02, -1.75); g.add(lab);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), halo(COBALT, 0)); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.52; g.add(pool);
      return { g, ring, mod, pool };
    });

    const D = new THREE.Object3D(); function dummyM(p, s) { D.position.copy(p); D.scale.setScalar(s); D.updateMatrix(); }
    // the travelling task core and what each station adds to it
    const core = taskCore(0.3); scene.add(core.g);
    const fx = new THREE.Group(); core.g.add(fx);
    // 01 analyst: scattered pieces align into three plates
    const NA = mobile ? 30 : 60, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.02, 0.06), new THREE.MeshBasicMaterial({ color: COBALT_HI, transparent: true, opacity: 0 }), NA);
    const bitFrom = [], bitTo = []; for (let i = 0; i < NA; i++) { bitFrom.push(new THREE.Vector3((Math.random() - .5) * 2.2, (Math.random() - .5) * 1.6, (Math.random() - .5) * 1.4)); const row = i % 3, col = (i / 3 | 0) % 10, d = (i / 30 | 0); bitTo.push(new THREE.Vector3(-0.35 + col * 0.075, 0.6 + row * 0.13, -0.08 + d * 0.08)); }
    fx.add(bits);
    // 02 finder: a constellation; relevant points link to the core
    const NS = mobile ? 14 : 24, starPos = []; for (let i = 0; i < NS; i++) starPos.push(new THREE.Vector3((Math.random() - .5) * 4, 0.3 + Math.random() * 2.2, (Math.random() - .5) * 2.4 - 0.4));
    const stars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), NS);
    starPos.forEach((p, i) => { dummyM(p, 1); stars.setMatrixAt(i, D.matrix); stars.setColorAt(i, new THREE.Color(i % 4 === 0 ? AMBER : 0x8090a8)); }); fx.add(stars);
    const relevant = [0, 4, 8, 12, 16, 20].filter(i => i < NS);
    const starLinks = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(relevant.flatMap(i => [new THREE.Vector3(), starPos[i]])), new THREE.LineBasicMaterial({ color: COBALT_HI, transparent: true, opacity: 0 })); fx.add(starLinks);
    // 03 researcher: three branches grow; two collapse
    const branches = [-1, 0, 1].map(i => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), new THREE.MeshBasicMaterial({ color: i === 0 ? COBALT_HI : 0x8090a8, transparent: true, opacity: 0 })); m.geometry.translate(0, 0.8, 0); m.rotation.z = -i * 0.7; fx.add(m); return m; });
    // 04 builder: parts fly in and snap into a block around the core
    const parts = [], partM = metal(0x3a4250, 0.3);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), partM.clone()); m.userData.to = new THREE.Vector3((i & 1 ? 0.27 : -0.27), (i & 2 ? 0.27 : -0.27), (i & 4 ? 0.27 : -0.27)); m.userData.from = new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 3, (Math.random() - .5) * 4); m.visible = false; fx.add(m); parts.push(m); }
    const partRed = new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.8, roughness: 0.4 });
    // 05 evaluator: a scanning ring sweeps the build
    const scan = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: COBALT_HI, transparent: true, opacity: 0 })); scan.rotation.x = Math.PI / 2; fx.add(scan);
    // 06 tutor: labels unfold out of the block
    const tutorLabels = ['REQUEST', 'CONTROLLER', 'SERVICE', 'H2'].map((txt, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.15), new THREE.MeshBasicMaterial({ map: textTex(txt, 256, 44, '#9cc2ff', '600 24px "IBM Plex Mono", Menlo, monospace'), transparent: true, opacity: 0, depthWrite: false })); m.position.set(0.9, 0.6 - i * 0.24, 0); fx.add(m); return m; });

    let w = 0, h = 0, S = 0, Sgoal = 0, flags = { explode: false, path: 'a', broken: false, explain: false }, done = 0, doneGoal = 0, t = 0;
    const size = () => { w = host.clientWidth; h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h;
      if (!mobile && w > 900) cam.setViewOffset(w, h, w * 0.09, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(host); size();
    let ringsShown = 0;
    const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), lookTmp = new THREE.Vector3();

    const lp = loop(host, r, (dt) => {
      t += dt;
      S += (Sgoal - S) * Math.min(1, dt * (reduce ? 20 : 5));      // continuous position: 0 … 5 at the stations
      done += (doneGoal - done) * Math.min(1, dt * 3);
      const k = clamp(Math.round(S), 0, 5), local = clamp(S - Math.floor(S), 0, 1);
      // camera: travels around the ring to face the station that holds the task, then rises over everything at the end
      const ang = ANG(clamp(S, 0, 5));
      if (mobile) { camPos.set(Math.sin(ang) * 15, 9.5, Math.cos(ang) * 15); camLook.set(0, 0.8, 0); }
      else { camPos.set(Math.sin(ang) * 0.4, 3.4, Math.cos(ang) * 0.4); camLook.set(Math.sin(ang) * RAD, 1.3, Math.cos(ang) * RAD); }
      camPos.lerp(lookTmp.set(0, 15, 12), done); camLook.lerp(lookTmp.set(0, 0, 0), done);
      cam.position.copy(camPos); cam.lookAt(camLook);
      // core: sits in front of the station that has it, slides along the arc between them
      const sa = ANG(clamp(S, 0, 5)), cp = at(clamp(S, 0, 5), mobile ? RAD - 2.3 : RAD - 1.3, mobile ? 1.7 : 2.5);
      if (!mobile) cp.add(lookTmp.set(Math.cos(sa), 0, -Math.sin(sa)).multiplyScalar(-0.55)); cp.lerp(lookTmp.set(0, 2.3, 0), done);
      core.g.position.copy(cp); coreL.position.copy(cp);
      core.shell.rotation.y += dt * 0.5; if (!reduce) core.rings.children.forEach(m => { m.rotation.z += m.userData.spin * dt; });
      const want = clamp(Math.floor(S + 0.35) + 1, 1, 6) + (done > 0.5 ? 6 : 0);
      while (ringsShown < Math.min(6, want)) { ringFor(core, ringsShown, 0.3); ringsShown++; }
      while (ringsShown > Math.min(6, want)) { const m = core.rings.children.pop(); core.rings.remove(m); m.geometry.dispose(); ringsShown--; }
      stations.forEach((s, i) => {
        const act = Math.max(0, 1 - Math.abs(S - i) * 1.6) * (1 - done);
        s.pool.material.opacity = 0.45 * act + 0.18 * done; s.ring.material.color.setHex(act > 0.3 || done > 0.5 ? COBALT_HI : (i < S ? AMBER : 0x6b5530));
        if (!reduce) s.mod.rotation.y += dt * (0.15 + act * 0.6);
        s.mod.userData.lit.emissiveIntensity = 0.5 + act * 1.2 + done;
      });
      linkM.opacity = done * 0.85;
      // what each station adds, faded by how close the core is to it
      const near = i => Math.max(0, 1 - Math.abs(S - i) * 1.4) * (1 - done);
      const a0 = near(0), lt0 = smooth(local * 1.4 + (k > 0 ? 1 : 0));
      bits.material.opacity = a0 * 0.85;
      for (let i = 0; i < NA; i++) { const p = bitFrom[i].clone().lerp(bitTo[i], k > 0 ? 1 : smooth(S * 1.6)); if (flags.explode) p.y += (i % 3) * 0.22; dummyM(p, 1); bits.setMatrixAt(i, D.matrix); }
      bits.instanceMatrix.needsUpdate = true; bits.visible = a0 > 0.01;
      const a1 = near(1); stars.material.opacity = a1; stars.visible = a1 > 0.01; starLinks.material.opacity = a1 * smooth((S - 0.6) * 2) * (0.6 + 0.4 * Math.sin(t * 3));
      const a2 = near(2), grow = smooth((S - 1.5) * 2), cut = smooth((S - 1.9) * 2.5);
      branches.forEach((b, i) => { const keep = (flags.path === 'a' ? 1 : 0) === i ? 1 : 0; const sc = grow * (keep ? 1 : 1 - cut); b.scale.set(1, Math.max(0.001, sc), 1); b.material.opacity = a2; b.visible = a2 > 0.01; b.material.color.setHex(keep ? COBALT_HI : 0x8090a8); });
      const a3 = Math.max(near(3), near(4) * 0.9, near(5) * 0.7), asm = smooth((S - 2.5) * 1.6);
      parts.forEach((m, i) => { m.visible = a3 > 0.02; const p = m.userData.from.clone().lerp(m.userData.to, outCubic(asm - i * 0.04)); if (flags.explain && near(5) > 0.3) p.multiplyScalar(1.9); m.position.copy(p); m.scale.setScalar(Math.max(0.001, a3));
        m.material = flags.broken && i === 2 ? partRed : m.material === partRed ? partM : m.material; });
      const a4 = near(4); scan.material.opacity = a4; scan.visible = a4 > 0.01; scan.position.y = Math.sin(t * 2) * 0.6; scan.material.color.setHex(flags.broken ? RED : COBALT_HI);
      const a5 = near(5); tutorLabels.forEach((m, i) => { m.material.opacity = a5 * (flags.explain ? 1 : 0.35); m.lookAt(cam.position); m.position.x = flags.explain ? 1.05 : 0.8; });
      fx.lookAt(cam.position.x, core.g.position.y, cam.position.z);
      core.gl.material.opacity = 0.8 + done * 0.4;
      r.render(scene, cam);
    });
    return {
      setS(v) { Sgoal = clamp(v, 0, 5); },
      jumpS(v) { S = Sgoal = clamp(v, 0, 5); },
      setDone(v) { doneGoal = v ? 1 : 0; },
      set(k2, v) { flags[k2] = v; },
      dispose() { lp.dispose(); ro.disconnect(); },
    };
  };
})();
