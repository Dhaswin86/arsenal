/* 3D views: one team room (agent page) and the whole office (home), with block-critter workers busy at their jobs.
   Uses Three.js r128 (global THREE). Exposes window.Office3D.mount(host, teamId, state) for one team room and
   Office3D.mountOffice(host, agents, onPick) for the whole office; both return a view
   with view.setState(state), view.attach(host) and view.dispose(). */
(function () {
  const C = {
    orange: 0x3d6bff, eye: 0x1d1b18, wood: 0xdfe4f4, woodTop: 0xffffff, woodDark: 0xc4cce6,
    metal: 0xb8bec4, metalDark: 0x8d939a, paper: 0xf4efe4, white: 0xf7f8fa, green: 0x6fbf5f,
    gold: 0xe9b949, goldDark: 0xc99a2e, blue: 0x3b6fd8, dark: 0x3a3f48, card: 0xc4834d, cardLight: 0xd9a066,
  };
  const TEAMS = {
    analyst: { floor: 0x8faaff, wall: 0x6d8cf0, roles: ['brief reader', 'planner', 'question sorter'] },
    finder: { floor: 0x8ad0f0, wall: 0x5fb6de, roles: ['web searcher', 'doc reader', 'source filer'] },
    researcher: { floor: 0xb7a0ff, wall: 0x9278ec, roles: ['deep reader', 'cross-checker', 'plan writer'] },
    builder: { floor: 0x8fd8b6, wall: 0x63c095, roles: ['maker', 'coder', 'tester'] },
    evaluator: { floor: 0xf0c27f, wall: 0xdca457, roles: ['rubric checker', 'fact checker', 'scorer'] },
  };

  function makeKit(track) {
    const mats = {};
    const mat = (c, o) => {
      const k = c + (o ? JSON.stringify(o) : '');
      if (!mats[k]) mats[k] = track(new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0, flatShading: true }, o || {})));
      return mats[k];
    };
    const geo = {};
    const boxGeo = (w, h, d) => { const k = w + ',' + h + ',' + d; return geo[k] || (geo[k] = track(new THREE.BoxGeometry(w, h, d))); };
    // bottom-aligned box: y is the bottom face
    function box(w, h, d, c, x, y, z, parent, o) {
      const m = new THREE.Mesh(boxGeo(w, h, d), typeof c === 'object' ? c : mat(c, o));
      m.position.set(x, y + h / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      if (parent) parent.add(m);
      return m;
    }
    return { mat, box };
  }

  function canvasScreen(track, w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const tex = track(new THREE.CanvasTexture(cv));
    tex.minFilter = THREE.LinearFilter;
    return { cv, ctx: cv.getContext('2d'), tex };
  }

  function bubbleSprite(track, text) {
    const s = canvasScreen(track, 128, 128), x = s.ctx;
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 56, 46, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(40, 92); x.lineTo(30, 122); x.lineTo(62, 98); x.fill();
    x.fillStyle = '#d97757'; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 58);
    s.tex.needsUpdate = true;
    const sp = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: s.tex, transparent: true })));
    sp.scale.set(0.9, 0.9, 0.9);
    return sp;
  }

  /* ---------- the critter ---------- */
  function critter(K, o) {
    // Arsenal worker: a tracked robot with a glowing visor (not an animal)
    o = o || {};
    const g = new THREE.Group(), legH = 0.4;
    const steel = 0xf4f6fd, plate = 0x3d6bff, visor = K.mat(0x7fe0ff, { emissive: 0x4fc3ff, emissiveIntensity: 1.1 });
    [-0.62, 0.62].forEach(x => { K.box(0.4, legH, 1.1, 0xc9d1ec, x, 0, 0, g); K.box(0.44, 0.06, 0.5, plate, x, legH, 0.3, g); });
    K.box(1.5, 0.75, 0.95, steel, 0, legH, 0, g);
    K.box(0.5, 0.18, 0.02, plate, 0, legH + 0.3, 0.49, g);
    const arm = side => {
      const a = new THREE.Group(); a.position.set(side * 0.85, legH + 0.65, 0);
      K.box(0.3, 0.3, 0.3, plate, side * 0.1, 0, 0, a); K.box(0.26, 0.5, 0.26, steel, side * 0.2, -0.4, 0, a); g.add(a); return a;
    };
    const armL = arm(-1), armR = arm(1);
    K.box(1.1, 0.5, 0.8, steel, 0, legH + 0.75, 0, g);
    K.box(0.95, 0.34, 0.03, 0x111633, 0, legH + 0.83, 0.4, g);
    const eyes = [-0.24, 0.24].map(x => K.box(0.2, 0.09, 0.03, visor, x, legH + 0.97, 0.42, g));
    let bulb = null;
    if (o.hat) {
      K.box(1.3, 0.08, 1.0, plate, 0, legH + 1.25, 0, g);
      K.box(0.9, 0.22, 0.7, plate, 0, legH + 1.33, 0, g);
    }
    if (o.antenna) {
      K.box(0.08, 0.45, 0.08, 0xc9d1ec, 0, legH + 1.25, 0, g);
      bulb = K.box(0.32, 0.26, 0.32, K.mat(0x7fb0ff, { emissive: 0x3d6bff, emissiveIntensity: 0.9 }), 0, legH + 1.68, 0, g);
    }
    return { g, armL, armR, eyes, bulb, top: legH + (o.hat ? 1.9 : o.antenna ? 2.0 : 1.4) };
  }

  function desk(K, g) {
    K.box(2.6, 0.8, 1.0, C.wood, 0, 0, 1.0, g);
    K.box(2.8, 0.08, 1.15, C.woodTop, 0, 0.8, 1.0, g);
    K.box(0.9, 0.1, 0.02, C.woodDark, 0, 0.45, 1.51, g);
  }
  const phase = (t, period) => (t % period) / period;
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const easeInOut = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const outBack = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const outBounce = x => {
    const n = 7.5625, d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
    if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
    return n * (x -= 2.625 / d) * x + 0.984375;
  };
  // Pop a mesh in at `from` (with a little overshoot) and shrink it away by `to`, all within one loop p in [0,1]
  function pop(m, p, from, to) {
    const s = p < from || p > to ? 0 : Math.min(outBack(clamp01((p - from) / 0.07)), clamp01((to - p) / 0.05));
    m.visible = s > 0.01; m.scale.setScalar(Math.max(0.001, s));
  }
  const typing = (c, t) => { c.armL.rotation.x = -1.15 + 0.18 * Math.sin(t * 22); c.armR.rotation.x = -1.15 + 0.18 * Math.sin(t * 22 + Math.PI); };

  /* ---------- the fifteen jobs: each builds into g and returns update(t) ---------- */
  const JOBS = {
    reader(K, g) {
      const c = critter(K); g.add(c.g); desk(K, g);
      K.box(1.2, 0.03, 0.85, C.paper, 0.45, 0.88, 1.0, g);
      const zs = [0.7, 0.85, 1.0, 1.15, 1.3];
      zs.forEach((z, i) => K.box(i === 3 ? 0.5 : 0.75, 0.02, 0.06, 0xc9bfae, 0.4, 0.91, z, g));
      const ticks = zs.map(z => { const m = K.box(0.1, 0.06, 0.1, C.green, 0.92, 0.91, z, g); m.visible = false; return m; });
      const mag = new THREE.Group(); g.add(mag);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 18), K.mat(C.metal, { metalness: 0.3, roughness: 0.4 }));
      ring.rotation.x = Math.PI / 2; ring.castShadow = true; mag.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), K.mat(0x9fd3ff, { transparent: true, opacity: 0.5 }));
      lens.rotation.x = -Math.PI / 2; mag.add(lens);
      K.box(0.07, 0.07, 0.4, C.wood, 0.0, -0.03, -0.42, mag);
      c.armR.rotation.x = -1.0;
      return t => {
        // glide from line to line: rest on each, then ease to the next
        const p = phase(t, 6), f = p * 6, i = Math.floor(f), local = f - i;
        const a = zs[Math.min(i, 4)], b = zs[Math.min(i + 1, 4)];
        const z = i >= 5 ? zs[4] + (zs[0] - zs[4]) * easeInOut(local) : a + (b - a) * easeInOut(clamp01((local - 0.6) / 0.4));
        mag.position.set(0.4 + 0.06 * Math.sin(t * 2.4), 1.12 + 0.03 * Math.sin(t * 4.8), z);
        ticks.forEach((m, k) => pop(m, p, (k + 0.7) / 6, 0.97));
        c.armR.rotation.x = -1.0 - 0.08 * Math.sin(t * 3);
        return c;
      };
    },
    planner(K, g) {
      const c = critter(K); c.g.position.x = -0.6; c.g.rotation.y = 0.55; g.add(c.g);
      const b = new THREE.Group(); b.position.set(1.3, 0, 0.4); b.rotation.y = -0.55; g.add(b);
      K.box(0.08, 0.8, 0.08, C.metal, -1.0, 0, 0, b); K.box(0.08, 0.8, 0.08, C.metal, 1.0, 0, 0, b);
      K.box(2.3, 1.5, 0.1, C.metalDark, 0, 0.75, 0, b); K.box(2.15, 1.36, 0.04, C.white, 0, 0.82, 0.06, b);
      const parts = [
        K.box(0.55, 0.32, 0.02, C.blue, -0.62, 1.68, 0.09, b), K.box(0.32, 0.07, 0.02, C.orange, -0.12, 1.8, 0.09, b),
        K.box(0.55, 0.32, 0.02, C.blue, 0.4, 1.68, 0.09, b), K.box(1.5, 0.06, 0.02, 0x8d939a, -0.1, 1.35, 0.09, b),
        K.box(0.9, 0.06, 0.02, 0x8d939a, -0.4, 1.12, 0.09, b),
      ];
      const pen = K.box(0.08, 0.08, 0.3, 0x2a2f38, 0, -0.5, 0.15, c.armR);
      return t => {
        const p = phase(t, 5);
        parts.forEach((m, i) => pop(m, p, (i + 0.5) / 6.5, 0.95));
        c.armR.rotation.z = 1.2 + 0.22 * Math.sin(t * 4);
        c.armR.rotation.y = -0.4 + 0.18 * Math.sin(t * 2);
        return c;
      };
    },
    sorter(K, g) {
      const c = critter(K); c.g.position.x = -0.55; g.add(c.g); desk(K, g);
      K.box(0.7, 0.08, 0.6, C.woodDark, 0.2, 0.88, 1.0, g); K.box(0.7, 0.08, 0.6, C.woodDark, 1.0, 0.88, 1.0, g);
      K.box(0.55, 0.18, 0.45, C.paper, 0.2, 0.96, 1.0, g);
      const pile = K.box(0.55, 0.05, 0.45, C.white, 1.0, 0.96, 1.0, g);
      const fly = K.box(0.55, 0.025, 0.45, C.white, 0.2, 1.16, 1.0, g);
      const q = bubbleSprite(K.track, '?'); q.position.set(-0.55, 2.6, 0); g.add(q);
      return t => {
        const p = easeInOut(phase(t, 1.4));
        fly.position.set(0.2 + 0.8 * p, 1.18 + 0.7 * Math.sin(Math.PI * p), 1.0);
        fly.rotation.z = -0.4 * Math.sin(Math.PI * p);
        const grow = phase(t, 7) * 5, n = Math.floor(grow) + easeInOut(clamp01((grow % 1 - 0.8) / 0.2));
        pile.scale.y = 1 + n * 0.8; pile.position.y = 0.96 + (0.05 * pile.scale.y) / 2;
        const qp = phase(t, 3), on = qp > 0.35 && qp < 0.95;
        q.visible = on; q.scale.setScalar(on ? 0.9 * Math.min(1, (qp - 0.35) * 8) : 0.01);
        c.armR.rotation.x = -0.8 - 0.3 * Math.sin(Math.PI * p);
        return c;
      };
    },
    searcher(K, g) {
      const c = critter(K, { antenna: true }); c.g.position.x = -0.5; g.add(c.g); desk(K, g);
      K.box(1.1, 0.06, 0.4, C.metal, -0.4, 0.88, 1.15, g);
      K.box(0.15, 0.4, 0.15, C.dark, 0.65, 0.88, 1.15, g);
      K.box(1.5, 1.0, 0.1, C.dark, 0.65, 1.25, 1.15, g);
      const scr = canvasScreen(K.track, 256, 160);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.86), K.track(new THREE.MeshBasicMaterial({ map: scr.tex })));
      plane.position.set(0.65, 1.75, 1.21); g.add(plane);
      const q = 'java classes';
      let last = -1;
      return t => {
        typing(c, t);
        if (c.bulb) c.bulb.material.emissiveIntensity = Math.floor(t * 3) % 2 ? 1.4 : 0.3;
        const p = phase(t, 4.5), step = Math.floor(p * 30);
        if (step !== last) {
          last = step;
          const x = scr.ctx; x.fillStyle = '#1e2a38'; x.fillRect(0, 0, 256, 160);
          x.fillStyle = '#e8e4da'; x.fillRect(16, 14, 224, 28);
          x.fillStyle = '#3a3f48'; x.font = 'bold 18px monospace';
          const typed = q.slice(0, Math.min(q.length, Math.floor(p * 40)));
          x.fillText(typed + (step % 2 ? '|' : ''), 24, 34);
          x.fillStyle = '#d97757'; x.fillRect(214, 20, 16, 16);
          const shown = Math.max(0, Math.floor((p - 0.4) * 8));
          for (let i = 0; i < Math.min(3, shown); i++) {
            x.fillStyle = '#d97757'; x.fillRect(16, 60 + i * 30, 14, 12);
            x.fillStyle = i ? '#8fb3ff' : '#e8e4da'; x.fillRect(38, 60 + i * 30, 150 - i * 30, 12);
          }
          scr.tex.needsUpdate = true;
        }
        return c;
      };
    },
    bookworm(K, g) {
      const c = critter(K); c.g.position.set(-0.5, 0, 0.3); g.add(c.g);
      const sh = new THREE.Group(); sh.position.set(1.3, 0, -0.2); g.add(sh);
      K.box(1.5, 2.4, 0.6, C.wood, 0, 0, 0, sh); K.box(1.3, 2.2, 0.05, 0x5a412a, 0, 0.1, 0.26, sh);
      const cols = [0xd97757, 0x8fb3ff, 0xe9b949, 0x7cc79a, 0xc9bfae, 0xb07cc7];
      let pulled = null;
      [0.15, 0.9, 1.65].forEach((y, row) => {
        K.box(1.3, 0.06, 0.5, C.wood, 0, y - 0.06, 0.02, sh);
        for (let i = 0; i < 6; i++) {
          const h = 0.5 + ((i + row) % 3) * 0.08, m = K.box(0.16, h, 0.4, cols[(i + row * 2) % 6], -0.52 + i * 0.2, y, 0.05, sh);
          if (row === 1 && i === 3) pulled = m;
        }
      });
      const book = new THREE.Group(); book.position.set(0, 1.05, 0.75); c.g.add(book);
      const pageL = K.box(0.5, 0.03, 0.6, C.paper, -0.26, 0, 0, book); pageL.rotation.z = 0.25;
      const pageR = K.box(0.5, 0.03, 0.6, C.paper, 0.26, 0, 0, book); pageR.rotation.z = -0.25;
      const flipG = new THREE.Group(); book.add(flipG);
      K.box(0.48, 0.02, 0.56, C.white, 0.25, 0.03, 0, flipG);
      c.armL.rotation.x = -1.2; c.armR.rotation.x = -1.2;
      const base = pulled.position.z;
      return t => {
        const p = phase(t, 3.2);
        pulled.position.z = base + 0.35 * Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.1) / 0.6)));
        const fp = phase(t, 1.8), ping = fp < 0.5 ? fp * 2 : 2 - fp * 2;
        flipG.rotation.z = Math.PI * easeInOut(ping);
        return c;
      };
    },
    filer(K, g) {
      const c = critter(K); c.g.position.x = -0.7; g.add(c.g);
      const cab = new THREE.Group(); cab.position.set(1.1, 0, 0.1); g.add(cab);
      K.box(1.2, 2.0, 0.9, 0x6b7686, 0, 0, 0, cab);
      [0.15, 1.35].forEach(y => { K.box(1.05, 0.55, 0.06, 0x7f8a9b, 0, y, 0.46, cab); K.box(0.3, 0.07, 0.06, C.metal, 0, y + 0.24, 0.5, cab); });
      const dr = new THREE.Group(); dr.position.set(0, 0.75, 0.46); cab.add(dr);
      K.box(1.05, 0.55, 0.06, 0x8a95a6, 0, 0, 0, dr); K.box(0.3, 0.07, 0.06, C.metal, 0, 0.24, 0.04, dr);
      K.box(1.0, 0.5, 0.7, 0x4f5866, 0, 0.02, -0.38, dr);
      [-0.3, 0, 0.3].forEach((x, i) => K.box(0.12, 0.12, 0.05, [C.gold, 0x8fb3ff, C.gold][i], x, 0.52, -0.3, dr));
      const folder = K.box(0.55, 0.4, 0.05, C.gold, 0, 0, 0, g);
      return t => {
        const p = phase(t, 2.8);
        const open = easeInOut(clamp01(p / 0.14)) - easeInOut(clamp01((p - 0.62) / 0.18));
        dr.position.z = 0.46 + 0.45 * open;
        const f = easeInOut(clamp01((p - 0.15) / 0.3));
        folder.visible = p < 0.5 || p > 0.85;
        folder.position.set(-0.1 + 1.2 * f, 1.0 + 0.45 * Math.sin(Math.PI * f) - 0.1 * f, 0.6 + 0.4 * f);
        c.armR.rotation.x = -0.9 - 0.4 * Math.sin(Math.PI * f);
        return c;
      };
    },
    highlighter(K, g) {
      // deep reader: an open book on the desk, lines getting highlighted one after another
      const c = critter(K); c.g.position.x = -0.55; g.add(c.g); desk(K, g);
      K.box(1.5, 0.06, 0.95, 0xa8515f, 0.4, 0.88, 1.0, g);
      K.box(0.68, 0.05, 0.85, C.paper, 0.04, 0.94, 1.0, g); K.box(0.68, 0.05, 0.85, C.white, 0.76, 0.94, 1.0, g);
      const zs = [0.72, 0.9, 1.08, 1.26];
      zs.forEach((z, i) => { K.box(i === 3 ? 0.35 : 0.5, 0.02, 0.06, 0xc9bfae, 0.04, 0.99, z, g); K.box(i === 1 ? 0.35 : 0.5, 0.02, 0.06, 0xc9bfae, 0.76, 0.99, z, g); });
      const marks = [[0.04, 0.72], [0.04, 1.08], [0.76, 0.9], [0.76, 1.26]].map(([x, z]) => K.box(0.54, 0.03, 0.1, 0xf2c230, x, 0.99, z, g));
      const pen = K.box(0.09, 0.09, 0.34, 0xf2c230, 0, -0.5, 0.15, c.armR);
      return t => {
        const p = phase(t, 5.2);
        marks.forEach((m, i) => pop(m, p, 0.1 + i * 0.2, 0.95));
        c.armR.rotation.x = -1.0 - 0.12 * Math.sin(t * 6);
        c.armR.rotation.y = -0.25 + 0.2 * Math.sin(t * 1.2);
        return c;
      };
    },
    crosscheck(K, g) {
      // cross-checker: two source cards on a board get linked to the fact they both back up, then a tick
      const c = critter(K, { antenna: true }); c.g.position.x = -0.6; c.g.rotation.y = 0.55; g.add(c.g);
      const b = new THREE.Group(); b.position.set(1.3, 0, 0.4); b.rotation.y = -0.55; g.add(b);
      K.box(0.08, 0.8, 0.08, C.metal, -1.0, 0, 0, b); K.box(0.08, 0.8, 0.08, C.metal, 1.0, 0, 0, b);
      K.box(2.3, 1.5, 0.1, C.wood, 0, 0.75, 0, b); K.box(2.15, 1.36, 0.04, 0xd9b98f, 0, 0.82, 0.06, b);
      const card = (x, y, top) => { K.box(0.62, 0.42, 0.02, C.paper, x, y, 0.09, b); K.box(0.62, 0.1, 0.02, top, x, y + 0.32, 0.1, b); K.box(0.42, 0.05, 0.02, 0xc9bfae, x - 0.06, y + 0.12, 0.1, b); };
      card(-0.62, 1.6, 0x8fb3ff); card(0.62, 1.6, 0x8fb3ff); card(0, 0.95, 0xc9697a);
      const linkA = K.box(0.07, 0.36, 0.02, 0xc9697a, -0.36, 1.3, 0.09, b); linkA.rotation.z = -0.75;
      const linkB = K.box(0.07, 0.36, 0.02, 0xc9697a, 0.36, 1.3, 0.09, b); linkB.rotation.z = 0.75;
      const tick = K.box(0.16, 0.16, 0.03, C.green, 0.2, 1.0, 0.11, b);
      return t => {
        const p = phase(t, 4.6);
        pop(linkA, p, 0.15, 0.95); pop(linkB, p, 0.4, 0.95); pop(tick, p, 0.62, 0.95);
        if (c.bulb) c.bulb.material.emissiveIntensity = p > 0.62 && p < 0.78 ? 1.6 : 0.4;
        c.armR.rotation.z = 1.15 + 0.2 * Math.sin(t * 3.4);
        c.armR.rotation.y = -0.4 + 0.2 * Math.sin(t * 1.7);
        return c;
      };
    },
    outliner(K, g) {
      // plan writer: numbered steps go down a tall plan, some with a small picture beside them
      const c = critter(K); c.g.position.x = -0.7; c.g.rotation.y = 0.5; g.add(c.g);
      const b = new THREE.Group(); b.position.set(1.2, 0, 0.3); b.rotation.y = -0.5; g.add(b);
      K.box(0.1, 0.5, 0.1, C.metal, 0, 0, 0, b); K.box(1.0, 0.08, 0.6, C.metalDark, 0, 0, 0, b);
      K.box(1.5, 1.9, 0.1, C.wood, 0, 0.5, 0, b); K.box(1.32, 1.7, 0.04, C.paper, 0, 0.6, 0.06, b);
      K.box(0.7, 0.07, 0.02, 0x8d939a, -0.2, 2.12, 0.09, b);
      const steps = [1.82, 1.48, 1.14, 0.8].map((y, i) => {
        const s = new THREE.Group(); s.position.set(0, y, 0.09); b.add(s);
        K.box(0.16, 0.16, 0.03, 0xc9697a, -0.5, 0, 0, s); K.box(0.55, 0.06, 0.02, 0xc9bfae, -0.06, 0.08, 0, s); K.box(0.4, 0.06, 0.02, 0xc9bfae, -0.13, -0.04, 0, s);
        if (i % 2 === 0) K.box(0.24, 0.2, 0.03, 0x8fb3ff, 0.46, -0.02, 0, s);
        return s;
      });
      const pen = K.box(0.08, 0.08, 0.3, 0x2a2f38, 0, -0.5, 0.15, c.armR);
      return t => {
        const p = phase(t, 5.5);
        steps.forEach((m, i) => pop(m, p, 0.08 + i * 0.18, 0.95));
        c.armR.rotation.z = 1.15 + 0.2 * Math.sin(t * 5);
        c.armR.rotation.y = -0.4 + 0.15 * Math.sin(t * 2.2);
        return c;
      };
    },
    maker(K, g) {
      const c = critter(K, { hat: true }); c.g.position.x = -0.8; g.add(c.g);
      const ham = new THREE.Group(); ham.position.set(0.2, -0.3, 0.2); c.armR.add(ham);
      K.box(0.08, 0.7, 0.08, C.wood, 0, 0, 0, ham); K.box(0.4, 0.2, 0.2, C.metal, 0, 0.62, 0, ham, { metalness: 0.4, roughness: 0.4 });
      const spots = [[0.6, 0], [1.25, 0], [0.92, 0.36], [0.6, 0.72], [1.25, 0.72]];
      const blocks = spots.map(([x, y]) => K.box(0.6, 0.34, 0.5, C.cardLight, x + 0.3, y, 0.3, g));
      const sparks = [0, 1, 2].map(i => K.box(0.08, 0.08, 0.08, K.mat(0xffd166, { emissive: 0xffc040, emissiveIntensity: 1.2 }), 0.4 + i * 0.15, 1.15 + (i % 2) * 0.15, 0.55, g));
      return t => {
        // wind up slowly, strike fast, then lift again
        const s = phase(t, 0.75);
        const swing = s < 0.6 ? -1.8 + 0.5 * easeInOut(s / 0.6) : s < 0.72 ? -1.3 + 1.7 * Math.pow((s - 0.6) / 0.12, 2) : 0.4 - 2.2 * easeInOut((s - 0.72) / 0.28);
        c.armR.rotation.x = swing;
        sparks.forEach((m, k) => {
          const life = clamp01((s - 0.72) / 0.18); m.visible = s > 0.72 && s < 0.9;
          m.position.y = 1.15 + (k % 2) * 0.15 + life * 0.35; m.scale.setScalar(Math.max(0.001, 1 - life));
        });
        const p = phase(t, 4.2);
        blocks.forEach((m, i) => {
          const at = i * 0.14, k = clamp01((p - at) / 0.1), out = clamp01((0.9 - p) / 0.05);
          m.visible = p > at && p < 0.9;
          m.position.y = spots[i][1] + 0.17 + (1 - outBounce(k)) * 1.0;
          m.scale.setScalar(Math.max(0.001, out));
        });
        return c;
      };
    },
    coder(K, g) {
      const c = critter(K, { hat: true }); c.g.position.x = -0.55; g.add(c.g); desk(K, g);
      K.box(1.2, 0.05, 0.75, C.metal, 0.35, 0.88, 1.05, g);
      const lid = new THREE.Group(); lid.position.set(0.35, 0.92, 1.4); lid.rotation.x = -0.2; g.add(lid);
      K.box(1.2, 0.8, 0.05, C.dark, 0, 0, 0, lid);
      const scr = canvasScreen(K.track, 256, 160);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.68), K.track(new THREE.MeshBasicMaterial({ map: scr.tex })));
      plane.position.set(0, 0.4, 0.03); lid.add(plane);
      const lines = [['#8fb3ff', 90], ['#e9b949', 120], ['#d97757', 70], ['#8fb3ff', 140], ['#7cc79a', 100]];
      let last = -1;
      return t => {
        typing(c, t);
        const p = phase(t, 4), n = Math.floor(p * 8);
        if (n !== last) {
          last = n;
          const x = scr.ctx; x.fillStyle = '#1e2a38'; x.fillRect(0, 0, 256, 160);
          for (let i = 0; i < Math.min(lines.length, n); i++) { x.fillStyle = lines[i][0]; x.fillRect(18 + (i % 2) * 16, 14 + i * 20, lines[i][1], 10); }
          if (n >= 6) { x.strokeStyle = '#6fbf5f'; x.lineWidth = 9; x.beginPath(); x.moveTo(170, 120); x.lineTo(190, 140); x.lineTo(230, 100); x.stroke(); }
          scr.tex.needsUpdate = true;
        }
        return c;
      };
    },
    tester(K, g) {
      const c = critter(K, { hat: true }); c.g.position.x = -0.8; g.add(c.g);
      const bx = new THREE.Group(); bx.position.set(1.1, 0, 0.3); g.add(bx);
      K.box(1.3, 0.85, 1.0, C.card, 0, 0, 0, bx);
      const flap = side => {
        const f = new THREE.Group(); f.position.set(side * 0.65, 0.85, 0); bx.add(f);
        K.box(0.65, 0.04, 1.0, C.cardLight, -side * 0.325, 0, 0, f); return f;
      };
      const fl = flap(-1), fr = flap(1);
      const tape = K.box(0.25, 0.03, 1.04, C.gold, 0, 0.88, 0, bx);
      const clip = new THREE.Group(); clip.position.set(0, 0.95, 0.72); c.g.add(clip);
      K.box(0.55, 0.7, 0.04, C.wood, 0, 0, 0, clip); K.box(0.45, 0.58, 0.02, C.paper, 0, 0.05, 0.03, clip);
      const ticks = [0.5, 0.3, 0.1].map(y => K.box(0.08, 0.08, 0.02, C.green, -0.14, y, 0.05, clip));
      c.armL.rotation.x = -1.1; c.armR.rotation.x = -1.1;
      return t => {
        const p = phase(t, 4.4);
        const close = easeInOut(clamp01((p - 0.45) / 0.15)) - easeInOut(clamp01((p - 0.92) / 0.08));
        fl.rotation.z = -1.9 * (1 - close); fr.rotation.z = 1.9 * (1 - close);
        const tp = clamp01((p - 0.62) / 0.1);
        tape.visible = p > 0.62 && p < 0.92; tape.scale.set(1, 1, Math.max(0.001, easeInOut(tp)));
        ticks.forEach((m, i) => pop(m, p, 0.1 + i * 0.12, 0.92));
        return c;
      };
    },
    checker(K, g) {
      // rubric checker: walks down a tall checklist board, ticks and one cross appearing
      const c = critter(K); c.g.position.x = -0.7; c.g.rotation.y = 0.5; g.add(c.g);
      const b = new THREE.Group(); b.position.set(1.2, 0, 0.3); b.rotation.y = -0.5; g.add(b);
      K.box(0.1, 0.5, 0.1, C.metal, 0, 0, 0, b); K.box(1.0, 0.08, 0.6, C.metalDark, 0, 0, 0, b);
      K.box(1.5, 1.9, 0.1, C.wood, 0, 0.5, 0, b); K.box(1.32, 1.7, 0.04, C.paper, 0, 0.6, 0.06, b);
      K.box(0.5, 0.14, 0.12, C.metal, 0, 2.32, 0.04, b);
      const ys = [2.0, 1.72, 1.44, 1.16, 0.88];
      ys.forEach((y, i) => K.box(i === 2 ? 0.6 : 0.8, 0.06, 0.02, 0xc9bfae, 0.12, y, 0.09, b));
      const marks = ys.map((y, i) => K.box(0.13, 0.13, 0.03, i === 3 ? 0xd9534f : C.green, -0.48, y - 0.03, 0.09, b));
      const pen = K.box(0.08, 0.08, 0.3, 0x2a2f38, 0, -0.5, 0.15, c.armR);
      return t => {
        const p = phase(t, 5.5);
        marks.forEach((m, i) => pop(m, p, 0.08 + i * 0.15, 0.95));
        c.armR.rotation.z = 1.15 + 0.2 * Math.sin(t * 5);
        c.armR.rotation.y = -0.4 + 0.15 * Math.sin(t * 2.2);
        return c;
      };
    },
    factcheck(K, g) {
      // fact checker: a magnifier glides between the work and the source it was taken from
      const c = critter(K, { antenna: true }); g.add(c.g); desk(K, g);
      K.box(0.85, 0.03, 0.8, C.paper, -0.6, 0.88, 1.0, g); K.box(0.85, 0.03, 0.8, C.white, 0.6, 0.88, 1.0, g);
      [0.75, 0.95, 1.15].forEach(z => { K.box(0.6, 0.02, 0.06, 0xc9bfae, -0.6, 0.91, z, g); K.box(0.6, 0.02, 0.06, 0x8fb3ff, 0.6, 0.91, z, g); });
      const same = K.box(0.34, 0.1, 0.1, C.green, 0, 0.95, 1.0, g), same2 = K.box(0.34, 0.1, 0.1, C.green, 0, 0.95, 1.22, g);
      const mag = new THREE.Group(); g.add(mag);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 18), K.mat(C.metal, { metalness: 0.3, roughness: 0.4 }));
      ring.rotation.x = Math.PI / 2; ring.castShadow = true; mag.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.21, 18), K.mat(0x9fd3ff, { transparent: true, opacity: 0.5 }));
      lens.rotation.x = -Math.PI / 2; mag.add(lens);
      K.box(0.07, 0.07, 0.4, C.wood, 0.0, -0.03, -0.44, mag);
      c.armR.rotation.x = -1.0;
      return t => {
        const p = phase(t, 4), side = p < 0.5 ? easeInOut(clamp01(p / 0.25)) : 1 - easeInOut(clamp01((p - 0.5) / 0.25));
        mag.position.set(-0.6 + 1.2 * side, 1.14 + 0.03 * Math.sin(t * 5), 0.95 + 0.1 * Math.sin(t * 1.7));
        pop(same, p, 0.3, 0.95); pop(same2, p, 0.8, 0.97);
        if (c.bulb) c.bulb.material.emissiveIntensity = p > 0.3 && p < 0.45 ? 1.6 : 0.4;
        c.armR.rotation.x = -1.0 - 0.1 * Math.sin(t * 3);
        return c;
      };
    },
    scorer(K, g) {
      // scorer: bars fill on a scoreboard, then the stamp comes down on the marked sheet
      const c = critter(K); c.g.position.x = -0.75; g.add(c.g);
      const b = new THREE.Group(); b.position.set(1.25, 0, -0.1); b.rotation.y = -0.35; g.add(b);
      K.box(0.08, 0.9, 0.08, C.metal, -0.8, 0, 0, b); K.box(0.08, 0.9, 0.08, C.metal, 0.8, 0, 0, b);
      K.box(1.9, 1.3, 0.1, C.dark, 0, 0.85, 0, b);
      const bars = [0.5, 0.8, 0.65, 1.0, 0.9].map((h, i) => {
        const m = K.box(0.22, h * 0.95, 0.04, [0x8fb3ff, 0xc59cf0, 0x8fb3ff, C.green, C.gold][i], -0.64 + i * 0.32, 0.95, 0.07, b);
        m.userData.h = h; return m;
      });
      const table = new THREE.Group(); table.position.set(-0.1, 0, 1.05); g.add(table);
      K.box(1.3, 0.7, 0.8, C.wood, 0, 0, 0, table); K.box(1.4, 0.07, 0.9, C.woodTop, 0, 0.7, 0, table);
      K.box(0.7, 0.03, 0.6, C.paper, 0, 0.78, 0, table);
      const seal = K.box(0.3, 0.02, 0.3, C.green, 0, 0.81, 0, table);
      const stamp = new THREE.Group(); stamp.position.set(0.25, -0.35, 0.3); c.armR.add(stamp);
      K.box(0.14, 0.3, 0.14, C.woodDark, 0, 0, 0, stamp); K.box(0.3, 0.1, 0.3, 0x845a9c, 0, -0.1, 0, stamp);
      return t => {
        const p = phase(t, 4.6);
        bars.forEach((m, i) => {
          const k = easeInOut(clamp01((p - i * 0.11) / 0.14)) * clamp01((0.96 - p) / 0.04);
          m.scale.y = Math.max(0.001, k); m.position.y = 0.95 + (m.userData.h * 0.95 * m.scale.y) / 2;
        });
        const s = phase(t, 1.15);
        c.armR.rotation.x = s < 0.55 ? -1.5 + 0.3 * easeInOut(s / 0.55) : s < 0.68 ? -1.2 + 1.0 * Math.pow((s - 0.55) / 0.13, 2) : -0.2 - 1.3 * easeInOut((s - 0.68) / 0.32);
        pop(seal, p, 0.62, 0.96);
        return c;
      };
    },
  };
  const TEAM_JOBS = { analyst: ['reader', 'planner', 'sorter'], finder: ['searcher', 'bookworm', 'filer'],
    researcher: ['highlighter', 'crosscheck', 'outliner'], builder: ['maker', 'coder', 'tester'], evaluator: ['checker', 'factcheck', 'scorer'] };


  /* ---------- one team room (used by both the team page and the whole office) ---------- */
  function buildRoom(K, parent, team, o) {
    o = o || {};
    const T = TEAMS[team] || TEAMS.analyst, room = new THREE.Group();
    room.userData.team = team;
    parent.add(room);
    const wallH = o.low ? 1.1 : 2.6;
    K.box(13, 0.7, 13, T.floor, 0, -0.7, 0, room);
    K.box(13.4, 0.12, 13.4, T.wall, 0, -0.82, 0, room);
    // Four walls (windows on tall ones). A wall fades away while the camera is on its far side.
    const walls = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([nx, nz]) => {
      const g = new THREE.Group(); g.position.set(nx * 6.35, 0, nz * 6.35); g.rotation.y = Math.atan2(nx, nz) + Math.PI; room.add(g);
      const wallMat = K.track(new THREE.MeshStandardMaterial({ color: T.wall, roughness: 0.85, flatShading: true, transparent: true, opacity: 1 }));
      const glassMat = K.track(new THREE.MeshStandardMaterial({ color: 0x9fd3ff, roughness: 0.3, transparent: true, opacity: 0.55 }));
      K.box(13, wallH, 0.3, wallMat, 0, 0, 0, g).castShadow = false;
      if (!o.low) [-2.8, 2.8].forEach(x => { K.box(2.4, 1.2, 0.05, glassMat, x, 1.0, 0.18, g).castShadow = false; });
      return { nx, nz, mats: [[wallMat, 1], [glassMat, 0.55]], fade: 1 };
    });
    const plant = new THREE.Group(); plant.position.set(-5.3, 0, 5.0); room.add(plant);
    K.box(0.6, 0.6, 0.6, 0x6b4e33, 0, 0, 0, plant);
    const leaf = new THREE.Mesh(K.track(new THREE.IcosahedronGeometry(0.55, 0)), K.mat(0x3f8a55)); leaf.position.y = 1.05; leaf.castShadow = true; plant.add(leaf);
    const leaf2 = new THREE.Mesh(K.track(new THREE.IcosahedronGeometry(0.35, 0)), K.mat(0x57a86b)); leaf2.position.set(0.3, 1.5, 0.1); leaf2.castShadow = true; plant.add(leaf2);
    K.box(2.6, 0.05, 1.8, 0xffffff, 0, 0.001, 4.2, room, { transparent: true, opacity: 0.12 });
    // glowing outline for hover / working
    const ringMat = K.track(new THREE.MeshBasicMaterial({ color: 0xd97757, transparent: true, opacity: 0 }));
    [[13.8, 0.25, 0, 6.9], [13.8, 0.25, 0, -6.9], [0.25, 13.8, 6.9, 0], [0.25, 13.8, -6.9, 0]].forEach(([w, d, x, z]) => {
      const m = K.box(w, 0.12, d, ringMat, x, -0.7, z, room); m.castShadow = false;
    });
    const spots = [[-3.5, 2.1], [0.2, -0.1], [3.7, -2.5]];
    const workers = TEAM_JOBS[team].map((job, i) => {
      const g = new THREE.Group(); g.position.set(spots[i][0], 0, spots[i][1]); room.add(g);
      return { g, update: JOBS[job](K, g), role: T.roles[i], offset: i * 1.37 };
    });
    let active = true, glow = 0, glowGoal = 0;
    const v = new THREE.Vector3();
    return {
      room, team, workers,
      setActive(a) { active = a; },
      get active() { return active; },
      setGlow(g) { glowGoal = g; },
      update(dt, clockT, camera) {
        workers.forEach(w => {
          const tt = clockT + w.offset, c = w.update(tt);
          const bt = tt % 4, blink = bt > 3.8 ? Math.sin(((bt - 3.8) / 0.2) * Math.PI) : 0;
          const eyeY = !active ? 0.25 : 1 - 0.8 * blink;
          c.eyes.forEach(e => { e.scale.y += (eyeY - e.scale.y) * Math.min(1, dt * 20); });
          c.g.position.y = active ? (Math.sin(tt * 3.2) + 1) * 0.025 : 0;
          w.c = c;
        });
        room.worldToLocal(v.copy(camera.position));
        walls.forEach(w => {
          const outside = v.x * w.nx + v.z * w.nz > 5.5;
          w.fade += ((outside ? 0.08 : 1) - w.fade) * (1 - Math.exp(-dt * 6));
          w.mats.forEach(([m, base]) => { m.opacity = base * w.fade; m.depthWrite = w.fade > 0.9; });
        });
        glow += (glowGoal - glow) * (1 - Math.exp(-dt * 8));
        ringMat.opacity = glow;
      },
    };
  }

  /* ---------- scene colours: a light warm office by default, charcoal when the page is in dark mode ---------- */
  // the page pins one theme with <html data-theme>; only follow the system when it does not
  const THEME = document.documentElement.dataset.theme;
  const DARK = THEME ? THEME === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const SCENE = DARK
    ? { bg: 0x03050d, ground: 0x060a1a, hub: 0x14205a, hubEdge: 0x0a1233, road: 0x14205a, dash: 0x4a6ee0, node: 0x4f8bff, nodeGlow: 0x4f8bff,
        line: 0x4f8bff, dot: 0x4a6ee0, dotOn: 0x7aa6ff, sky: 0xc9d8ff, below: 0x080e24, skyPower: 0.75, sun: 0.75 }
    : { bg: 0xe9edf9, ground: 0xe3e8f8, hub: 0xffffff, hubEdge: 0xd9e0f7, road: 0xd9e0f6, dash: 0xffffff, node: 0x3d6bff, nodeGlow: 0x3d6bff,
        line: 0x6f93ff, dot: 0x9fb4ee, dotOn: 0x3d6bff, sky: 0xf2f4ff, below: 0x9aa8dc, skyPower: 0.7, sun: 0.85 };

  /* ---------- shared viewer: renderer, lights, smooth 360° orbit, buttons, loop ---------- */
  function createViewer(host, opts) {
    const owned = [];
    const track = o => { owned.push(o); return o; };
    const K = Object.assign(makeKit(track), { track });

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement; canvas.className = 's3-canvas';
    canvas.style.opacity = '0'; canvas.style.transition = 'opacity .7s cubic-bezier(.22,1,.36,1)';
    let shown = false;
    setTimeout(() => { shown = true; canvas.style.opacity = '1'; }, 450);   // never left invisible if frames are paused
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
    scene.add(new THREE.HemisphereLight(SCENE.sky, SCENE.below, SCENE.skyPower));
    const sun = new THREE.DirectionalLight(0xffffff, SCENE.sun);
    const S = opts.shadowSize || 10;
    sun.position.set(S * 0.8, S * 1.4, S * 0.9); sun.castShadow = true;
    sun.shadow.mapSize.set(opts.shadowMap || 1024, opts.shadowMap || 1024);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: S * 4 });
    scene.add(sun);

    if (opts.background) { scene.background = new THREE.Color(opts.background); scene.fog = new THREE.Fog(opts.background, opts.fog[0], opts.fog[1]); }
    const built = opts.build(K, scene);

    // 360° orbit: `goal` is where the user wants to be, `cam` eases towards it every frame.
    const home = opts.home, lim = opts.limits;
    const cam = Object.assign({}, home), goal = Object.assign({}, home), target = new THREE.Vector3(...opts.target);
    let auto = false, drag = null, vel = 0, idle = 0, lastX = 0, lastT = 0, travelled = 0;
    function updateCam(dt) {
      if (!drag) {
        goal.theta += vel * dt; vel *= Math.exp(-dt * 2.8);
        idle += dt;
        goal.theta += (auto && idle > 2.5 ? (opts.spin || 0.18) * Math.min(1, (idle - 2.5) / 1.5) : 0) * dt;
      }
      goal.phi = Math.min(lim.phi[1], Math.max(lim.phi[0], goal.phi)); goal.r = Math.min(lim.r[1], Math.max(lim.r[0], goal.r));
      const k = 1 - Math.exp(-dt * (drag ? 14 : 5));
      cam.theta += (goal.theta - cam.theta) * k; cam.phi += (goal.phi - cam.phi) * k; cam.r += (goal.r - cam.r) * k;
      camera.position.set(target.x + cam.r * Math.sin(cam.phi) * Math.sin(cam.theta), target.y + cam.r * Math.cos(cam.phi), target.z + cam.r * Math.sin(cam.phi) * Math.cos(cam.theta));
      camera.lookAt(target);
    }
    const ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
    function pickAt(e) {
      if (!opts.pickables) return null;
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(opts.pickables(built), true)[0];
      let o = hit && hit.object;
      while (o && !o.userData.team) o = o.parent;
      return o ? o.userData.team : null;
    }
    const onDown = e => {
      drag = { x: e.clientX, y: e.clientY, t: goal.theta, p: goal.phi }; vel = 0; idle = 0; travelled = 0; touchedAt = performance.now();
      lastX = e.clientX; lastT = performance.now();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      canvas.classList.add('grab');
    };
    const onMove = e => {
      if (!drag) {
        if (opts.onHover) { const t = pickAt(e); canvas.style.cursor = t ? 'pointer' : ''; opts.onHover(t, built); }
        return;
      }
      travelled = Math.max(travelled, Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y));
      goal.theta = drag.t - (e.clientX - drag.x) * 0.008; goal.phi = drag.p - (e.clientY - drag.y) * 0.006;
      const now = performance.now(), dtm = Math.max(1, now - lastT);
      vel = vel * 0.6 + (-(e.clientX - lastX) * 0.008 / (dtm / 1000)) * 0.4; lastX = e.clientX; lastT = now;
    };
    const onUp = e => {
      if (!drag) return;
      if (performance.now() - lastT > 80) vel = 0;
      vel = Math.max(-2.5, Math.min(2.5, vel));
      const click = travelled < 6;
      drag = null; idle = 0; canvas.classList.remove('grab');
      if (click) { vel = 0; const t = pickAt(e); if (t && opts.onPick) opts.onPick(t); }
    };
    // A plain scroll still scrolls the page; zoom with pinch / ⌘ or Ctrl + scroll, or right after touching the view.
    let touchedAt = -1e9;
    const onWheel = e => {
      if (!(e.ctrlKey || e.metaKey || performance.now() - touchedAt < 4000)) return;
      e.preventDefault(); touchedAt = performance.now();
      goal.r *= Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))); idle = 0;
    };
    const onLeave = () => { if (opts.onHover) opts.onHover(null, built); canvas.style.cursor = ''; };
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    let hostEl = null, ro = null, labels = [];
    function size() {
      if (!hostEl) return;
      const w = hostEl.clientWidth || 600, h = hostEl.clientHeight || 420;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      // widen the lens on tall/narrow screens so the whole scene still fits
      const base = opts.fov || 38;
      camera.fov = camera.aspect < 1.4 ? Math.min(70, base * Math.pow(1.4 / camera.aspect, 0.7)) : base;
      camera.updateProjectionMatrix();
    }
    function attach(h) {
      hostEl = h; h.prepend(canvas);
      labels = opts.labels ? opts.labels(h, built) : [];
      const btns = h.querySelector('.s3-ui');
      if (btns) {
        const spinBtn = btns.querySelector('[data-3d=spin]');
        if (spinBtn) spinBtn.classList.toggle('on', auto);
        btns.onclick = e => {
          const b = e.target.closest('[data-3d]'); if (!b) return;
          const what = b.dataset['3d'];
          if (what === 'reset') {
            const turns = Math.round((goal.theta - home.theta) / (Math.PI * 2));
            Object.assign(goal, home, { theta: home.theta + turns * Math.PI * 2 }); vel = 0; idle = 0;
          }
          if (what === 'spin') { auto = !auto; idle = 3; }
          if (what === 'in') goal.r /= 1.2;
          if (what === 'out') goal.r *= 1.2;
          if (spinBtn) spinBtn.classList.toggle('on', auto);
        };
      }
      if (ro) ro.disconnect();
      ro = new ResizeObserver(size); ro.observe(h); size();
    }

    let clockT = 0, last = performance.now(), raf = 0, alive = true;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const v = new THREE.Vector3(), c2 = new THREE.Vector3();
    function frame(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!reduce) clockT += dt;
      updateCam(dt);
      opts.update(built, dt, clockT, camera);
      if (hostEl) labels.forEach(l => {
        l.at(v, camera); v.project(camera);
        const behind = v.z > 1;
        const W = hostEl.clientWidth, H = hostEl.clientHeight;
        let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H, ax = -0.5, ay = -1;
        // a room card hangs off the room's outer side (above, below, left or right, whichever way that side faces on screen)
        if (l.center) {
          l.center(c2); c2.project(camera);
          const dx = x - (c2.x * 0.5 + 0.5) * W, dy = y - (-c2.y * 0.5 + 0.5) * H;
          if (Math.abs(dy) * 1.3 >= Math.abs(dx)) { ay = dy < 0 ? -1 : 0; y += dy < 0 ? -6 : 6; }
          else if (l.top) {
            // a room off to the side: the card goes above that room's far wall instead, so it is not pushed back over the room
            l.top(c2, camera); c2.project(camera);
            x = (c2.x * 0.5 + 0.5) * W; y = (-c2.y * 0.5 + 0.5) * H - 6;
          }
          else { ay = -0.5; ax = dx < 0 ? -1 : 0; x += dx < 0 ? -6 : 6; }
        }
        if (l.below) { ay = 0; y += 6; }
        const ew = l.el.offsetWidth, eh = l.el.offsetHeight;
        let left = x + ax * ew, top = y + ay * eh;
        // a label that asks for it (keep) stays whole inside the view instead of being cut off
        if (l.keep) { left = Math.max(6, Math.min(W - ew - 6, left)); top = Math.max(44, Math.min(H - eh - 30, top)); }
        l.el.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0)`;
        l.el.style.visibility = behind ? 'hidden' : '';
      });
      renderer.render(scene, camera);
      if (!shown) { shown = true; requestAnimationFrame(() => { canvas.style.opacity = '1'; }); }
      raf = requestAnimationFrame(frame);
    }
    attach(host);
    raf = requestAnimationFrame(frame);
    return {
      built, attach,
      get view() { return { theta: +cam.theta.toFixed(3), r: +cam.r.toFixed(2), auto }; },
      // screen position (px, relative to the canvas) of a world point, for tests and overlays
      screenOf(x, y, z) { const p = new THREE.Vector3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [r.left + (p.x * 0.5 + 0.5) * r.width, r.top + (-p.y * 0.5 + 0.5) * r.height]; },
      dispose() {
        alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect();
        scene.traverse(o => { if (o.geometry && !owned.includes(o.geometry)) o.geometry.dispose(); });
        owned.forEach(o => o.dispose && o.dispose());
        renderer.dispose(); canvas.remove();
      },
    };
  }

  /* ---------- a team page: one room up close ---------- */
  function mount(host, team, state) {
    // one team's glass pod on a small glowing platform, the same look as the office plaza
    let roomRef = null;
    const home = { theta: 0.5, phi: 0.98, r: 23.5 };
    const view = createViewer(host, {
      home, limits: { phi: [0.22, 1.45], r: [14, 52] }, target: [0, 0.2, 0.8], fov: 34,
      shadowSize: 16, shadowMap: 2048, background: DARK ? SCENE.bg : null, fog: [60, 140],
      build(K, scene) {
        const ground = K.box(200, 0.2, 200, SCENE.ground, 0, -2.4, 0, scene); ground.castShadow = false;
        if (!DARK) { ground.material = K.track(new THREE.ShadowMaterial({ opacity: 0.1 })); ground.receiveShadow = true; }
        const plat = new THREE.Group(); scene.add(plat);
        slab(K, superShape(10.3, 8.9, 5), 1.0, K.mat(0xdfe4f6, { flatShading: false, roughness: 0.6 }), -1.3, plat);
        slab(K, superShape(10.8, 9.4, 5), 0.26, K.track(new THREE.MeshStandardMaterial({ color: 0xc9d4ff, emissive: 0x8fa8ff, emissiveIntensity: 1.1 })), -1.0, plat);
        slab(K, superShape(10.5, 9.1, 5), 1.0, K.track(new THREE.MeshStandardMaterial({ color: 0xf7f8fd, roughness: 0.35 })), 0, plat, 0.2);
        const open = Math.atan2(Math.cos(home.theta), Math.sin(home.theta));      // the side that faces the camera
        roomRef = buildPod(K, scene, team, { at: [0, 0], open });
        plant(K, scene, -9.1, -5.6, 1.1); plant(K, scene, 9.2, -5.2, 0.95);
        roomRef.setActive(state !== 'waiting' && state !== 'skipped');
        return roomRef;
      },
      update(room, dt, t) { room.update(dt, t); room.labels && room.labels.forEach(l => l.classList.toggle('sleep', !room.active)); },
      labels(h, room) {
        const box = h.querySelector('.s3-labels'); if (!box) return [];
        box.innerHTML = room.workers.map(w => `<span class="s3-tag"><b>${w.role}</b><i class="zz">z Z</i></span>`).join('');
        room.labels = [...box.children];
        return room.workers.map((w, i) => ({ el: room.labels[i], at: v => { v.set(0, (w.c ? w.c.top : 1.6) + 0.5, 0); w.g.localToWorld(v); } }));
      },
    });
    return Object.assign(view, {
      team,
      setState(st) { roomRef.setActive(st !== 'waiting' && st !== 'skipped'); },
    });
  }

  /* ---------- the whole office: the rooms around The Brain, work handed on clockwise ---------- */
  // Older runs keep the four corners. A run with a Researcher has five rooms in a ring, each turned to face The Brain,
  // one of them nearest the camera, so the five cards above them never cover each other (even on a phone).
  const HOME_THETA = 0.35, RING = 17.5;
  const SPOTS4 = { analyst: [-12, -10], finder: [12, -10], builder: [12, 10], evaluator: [-12, 10] };
  const SPOTS5 = {};
  ['builder', 'evaluator', 'analyst', 'finder', 'researcher'].forEach((team, i) => {
    const ang = HOME_THETA - i * Math.PI * 0.4;      // 72° apart, the Builder in front
    // turned square to the ring, by whichever quarter turn keeps the workers facing the camera
    SPOTS5[team] = [RING * Math.sin(ang), RING * Math.cos(ang), ang - Math.round((ang - HOME_THETA) / (Math.PI / 2)) * (Math.PI / 2)];
  });
  // Without the Source finder in the list (the viewer folds it into the Researcher) the ring has four rooms, a quarter turn apart.
  const SPOTS_R4 = {};
  ['builder', 'evaluator', 'analyst', 'researcher'].forEach((team, i) => {
    const ang = HOME_THETA - i * Math.PI * 0.5;
    SPOTS_R4[team] = [RING * 0.85 * Math.sin(ang), RING * 0.85 * Math.cos(ang), ang - Math.round((ang - HOME_THETA) / (Math.PI / 2)) * (Math.PI / 2)];
  });
  function mountOffice(host, agents, onPick) {
    let hovered = null;
    const five = agents.some(a => a.id === 'researcher'), withFinder = agents.some(a => a.id === 'finder');
    // the usual team (Researcher in, Source finder folded into it) gets the glass plaza
    if (five && !withFinder) return mountPlaza(host, agents, onPick);
    const OFFICE_SPOTS = !five ? SPOTS4 : withFinder ? SPOTS5 : SPOTS_R4;
    const order = ['analyst', 'finder', 'researcher', 'builder', 'evaluator'].filter(t => OFFICE_SPOTS[t]);
    // on a tall, narrow screen the five rooms are seen from higher up and a fifth of a turn round: two rooms in front, one at the back
    const tall = five && host.clientWidth < host.clientHeight * 0.9;
    const home = tall ? { theta: HOME_THETA + Math.PI / 5, phi: 0.6, r: 78 } : { theta: HOME_THETA, phi: 0.9, r: five ? 80 : 74 };
    // the ring reaches further forward than the four corners did: look at a point a little in front of The Brain
    const ahead = five && !tall ? 3 : 0;
    const view = createViewer(host, {
      home, limits: { phi: [0.25, 1.42], r: [24, 140] }, fov: 30, target: [ahead * Math.sin(home.theta), 0, ahead * Math.cos(home.theta)],
      shadowSize: 34, shadowMap: 2048, spin: 0.12, background: DARK ? SCENE.bg : null, fog: [110, 220],
      build(K, scene) {
        const ground = K.box(400, 0.2, 400, SCENE.ground, 0, -1.05, 0, scene); ground.castShadow = false;
        // light theme: the floor is see-through glass that only catches the rooms' shadows, so the card's frosted glass shows behind
        if (!DARK) { ground.material = K.track(new THREE.ShadowMaterial({ opacity: 0.13 })); ground.receiveShadow = true; }
        // The Brain hub
        const hub = new THREE.Group(); scene.add(hub);
        K.box(8, 0.6, 8, SCENE.hub, 0, -0.75, 0, hub); K.box(8.3, 0.12, 8.3, SCENE.hubEdge, 0, -0.85, 0, hub);
        const nodeMat = K.track(new THREE.MeshStandardMaterial({ color: SCENE.node, emissive: SCENE.nodeGlow, emissiveIntensity: 0.9 }));
        const pts = [[-2, -1.2], [1.2, -2], [2.4, 0.4], [-0.4, 1.8], [-2.6, 1.2], [0.6, -0.2], [1.8, 2.2]];
        const nodes = pts.map(([x, z]) => {
          const m = new THREE.Mesh(K.track(new THREE.SphereGeometry(0.28, 12, 10)), nodeMat); m.position.set(x, 0.5, z); hub.add(m); return m;
        });
        const lineGeo = K.track(new THREE.BufferGeometry());
        const seg = [];
        pts.forEach((a, i) => pts.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3.6) seg.push(a[0], 0.5, a[1], b[0], 0.5, b[1]); }));
        lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
        const lineMat = K.track(new THREE.LineBasicMaterial({ color: SCENE.line, transparent: true, opacity: 0.6 }));
        hub.add(new THREE.LineSegments(lineGeo, lineMat));
        // rooms + roads
        const rooms = {}, roads = {};
        order.forEach(team => {
          const [x, z, turn] = OFFICE_SPOTS[team];
          const r = buildRoom(K, scene, team, { low: true }); r.room.position.set(x, 0, z); r.room.rotation.y = turn || 0; rooms[team] = r;
          const len = Math.hypot(x, z), ang = Math.atan2(x, z);
          const road = new THREE.Group(); road.rotation.y = ang; scene.add(road);
          const from = 4.2, to = len - 6.6, mid = (from + to) / 2;
          K.box(2.4, 0.1, to - from, SCENE.road, 0, -0.75, mid, road).castShadow = false;
          for (let d = from + 0.6; d < to - 0.3; d += 1.2) K.box(0.14, 0.02, 0.6, SCENE.dash, 0, -0.64, d, road).castShadow = false;
          const pmat = K.track(new THREE.MeshStandardMaterial({ color: SCENE.node, emissive: SCENE.nodeGlow, emissiveIntensity: 1.4 }));
          const packet = new THREE.Mesh(K.track(new THREE.SphereGeometry(0.35, 14, 10)), pmat); road.add(packet); packet.visible = false;
          roads[team] = { packet, from, to };
        });
        // Dotted links like a network map: The Brain to every room, and room to room in the order work is handed on.
        // Dots drift along each arc; the link to a working team runs faster and brighter.
        const links = [];
        function dotted(from, to, lift, n, team) {
          const mid = from.clone().add(to).multiplyScalar(0.5); mid.y = Math.max(from.y, to.y) + lift;
          const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
          const geo = K.track(new THREE.BufferGeometry());
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          const mat = K.track(new THREE.PointsMaterial({ color: SCENE.dot, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false }));
          const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
          links.push({ curve, geo, mat, n, team, shift: 0 });
        }
        const brain = new THREE.Vector3(0, 1.2, 0);
        const top = team => { const [x, z] = OFFICE_SPOTS[team]; return new THREE.Vector3(x, 5.2, z); };
        order.forEach(team => dotted(brain, top(team), 7, 22, team));
        order.slice(1).forEach((team, i) => dotted(top(order[i]), top(team), 9, 34, team));
        // faint network lines fanning out from The Brain into the distance
        [0.35, 1.25, 2.2, 3.0, 3.9, 4.7, 5.6].forEach((ang, i) => {
          dotted(brain, new THREE.Vector3(Math.sin(ang) * 46, 0, Math.cos(ang) * 46), 5 + (i % 3) * 3, 40, null);
        });
        return { rooms, roads, nodes, nodeMat, lineMat, links, states: {} };
      },
      pickables: b => Object.values(b.rooms).map(r => r.room),
      onPick,
      onHover(team, b) {
        hovered = team;
        Object.values(b.rooms).forEach(r => r.setGlow(r.team === team ? 0.95 : b.states[r.team] === 'running' ? 0.55 : 0));
        document.querySelectorAll('#office3d .s3-room').forEach(el => el.classList.toggle('hot', el.dataset.go === team));
      },
      update(b, dt, t, camera) {
        Object.values(b.rooms).forEach(r => r.update(dt, t, camera));
        const running = Object.entries(b.states).filter(([, s]) => s === 'running').map(([k]) => k);
        Object.entries(b.roads).forEach(([team, rd]) => {
          const on = b.states[team] === 'running';
          rd.packet.visible = on;
          if (on) { const p = (t * 0.45) % 1, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; rd.packet.position.set(0, -0.2 + 0.25 * Math.sin(p * Math.PI), rd.from + (rd.to - rd.from) * e); }
        });
        const pulse = running.length ? 0.7 + 0.6 * Math.sin(t * 4) : 0.6;
        b.nodeMat.emissiveIntensity = pulse; b.lineMat.opacity = running.length ? 0.45 + 0.35 * Math.sin(t * 4) : 0.45;
        b.nodes.forEach((n, i) => { n.position.y = 0.5 + 0.08 * Math.sin(t * 2 + i); });
        const tmp = new THREE.Vector3();
        b.links.forEach(l => {
          const on = b.states[l.team] === 'running';
          l.shift += dt * (on ? 7 : 1.2);
          l.mat.opacity += ((on ? 0.95 : l.team ? 0.5 : 0.22) - l.mat.opacity) * Math.min(1, dt * 4);
          l.mat.color.setHex(on ? SCENE.dotOn : SCENE.dot);
          const arr = l.geo.attributes.position.array;
          for (let i = 0; i < l.n; i++) {
            l.curve.getPoint(((i + l.shift) % l.n) / l.n, tmp);
            arr[i * 3] = tmp.x; arr[i * 3 + 1] = tmp.y; arr[i * 3 + 2] = tmp.z;
          }
          l.geo.attributes.position.needsUpdate = true;
        });
      },
      labels(h, b) {
        const box = h.querySelector('.s3-labels'); if (!box) return [];
        const out = [...box.querySelectorAll('.s3-room')].map(el => {
          const r = b.rooms[el.dataset.go]; if (!r) return null;
          el.onmouseenter = () => this_hover(el.dataset.go);
          el.onmouseleave = () => this_hover(null);
          // the card sits just outside the ring, on the room's outer side, so it never covers a room or The Brain
          const center = w => { w.set(0, 0, 0); r.room.localToWorld(w); return w; };
          const top = (w, cam) => {
            center(w); const dx = w.x - cam.position.x, dz = w.z - cam.position.z, d = Math.hypot(dx, dz) || 1;
            w.set(w.x + dx / d * 6.5, 2.8, w.z + dz / d * 6.5);
          };
          return { el, keep: five, center, top, at: w => {
            center(w); const d = Math.hypot(w.x, w.z) || 1;
            w.set(w.x / d * (d + 7.5), 1, w.z / d * (d + 7.5));
          } };
        }).filter(Boolean);
        const brain = box.querySelector('.s3-brain');
        if (brain) out.push({ el: brain, at: v => v.set(0, 2.4, 0) });
        return out;
      },
    });
    function this_hover(team) {
      Object.values(view.built.rooms).forEach(r => r.setGlow(r.team === team ? 0.95 : view.built.states[r.team] === 'running' ? 0.55 : 0));
    }
    function setAgents(list) {
      // a room with no agent in this run (older runs had three) stays asleep
      Object.keys(view.built.rooms).forEach(team => {
        if (list.some(a => a.id === team)) return;
        view.built.states[team] = 'waiting'; view.built.rooms[team].setActive(false); view.built.rooms[team].setGlow(0);
      });
      list.forEach(a => {
        view.built.states[a.id] = a.state;
        const r = view.built.rooms[a.id]; if (!r) return;
        r.setActive(a.state !== 'waiting' && a.state !== 'skipped');
        r.setGlow(hovered === a.id ? 0.95 : a.state === 'running' ? 0.55 : 0);
      });
    }
    setAgents(agents);
    return Object.assign(view, { kind: 'office', five, withFinder, setAgents });
  }


  /* ---------- the office as one glass plaza: a rounded platform with four glass pods, a robot hub and a lounge ---------- */
  // pod centres (x, z) on the platform; the hub sits behind the middle, the lounge in front
  const PLAZA = { researcher: [-12, -14], builder: [12, -14], analyst: [-16.5, 6], evaluator: [16.5, 6] };
  const PLAZA_HUB = [0, -5.5], PLAZA_LOUNGE = [0, 16.5];
  const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  // a rounded rectangle as a superellipse, from angle t0 to t1
  function superPts(a, b, t0, t1, steps, n) {
    const out = [], e = 2 / (n || 6);
    for (let i = 0; i <= steps; i++) { const t = t0 + (t1 - t0) * i / steps; out.push(new THREE.Vector2(a * spow(Math.cos(t), e), b * spow(Math.sin(t), e))); }
    return out;
  }
  function superShape(a, b, n) { const p = superPts(a, b, 0, Math.PI * 2, 96, n); return new THREE.Shape(p.slice(0, -1)); }
  // a slab from a 2D shape lying flat, top at y = top
  function slab(K, shape, depth, mat, top, parent, bevel) {
    const g = K.track(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 4, curveSegments: 48 }));
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.y = top - depth - (bevel || 0); m.receiveShadow = true; m.castShadow = true; parent.add(m); return m;
  }
  // a thin vertical strip that follows a 2D path: a curved glass wall
  function ribbon(K, pts, h, mat, parent) {
    const pos = [], idx = [];
    pts.forEach((p, i) => { pos.push(p.x, 0, p.y, p.x, h, p.y); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = K.track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.renderOrder = 2; parent.add(m); return m;
  }
  function rail(K, pts, y, r, mat, parent) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, y, p.y)));
    const m = new THREE.Mesh(K.track(new THREE.TubeGeometry(curve, pts.length * 2, r, 8, false)), mat); parent.add(m); return m;
  }
  function plant(K, parent, x, z, s) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s || 1); parent.add(g);
    const pot = new THREE.Mesh(K.track(new THREE.CylinderGeometry(0.55, 0.42, 0.9, 20)), K.mat(0xf4f5fa, { flatShading: false, roughness: 0.4 })); pot.position.y = 0.45; pot.castShadow = true; g.add(pot);
    const leafM = [K.mat(0x3f9a5a, { flatShading: true }), K.mat(0x5cb874, { flatShading: true }), K.mat(0x2f7f4a, { flatShading: true })];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, h = 1.1 + (i % 3) * 0.35;
      const leaf = new THREE.Mesh(K.track(new THREE.ConeGeometry(0.2, 1.5, 5)), leafM[i % 3]);
      leaf.position.set(Math.cos(a) * 0.3, h, Math.sin(a) * 0.3); leaf.rotation.set(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7); leaf.castShadow = true; g.add(leaf);
    }
    return g;
  }
  function bookshelf(K, parent, x, z, rot) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot || 0; parent.add(g);
    const w = 0xf3f4f9;
    K.box(2.4, 3.4, 0.7, w, 0, 0, 0, g);
    const cols = [0x6f8fe0, 0xf0b35a, 0x8fd0b0, 0xb79cff, 0xe86f8a, 0x5aa9e6];
    [0.5, 1.5, 2.5].forEach((y, r) => { K.box(2.2, 0.06, 0.02, 0xdfe3f0, 0, y - 0.02, 0.36, g);
      for (let i = 0; i < 6; i++) K.box(0.22, 0.62 + ((i + r) % 3) * 0.1, 0.5, cols[(i + r) % cols.length], -0.85 + i * 0.32, y + 0.04, 0.12, g); });
    return g;
  }
  function glowCanvas(K, w, h, draw) {
    const s = canvasScreen(K.track, w, h); draw(s.ctx, w, h); s.tex.needsUpdate = true; return s.tex;
  }

  function buildPod(K, parent, team, o) {
    o = o || {};
    const T = TEAMS[team] || TEAMS.analyst, room = new THREE.Group(); room.userData.team = team; parent.add(room);
    const [x, z] = o.at || PLAZA[team] || [0, 0]; room.position.set(x, 0, z);
    const A = 9, B = 7.6;
    const tint = new THREE.Color(T.floor).lerp(new THREE.Color(0xffffff), 0.12);
    slab(K, superShape(A + 0.35, B + 0.35, 6), 0.12, K.track(new THREE.MeshStandardMaterial({ color: T.wall, emissive: T.wall, emissiveIntensity: 0.35 })), 0.12, room);
    slab(K, superShape(A, B, 6), 0.18, K.track(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.55 })), 0.3, room);
    // glass walls round the back and the outer side; open towards the hub and the camera
    // on its own (a team page) the open side faces the camera; in the plaza it sits between the hub and the camera
    const toHub = o.open != null ? o.open : Math.atan2(PLAZA_HUB[1] - z, PLAZA_HUB[0] - x);
    const front = Math.PI / 2;                                         // +z faces the camera
    const gapA = o.open != null ? o.open : (toHub + front) / 2 + (Math.abs(toHub - front) > Math.PI ? Math.PI : 0);
    const span = 2 * Math.PI - 2.3;
    const pts = superPts(A - 0.15, B - 0.15, gapA + 1.15, gapA + 1.15 + span, 90, 6);
    const glass = K.track(new THREE.MeshPhysicalMaterial({ color: 0xd6e2ff, transparent: true, opacity: 0.34, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
    const H = 3.3;
    ribbon(K, pts, H, glass, room).position.y = 0.3;
    const railMat = K.track(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: T.wall, emissiveIntensity: 0.7 }));
    rail(K, pts, H + 0.3, 0.11, railMat, room);
    for (let i = 10; i < pts.length - 5; i += 15) K.box(0.08, H, 0.08, 0xffffff, pts[i].x, 0.3, pts[i].y, room);
    rail(K, pts, 0.36, 0.05, K.mat(0xffffff, { flatShading: false, roughness: 0.3 }), room);
    [pts[0], pts[pts.length - 1]].forEach(p => K.box(0.12, H, 0.12, 0xffffff, p.x, 0.3, p.y, room));
    // furniture round the edge, the workers in the middle
    const back = new THREE.Vector2(-Math.cos(toHub), -Math.sin(toHub));
    bookshelf(K, room, back.x * 4.3 + (x < 0 ? 1.6 : -1.6), Math.min(-3.6, back.y * 4.6), 0);
    plant(K, room, x < 0 ? -5.6 : 5.6, -3.6, 1.15);
    plant(K, room, x < 0 ? -5.8 : 5.8, 3.2, 0.95);
    const spots = [[-3.2, 2.0], [0.4, -0.4], [3.6, -2.6]];
    const inner = new THREE.Group(); inner.position.y = 0.3; room.add(inner);
    const workers = TEAM_JOBS[team].map((job, i) => {
      const g = new THREE.Group(); g.position.set(spots[i][0], 0, spots[i][1]); inner.add(g);
      return { g, update: JOBS[job](K, g), role: T.roles[i], offset: i * 1.37 };
    });
    let active = true, glow = 0, glowGoal = 0;
    return {
      room, team, workers,
      setActive(a) { active = a; }, get active() { return active; }, setGlow(g) { glowGoal = g; },
      update(dt, clockT) {
        workers.forEach(w => {
          const tt = clockT + w.offset, c = w.update(tt);
          const bt = tt % 4, blink = bt > 3.8 ? Math.sin(((bt - 3.8) / 0.2) * Math.PI) : 0;
          const eyeY = !active ? 0.25 : 1 - 0.8 * blink;
          c.eyes.forEach(e => { e.scale.y += (eyeY - e.scale.y) * Math.min(1, dt * 20); });
          c.g.position.y = active ? (Math.sin(tt * 3.2) + 1) * 0.025 : 0;
          w.c = c;
        });
        glow += (glowGoal - glow) * (1 - Math.exp(-dt * 8));
        railMat.emissiveIntensity = 0.7 + glow * 1.6;
      },
    };
  }

  function buildHubBot(K, parent) {
    const bot = new THREE.Group(); parent.add(bot);
    const white = K.track(new THREE.MeshPhysicalMaterial({ color: 0xf5f7fd, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
    const visorM = K.track(new THREE.MeshPhysicalMaterial({ color: 0x05070f, roughness: 0.05, clearcoat: 1 }));
    const glowB = K.track(new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x3fb8ff, emissiveIntensity: 1.6 }));
    const lilac = K.track(new THREE.MeshStandardMaterial({ color: 0x8e9bff, roughness: 0.35 }));
    const head = new THREE.Group(); head.position.y = 4.3; bot.add(head);
    const sk = new THREE.Mesh(K.track(new THREE.SphereGeometry(1.15, 48, 36)), white); sk.scale.set(1.3, 1.0, 1.05); sk.castShadow = true; head.add(sk);
    const vg = K.track(new THREE.SphereGeometry(1, 48, 36)), vp = vg.attributes.position;
    for (let i = 0; i < vp.count; i++) { vp.setX(i, spow(vp.getX(i), 0.55)); vp.setY(i, spow(vp.getY(i), 0.62)); }
    vg.computeVertexNormals();
    const vis = new THREE.Mesh(vg, visorM); vis.scale.set(1.1, 0.62, 0.55); vis.position.set(0, 0.02, 0.7); head.add(vis);
    const eyeM = K.track(new THREE.MeshBasicMaterial({ color: 0xbff0ff }));
    const eyes = [-0.42, 0.42].map(ex => { const e = new THREE.Mesh(K.track(new THREE.TorusGeometry(0.22, 0.06, 12, 32, Math.PI)), eyeM); e.position.set(ex, -0.02, 1.27); e.rotation.y = ex * 0.4; head.add(e); return e; });
    const smile = new THREE.Mesh(K.track(new THREE.TorusGeometry(0.2, 0.04, 10, 24, Math.PI)), eyeM); smile.rotation.z = Math.PI; smile.position.set(0, -0.3, 1.27); head.add(smile);
    [-1, 1].forEach(sd => {
      const ear = new THREE.Mesh(K.track(new THREE.CylinderGeometry(0.42, 0.45, 0.32, 32)), lilac); ear.rotation.z = Math.PI / 2; ear.position.set(sd * 1.58, 0, 0); head.add(ear);
      const f = new THREE.Mesh(K.track(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 32)), glowB); f.rotation.z = Math.PI / 2; f.position.set(sd * 1.76, 0, 0); head.add(f);
    });
    K.box(0.08, 0.5, 0.08, 0xdfe4f4, 0, 1.05, 0, head);
    const tip = new THREE.Mesh(K.track(new THREE.SphereGeometry(0.14, 16, 12)), glowB); tip.position.y = 1.62; head.add(tip);
    const prof = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI; prof.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * 0.72 * (1 + 0.12 * Math.cos(t))), -Math.cos(t) * 0.85)); }
    const body = new THREE.Mesh(K.track(new THREE.LatheGeometry(prof, 48)), white); body.position.y = 2.45; body.castShadow = true; bot.add(body);
    const aTex = glowCanvas(K, 128, 128, (x) => { x.font = '800 96px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#4fc3ff'; x.shadowBlur = 18; x.fillStyle = '#d9f6ff'; x.fillText('A', 64, 70); });
    const aP = new THREE.Mesh(K.track(new THREE.PlaneGeometry(0.75, 0.75)), K.track(new THREE.MeshBasicMaterial({ map: aTex, transparent: true, depthWrite: false }))); aP.position.set(0, 2.5, 0.74); bot.add(aP);
    [-1, 1].forEach(sd => { const arm = new THREE.Mesh(K.track(new THREE.SphereGeometry(0.22, 24, 16)), white); arm.scale.set(1, 2, 1); arm.position.set(sd * 0.85, 2.45, 0.05); arm.rotation.z = sd * 0.35; bot.add(arm); });
    return { bot, head, eyes, tip };
  }

  function mountPlaza(host, agents, onPick) {
    let hovered = null;
    const tall = host.clientWidth < host.clientHeight * 0.9;
    const home = tall ? { theta: 0, phi: 0.66, r: 140 } : { theta: 0, phi: 0.72, r: 116 };
    const view = createViewer(host, {
      home, limits: { phi: [0.25, 1.38], r: [30, 170] }, fov: 30, target: [0, -2, -2.5],
      shadowSize: 44, shadowMap: 2048, spin: 0.12, background: DARK ? SCENE.bg : null, fog: [130, 260],
      build(K, scene) {
        const ground = K.box(400, 0.2, 400, SCENE.ground, 0, -3.2, 0, scene); ground.castShadow = false;
        if (!DARK) { ground.material = K.track(new THREE.ShadowMaterial({ opacity: 0.1 })); ground.receiveShadow = true; }
        // the platform: a white rounded square turned to a diamond, on a glowing rim
        const plat = new THREE.Group(); plat.rotation.y = Math.PI / 4; scene.add(plat);
        const P = 30.5;
        slab(K, superShape(P - 0.6, P - 0.6, 4), 1.2, K.mat(0xdfe4f6, { flatShading: false, roughness: 0.6 }), -1.9, plat);
        const rimMat = K.track(new THREE.MeshStandardMaterial({ color: 0xc9d4ff, emissive: 0x8fa8ff, emissiveIntensity: 1.1 }));
        slab(K, superShape(P + 0.3, P + 0.3, 4), 0.3, rimMat, -1.55, plat);
        slab(K, superShape(P, P, 4), 1.55, K.track(new THREE.MeshStandardMaterial({ color: 0xf7f8fd, roughness: 0.35 })), 0, plat, 0.25);
        // glowing lines across the floor from the hub to every pod and to the lounge
        const lineMat = K.track(new THREE.MeshStandardMaterial({ color: 0xdfe8ff, emissive: 0x9fbcff, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }));
        const roads = {};
        const strip = (to, team) => {
          const dx = to[0] - PLAZA_HUB[0], dz = to[1] - PLAZA_HUB[1], len = Math.hypot(dx, dz);
          const g = new THREE.Group(); g.position.set(PLAZA_HUB[0], 0, PLAZA_HUB[1]); g.rotation.y = Math.atan2(dx, dz); scene.add(g);
          const from = 4.2, end = len - (team ? 7 : 5.8);
          K.box(0.22, 0.03, end - from, lineMat, 0, 0, (from + end) / 2, g).castShadow = false;
          if (team) {
            const packet = new THREE.Mesh(K.track(new THREE.SphereGeometry(0.32, 14, 10)), K.track(new THREE.MeshStandardMaterial({ color: 0x9fbcff, emissive: 0x3d6bff, emissiveIntensity: 1.8 })));
            packet.visible = false; g.add(packet); roads[team] = { packet, from, to: end };
          }
        };
        Object.keys(PLAZA).forEach(t => strip(PLAZA[t], t)); strip(PLAZA_LOUNGE, null);
        // the pods
        const rooms = {};
        Object.keys(PLAZA).forEach(team => { rooms[team] = buildPod(K, scene, team); });
        // the hub: a lit pedestal with the Arsenal robot, two holo panels and a glass arch sign
        const hub = new THREE.Group(); hub.position.set(PLAZA_HUB[0], 0, PLAZA_HUB[1]); hub.scale.setScalar(1.3); scene.add(hub);
        const glowMat = K.track(new THREE.MeshStandardMaterial({ color: 0x9fd6ff, emissive: 0x4f9dff, emissiveIntensity: 1.5 }));
        const wht = K.mat(0xf6f7fc, { flatShading: false, roughness: 0.3 });
        [[3.6, 3.8, 0.5, 0], [2.9, 3.1, 0.45, 0.5]].forEach(([r1, r2, h, y]) => { const c = new THREE.Mesh(K.track(new THREE.CylinderGeometry(r1, r2, h, 64)), wht); c.position.y = y + h / 2; c.castShadow = c.receiveShadow = true; hub.add(c); });
        [[3.75, 0.5], [3.05, 0.95]].forEach(([r, y]) => { const t = new THREE.Mesh(K.track(new THREE.TorusGeometry(r, 0.07, 10, 96)), glowMat); t.rotation.x = Math.PI / 2; t.position.y = y; hub.add(t); });
        const disc = new THREE.Mesh(K.track(new THREE.CylinderGeometry(2.3, 2.3, 0.04, 64)), glowMat); disc.position.y = 0.97; hub.add(disc);
        const hb = buildHubBot(K, hub);
        const holo = (draw, ang) => {
          const tex = glowCanvas(K, 256, 192, draw);
          const m = new THREE.Mesh(K.track(new THREE.PlaneGeometry(2.6, 1.95)), K.track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })));
          m.position.set(Math.sin(ang) * 3.4, 3.5, Math.cos(ang) * 3.4 - 0.4); m.rotation.y = ang; hub.add(m); return m;
        };
        const panelBg = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(170,220,255,.55)'); g.addColorStop(1, 'rgba(120,180,255,.3)'); x.fillStyle = g; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 22) : x.rect(4, 4, w - 8, h - 8); x.fill(); x.strokeStyle = 'rgba(220,245,255,.95)'; x.lineWidth = 4; x.stroke(); };
        const panels = [
          holo((x, w, h) => { panelBg(x, w, h); x.fillStyle = 'rgba(235,250,255,.95)'; [40, 70, 55, 100, 85, 125].forEach((v, i) => x.fillRect(34 + i * 32, 160 - v, 20, v)); }, -0.7),
          holo((x, w, h) => { panelBg(x, w, h); x.strokeStyle = 'rgba(235,250,255,.95)'; x.lineWidth = 7; x.lineCap = 'round';
            [44, 92, 140].forEach(y => { x.strokeRect(32, y - 14, 28, 28); x.beginPath(); x.moveTo(38, y); x.lineTo(45, y + 7); x.lineTo(56, y - 8); x.stroke(); x.beginPath(); x.moveTo(78, y); x.lineTo(220, y); x.stroke(); }); }, 0.7),
        ];
        const arch = new THREE.Shape(); arch.moveTo(-4, 0); arch.lineTo(-4, 6.5); arch.absarc(0, 6.5, 4, Math.PI, 0, true); arch.lineTo(4, 0); arch.lineTo(-4, 0);
        const archG = K.track(new THREE.ExtrudeGeometry(arch, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 4, curveSegments: 40 }));
        const archM = K.track(new THREE.MeshPhysicalMaterial({ color: 0xaab8ff, emissive: 0x6f7dff, emissiveIntensity: 0.25, transparent: true, opacity: 0.62, roughness: 0.1, clearcoat: 1 }));
        const archMesh = new THREE.Mesh(archG, archM); archMesh.position.set(0, 0.4, -4.4); hub.add(archMesh);
        const signTex = glowCanvas(K, 512, 512, (x, w) => {
          x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(80,110,255,.8)'; x.shadowBlur = 16;
          x.strokeStyle = '#ffffff'; x.lineWidth = 14; x.lineJoin = 'round';
          [[150, 1], [190, 0.8], [230, 0.6]].forEach(([y]) => { x.beginPath(); x.moveTo(w / 2, y - 50); x.lineTo(w / 2 + 90, y); x.lineTo(w / 2, y + 50); x.lineTo(w / 2 - 90, y); x.closePath(); x.stroke(); });
          x.font = '800 72px "Plus Jakarta Sans", Inter, sans-serif'; x.fillText('The Office', w / 2, 390);
        });
        const sign = new THREE.Mesh(K.track(new THREE.PlaneGeometry(6.4, 6.4)), K.track(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false })));
        sign.position.set(0, 7.6, -3.2); hub.add(sign);
        // the lounge in front: a round rug, a sofa, a pouf, a coffee table with books, and a planter on the edge
        const lounge = new THREE.Group(); lounge.position.set(PLAZA_LOUNGE[0], 0, PLAZA_LOUNGE[1]); scene.add(lounge);
        const rugTex = glowCanvas(K, 256, 256, (x) => { x.fillStyle = '#d9dce8'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; for (let r = 12; r < 126; r += 7) { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); } });
        const rug = new THREE.Mesh(K.track(new THREE.CircleGeometry(6.2, 64)), K.track(new THREE.MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 1 })));
        rug.rotation.x = -Math.PI / 2; rug.position.y = 0.04; rug.receiveShadow = true; lounge.add(rug);
        const sofa = new THREE.Group(); sofa.position.set(3.4, 0, -0.4); sofa.rotation.y = -0.45; lounge.add(sofa);
        const fab = K.mat(0xe7e9f2, { flatShading: false, roughness: 0.9 }), blue = K.mat(0x6f8fe0, { flatShading: false, roughness: 0.8 });
        K.box(4.6, 0.85, 2.0, fab, 0, 0.1, 0, sofa); K.box(4.6, 1.3, 0.6, fab, 0, 0.6, -0.75, sofa);
        [-2.45, 2.45].forEach(sx => { const a = new THREE.Mesh(K.track(new THREE.CylinderGeometry(0.42, 0.42, 2.0, 20)), fab); a.rotation.x = Math.PI / 2; a.position.set(sx, 1.0, 0); a.castShadow = true; sofa.add(a); });
        [-1.1, 1.1].forEach(sx => K.box(1.3, 1.0, 0.35, blue, sx, 1.0, -0.35, sofa));
        const pouf = new THREE.Mesh(K.track(new THREE.CylinderGeometry(1.1, 1.15, 1.0, 32)), blue); pouf.position.set(-3.6, 0.5, -0.6); pouf.castShadow = true; lounge.add(pouf);
        const wood = K.mat(0xd8b68c, { flatShading: false, roughness: 0.6 });
        const top = new THREE.Mesh(K.track(new THREE.CylinderGeometry(1.6, 1.6, 0.16, 40)), wood); top.position.set(-0.2, 0.95, 0.6); top.castShadow = true; lounge.add(top);
        [0, 2.1, 4.2].forEach(a => { const l = new THREE.Mesh(K.track(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8)), wood); l.position.set(-0.2 + Math.cos(a) * 1.1, 0.45, 0.6 + Math.sin(a) * 1.1); lounge.add(l); });
        [[0x6f8fe0, 0], [0x8fd0b0, 0.14], [0xf0b35a, 0.28]].forEach(([c, y], i) => K.box(0.9, 0.12, 0.65, c, 0.2, 1.03 + y, 0.5 + i * 0.05, lounge).rotation.y = i * 0.2);
        const planter = new THREE.Group(); planter.position.set(-1.5, 0, 26); scene.add(planter);
        K.box(4.2, 0.9, 1.3, wood, 0, 0, 0, planter);
        [-1.4, -0.4, 0.6, 1.5].forEach((px, i) => plant(K, planter, px, 0, 0.8).children[0].visible = false);
        planter.children.forEach(c => { if (c.isGroup) c.position.y = 0.6; });
        // a few plants round the platform edge
        [[-29, -4], [29, -4], [-6, -29], [6, -29], [-8, 23], [8, 23]].forEach(([px, pz]) => plant(K, scene, px, pz, 1.2));
        return { rooms, roads, hb, glowMat, rimMat, panels, states: {} };
      },
      pickables: b => Object.values(b.rooms).map(r => r.room),
      onPick,
      onHover(team, b) {
        hovered = team;
        Object.values(b.rooms).forEach(r => r.setGlow(r.team === team ? 0.95 : b.states[r.team] === 'running' ? 0.55 : 0));
        document.querySelectorAll('#office3d .s3-room').forEach(el => el.classList.toggle('hot', el.dataset.go === team));
      },
      update(b, dt, t) {
        Object.values(b.rooms).forEach(r => r.update(dt, t));
        const running = Object.values(b.states).some(s => s === 'running');
        Object.entries(b.roads).forEach(([team, rd]) => {
          const on = b.states[team] === 'running'; rd.packet.visible = on;
          if (on) { const p = (t * 0.45) % 1, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; rd.packet.position.set(0, 0.35 + 0.25 * Math.sin(p * Math.PI), rd.from + (rd.to - rd.from) * e); }
        });
        b.hb.bot.position.y = 0.95 + Math.sin(t * 1.6) * 0.12;
        b.hb.head.rotation.y = Math.sin(t * 0.5) * 0.25;
        const bt = t % 4.5, bl = bt > 4.3 ? 1 - Math.sin(((bt - 4.3) / 0.2) * Math.PI) * 0.85 : 1; b.hb.eyes.forEach(e => { e.scale.y = bl; });
        b.glowMat.emissiveIntensity = (running ? 1.7 : 1.3) + Math.sin(t * 2.2) * 0.3;
        b.panels.forEach((p, i) => { p.position.y = 3.5 + Math.sin(t * 1.3 + i * 1.7) * 0.12; });
      },
      labels(h, b) {
        const box = h.querySelector('.s3-labels'); if (!box) return [];
        const brain = box.querySelector('.s3-brain'); if (brain) brain.style.display = 'none';
        return [...box.querySelectorAll('.s3-room')].map(el => {
          const r = b.rooms[el.dataset.go]; if (!r) return null;
          el.onmouseenter = () => this_hover(el.dataset.go);
          el.onmouseleave = () => this_hover(null);
          // above the pod's back wall, toward its outer side, the way the cards float in the picture
          const [px] = PLAZA[el.dataset.go];
          const back = PLAZA[el.dataset.go][1] < 0;
          return { el, keep: true, below: !back, at: w => { if (back) { const out = h.clientWidth < 560 ? 10 : 3; w.set(px < 0 ? -out : out, 11, -8); } else w.set(h.clientWidth < 560 ? (px < 0 ? -6.5 : 6.5) : 0, 0.3, 8.2); r.room.localToWorld(w); } };
        }).filter(Boolean);
      },
    });
    function this_hover(team) {
      Object.values(view.built.rooms).forEach(r => r.setGlow(r.team === team ? 0.95 : view.built.states[r.team] === 'running' ? 0.55 : 0));
    }
    function setAgents(list) {
      Object.keys(view.built.rooms).forEach(team => { if (!list.some(a => a.id === team)) { view.built.states[team] = 'waiting'; view.built.rooms[team].setActive(false); } });
      list.forEach(a => {
        view.built.states[a.id] = a.state;
        const r = view.built.rooms[a.id]; if (!r) return;
        r.setActive(a.state !== 'waiting' && a.state !== 'skipped');
        r.setGlow(hovered === a.id ? 0.95 : a.state === 'running' ? 0.55 : 0);
      });
    }
    setAgents(agents);
    return Object.assign(view, { kind: 'office', five: true, withFinder: false, setAgents });
  }

  /* ---------- the hero mascot: a glossy white robot on a glowing pedestal ---------- */
  function mountMascot(host) {
    const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.88;
    const canvas = renderer.domElement;
    canvas.style.opacity = '0'; canvas.style.transition = 'opacity .8s cubic-bezier(.22,1,.36,1)';
    let shownM = false;
    setTimeout(() => { shownM = true; canvas.style.opacity = '1'; }, 450);
    canvas.style.cursor = 'grab'; canvas.style.touchAction = 'pan-y';
    canvas.setAttribute('aria-label', 'Arsenal robot. Drag to turn it around.');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 100);
    camera.position.set(0, 2.0, 13.3); camera.lookAt(0, -0.45, 0);
    const owned = [];
    const T = o => { owned.push(o); return o; };
    const G = g => T(g);

    // a soft studio to reflect in: lavender walls and a few bright softboxes, so the white shell has glossy highlights
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = new THREE.Scene();
    const wallG = new THREE.SphereGeometry(20, 32, 16), wallM = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true });
    const cols = [], top = new THREE.Color(0xeef1ff), bottom = new THREE.Color(0x4a56a8);
    for (let i = 0; i < wallG.attributes.position.count; i++) { const y = wallG.attributes.position.getY(i) / 20; const c = bottom.clone().lerp(top, (y + 1) / 2); cols.push(c.r, c.g, c.b); }
    wallG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    studio.add(new THREE.Mesh(wallG, wallM));
    const boxM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[6, 8, 6, 8, 4], [-8, 4, 5, 5, 6], [0, 12, 0, 10, 10], [2, -2, 9, 6, 2]].forEach(([x, y, z, w2, h2]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), boxM); p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
    });
    const env = T(pmrem.fromScene(studio, 0.02).texture); scene.environment = env;
    wallG.dispose(); wallM.dispose(); boxM.dispose(); pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf2f4ff, 0x6070c8, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 0.95); key.position.set(4, 6, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9bcff, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);
    const under = new THREE.PointLight(0x4f8bff, 3.2, 6); under.position.set(0, -1.5, 0.8); scene.add(under);

    // soft round glow, used for the halos and the light pool on the pedestal
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gx = gc.getContext('2d'), grd = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = grd; gx.fillRect(0, 0, 128, 128);
    const glowTex = T(new THREE.CanvasTexture(gc));
    const halo = (color, opacity) => T(new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));

    const white = T(new THREE.MeshPhysicalMaterial({ color: 0xf3f5fc, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.85 }));
    const lilac = T(new THREE.MeshPhysicalMaterial({ color: 0x6f7ef0, roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.45 }));
    const visorM = T(new THREE.MeshPhysicalMaterial({ color: 0x020309, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55 }));
    const glow = T(new THREE.MeshStandardMaterial({ color: 0x3d6bff, emissive: 0x2f66ff, emissiveIntensity: 1.2, roughness: 0.3 }));
    const earGlow = T(new THREE.MeshStandardMaterial({ color: 0xdfe6ff, emissive: 0x9fb4ff, emissiveIntensity: 1.6, roughness: 0.3 }));
    const eyeM = T(new THREE.MeshBasicMaterial({ color: 0xeef7ff }));
    const neckM = T(new THREE.MeshStandardMaterial({ color: 0x9aa6e8, roughness: 0.5 }));

    const bot = new THREE.Group(); scene.add(bot);
    const head = new THREE.Group(); head.position.y = 0.95; bot.add(head);
    const skull = new THREE.Mesh(G(new THREE.SphereGeometry(1.25, 72, 56)), white); skull.scale.set(1.32, 1.02, 1.06); head.add(skull);

    // the screen: a sphere pushed into a rounded rectangle, so it reads as a pill-shaped glass visor curving with the head
    const vg = new THREE.SphereGeometry(1, 72, 56), vp = vg.attributes.position;
    for (let i = 0; i < vp.count; i++) {
      const x = vp.getX(i), y = vp.getY(i);
      vp.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 0.55)); vp.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.62));
    }
    vg.computeVertexNormals();
    const visor = new THREE.Mesh(G(vg), visorM); visor.scale.set(1.2, 0.68, 0.6); visor.position.set(0, 0.02, 0.74); head.add(visor);
    // the screen glows faintly blue from inside

    // happy eyes: thick glowing arcs with a blue halo
    const eyes = [-0.46, 0.46].map(x => {
      const g = new THREE.Group(); g.position.set(x, -0.06, 1.39); g.rotation.y = x * 0.42; head.add(g);
      g.add(new THREE.Mesh(G(new THREE.TorusGeometry(0.25, 0.068, 18, 48, Math.PI)), eyeM));
      const hl = new THREE.Mesh(G(new THREE.PlaneGeometry(0.85, 0.65)), halo(0x4f8bff, 0.3)); hl.position.set(0, 0.1, 0.03); hl.scale.set(0.9, 0.8, 1); g.add(hl);
      return g;
    });
    // ears: lilac discs with a glowing face and a light ring
    [-1, 1].forEach(side => {
      const ear = new THREE.Group(); ear.position.set(side * 1.76, -0.02, 0); ear.rotation.z = side * -Math.PI / 2; head.add(ear);
      ear.add(new THREE.Mesh(G(new THREE.CylinderGeometry(0.46, 0.5, 0.34, 64)), lilac));
      const face = new THREE.Mesh(G(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 64)), earGlow); face.position.y = 0.18; ear.add(face);
      const ring = new THREE.Mesh(G(new THREE.TorusGeometry(0.4, 0.035, 12, 64)), glow); ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; ear.add(ring);
    });

    const neck = new THREE.Mesh(G(new THREE.CylinderGeometry(0.28, 0.34, 0.3, 40)), neckM); neck.position.y = -0.3; bot.add(neck);
    // the body: a small egg, wider at the bottom
    const prof = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI; prof.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * 0.6 * (1 + 0.14 * Math.cos(t))), -Math.cos(t) * 0.74)); }
    const body = new THREE.Mesh(G(new THREE.LatheGeometry(prof, 72)), white); body.position.y = -1.08; bot.add(body);
    // a glowing triangle on the chest
    const tri = new THREE.Shape(); tri.moveTo(0, 0.13); tri.lineTo(0.12, -0.08); tri.lineTo(-0.12, -0.08); tri.closePath();
    const chest = new THREE.Mesh(G(new THREE.ShapeGeometry(tri)), T(new THREE.MeshBasicMaterial({ color: 0x9fc4ff })));
    chest.position.set(0, -0.98, 0.6); chest.rotation.x = -0.12; bot.add(chest);
    const chestHalo = new THREE.Mesh(G(new THREE.PlaneGeometry(0.75, 0.75)), halo(0x4f8bff, 0.8)); chestHalo.position.set(0, -0.98, 0.59); bot.add(chestHalo);
    // stubby arms
    const arms = [-1, 1].map(side => {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.6, -0.78, 0.02); bot.add(pivot);
      const arm = new THREE.Mesh(G(new THREE.SphereGeometry(0.2, 40, 28)), white); arm.scale.set(1, 2.0, 1); arm.position.set(side * 0.1, -0.28, 0); pivot.add(arm);
      pivot.rotation.z = side * 0.32; return pivot;
    });

    // pedestal: a thick white disc with a glowing blue top, a glowing rim and a pool of light
    const ped = new THREE.Group(); ped.position.y = -2.55; scene.add(ped);
    ped.add(new THREE.Mesh(G(new THREE.CylinderGeometry(1.75, 1.85, 0.45, 96)), white));
    const pedTop = new THREE.Mesh(G(new THREE.CylinderGeometry(1.5, 1.5, 0.04, 96)), glow); pedTop.position.y = 0.23; ped.add(pedTop);
    const pedRing = new THREE.Mesh(G(new THREE.TorusGeometry(1.62, 0.04, 12, 128)), glow); pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.23; ped.add(pedRing);
    const pool = new THREE.Mesh(G(new THREE.PlaneGeometry(4.6, 4.6)), halo(0x2f66ff, 0.6)); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.27; ped.add(pool);
    const beam = new THREE.Mesh(G(new THREE.PlaneGeometry(3.2, 2.2)), halo(0x5b8cff, 0.0)); beam.position.set(0, 0.9, -0.2); ped.add(beam);

    let w = 0, h = 0, raf = 0, running = false, mx = 0, my = 0, blinkAt = 2.5, blinkSent = false;
    // drag to turn the robot round; it eases back to face you a few seconds after you let go
    let yaw = 0, yawVel = 0, drag = null, idle = 0;
    const size = () => {
      const r = host.getBoundingClientRect(); const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
      if (nw === w && nh === h) return; w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    const onMove = e => { mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1; };
    const onDown = e => { drag = { x: e.clientX, last: e.clientX }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
    const onDrag = e => { if (!drag) return; const dx = e.clientX - drag.last; drag.last = e.clientX; yaw += dx * 0.012; yawVel = dx * 0.012; idle = 0; };
    const onUp = () => { drag = null; canvas.style.cursor = 'grab'; };
    window.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onDrag);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    const clock = new THREE.Clock();
    function frame() {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!canvas.isConnected) return;
      size();
      const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
      if (!drag) {
        yaw += yawVel * dt * 60; yawVel *= Math.pow(0.92, dt * 60); idle += dt;
        if (idle > 2.5) { const turns = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; yaw += (turns - yaw) * Math.min(1, dt * 2.2); }
      }
      bot.rotation.y = yaw;
      if (!reduce) {
        bot.position.y = Math.sin(t * 1.6) * 0.12;
        const ke = 1 - Math.exp(-dt * 3.6);
        head.rotation.y += ((mx * 0.4) - head.rotation.y) * ke;
        head.rotation.x += ((my * 0.16) - head.rotation.x) * ke;
        arms.forEach((p, i) => { p.rotation.z = (i ? 1 : -1) * (0.32 + Math.sin(t * 1.6 + i) * 0.06); });
        const pulse = 1.15 + Math.sin(t * 2.2) * 0.25; glow.emissiveIntensity = pulse;
        pool.material.opacity = 0.5 + Math.sin(t * 2.2) * 0.12;
        if (t > blinkAt) {
          // tell the page, so the logo's eyes blink with the robot's
          if (!blinkSent) { blinkSent = true; window.dispatchEvent(new CustomEvent('arsenal:blink')); }
          const k = (t - blinkAt) / 0.22; const sy = k < 1 ? 1 - Math.pow(Math.sin(k * Math.PI), 1.4) * 0.88 : 1; eyes.forEach(e => e.scale.y = sy); if (k >= 1) { blinkAt = t + 2.5 + Math.random() * 3; blinkSent = false; }
        }
      }
      renderer.render(scene, camera);
      if (!shownM) { shownM = true; requestAnimationFrame(() => { canvas.style.opacity = '1'; }); }
    }
    function attach(el) {
      host = el;
      if (canvas.parentNode !== el) el.appendChild(canvas);
      w = h = 0;
      if (!running) { running = true; clock.start(); frame(); }
    }
    attach(host);
    return {
      attach,
      pause() { running = false; cancelAnimationFrame(raf); },
      dispose() {
        running = false; cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove);
        owned.forEach(o => o.dispose && o.dispose()); renderer.dispose(); canvas.remove();
      },
    };
  }

  window.Office3D = { mount, mountOffice, mountMascot };
})();
