/* The agents' cast for the start page: six glossy 3D robots, one on stage at a time.
   Same studio look as the hero robot. Each has its own shape and prop:
   Analyst (clipboard), Source finder (dish + magnifier, rolls on a wheel), Researcher (glasses + flask),
   Builder (hard hat + wrench, treads), Evaluator (monocle, score screen, medal, hovers on a jet), Tutor (cap, wand, floats).
   window.ArsenalCast.mount(host, { start }) returns { show(i, back), hi(), dispose } or null without WebGL.
   Uses Three.js r128 (global THREE). Pauses off screen and in hidden tabs; a still pose with reduced motion. */
(function () {
  function mount(host, opts) {
    opts = opts || {};
    const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    let pr = Math.min(window.devicePixelRatio || 1, 1.75); renderer.setPixelRatio(pr);
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
    const canvas = renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .7s ease';
    canvas.setAttribute('aria-hidden', 'true');
    host.insertBefore(canvas, host.firstChild);

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 0.6, 11.5); camera.lookAt(0, 0.4, 0);
    const owned = [], T = o => { owned.push(o); return o; };

    // studio reflections, as on the hero robot
    const pmrem = new THREE.PMREMGenerator(renderer), studio = new THREE.Scene();
    const wallG = new THREE.SphereGeometry(20, 32, 16), wallM = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true });
    const cols = [], top = new THREE.Color(0xeef1ff), bottom = new THREE.Color(0x4a56a8);
    for (let i = 0; i < wallG.attributes.position.count; i++) { const y = wallG.attributes.position.getY(i) / 20; const c = bottom.clone().lerp(top, (y + 1) / 2); cols.push(c.r, c.g, c.b); }
    wallG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); studio.add(new THREE.Mesh(wallG, wallM));
    const boxM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[6, 8, 6, 8, 4], [-8, 4, 5, 5, 6], [0, 12, 0, 10, 10], [2, -2, 9, 6, 2]].forEach(([x, y, z, a, b]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(a, b), boxM); p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p); });
    scene.environment = T(pmrem.fromScene(studio, 0.02).texture);
    wallG.dispose(); wallM.dispose(); boxM.dispose(); pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xf2f4ff, 0x6070c8, 0.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(4, 6, 7); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9bcff, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);

    // soft round textures: a glow for halos and a dark one for the floor shadow
    const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([o, s]) => g.addColorStop(o, s)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return T(new THREE.CanvasTexture(c)); };
    const glowTex = radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
    const shadowTex = radial([[0, 'rgba(30,40,110,.55)'], [0.5, 'rgba(30,40,110,.2)'], [1, 'rgba(30,40,110,0)']]);
    const halo = (color, opacity) => T(new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));

    // ---------- materials and shape helpers
    const shell = T(new THREE.MeshPhysicalMaterial({ color: 0xf3f5fc, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.85 }));
    const visorM = T(new THREE.MeshPhysicalMaterial({ color: 0x05070f, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.6 }));
    const darkM = T(new THREE.MeshStandardMaterial({ color: 0x2b3150, roughness: 0.55 }));
    const metalM = T(new THREE.MeshPhysicalMaterial({ color: 0xb8c0d8, roughness: 0.25, metalness: 0.6, envMapIntensity: 1 }));
    const goldM = T(new THREE.MeshPhysicalMaterial({ color: 0xf2b11e, roughness: 0.3, metalness: 0.45, clearcoat: 0.8, envMapIntensity: 0.5 }));
    const pinkM = T(new THREE.MeshBasicMaterial({ color: 0xff8fb5, transparent: true, opacity: 0.85 }));
    const paint = c => T(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.22 }));
    const lamp = (c, k) => T(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k || 1.4, roughness: 0.3 }));
    const flat = c => T(new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    const glass = T(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, transparent: true, opacity: 0.45, clearcoat: 1, envMapIntensity: 1 }));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function rbox(w, h, d, r, seg) {        // a box with smooth rounded edges
      seg = seg || 5; const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, nrm = g.attributes.normal;
      const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); c.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
        const n = v.clone().sub(c); if (n.lengthSq() > 1e-9) { n.normalize(); nrm.setXYZ(i, n.x, n.y, n.z); v.copy(c).addScaledVector(n, r); }
        p.setXYZ(i, v.x, v.y, v.z);
      }
      return T(g);
    }
    function capsule(r, len, seg) {         // a pill shape along y
      const pts = []; seg = seg || 14;
      for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + i / seg * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r), -len / 2 + Math.sin(a) * r)); }
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r), len / 2 + Math.sin(a) * r)); }
      return T(new THREE.LatheGeometry(pts, 40));
    }
    function egg(wid, hgt, bulge) {          // the rounded robot body
      const pts = []; for (let i = 0; i <= 32; i++) { const t = i / 32 * Math.PI; pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * wid * (1 + (bulge || 0.12) * Math.cos(t))), -Math.cos(t) * hgt)); }
      return T(new THREE.LatheGeometry(pts, 48));
    }
    function star(R, r, depth) {
      const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
      return T(new THREE.ExtrudeGeometry(s, { depth: depth || 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }));
    }
    const sphere = (r, s) => T(new THREE.SphereGeometry(r, s || 32, Math.round((s || 32) * 0.7)));
    const cyl = (a, b, h, s) => T(new THREE.CylinderGeometry(a, b, h, s || 32));
    const torus = (r, t, arc) => T(new THREE.TorusGeometry(r, t, 14, 48, arc || Math.PI * 2));
    const mesh = (g, m, x, y, z, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; };
    const label = (text, w, h, color) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      x.fillStyle = '#0b1024'; x.fillRect(0, 0, w, h); x.fillStyle = color; x.font = `800 ${h * 0.72}px ui-monospace, Menlo, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
      const t = T(new THREE.CanvasTexture(c)); t.encoding = THREE.sRGBEncoding; return T(new THREE.MeshBasicMaterial({ map: t })); };

    const visorG = (() => { const g = new THREE.SphereGeometry(1, 48, 32), p = g.attributes.position;   // a rounded-rectangle dome, flat at the front
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 0.5)); p.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.58)); }
      g.computeVertexNormals(); return T(g); })();
    // the parts every robot shares: a face with glowing eyes, arms that can wave, blush
    function face(head, o) {               // o: { w, h, z, eye, kind: 'round' | 'happy' | 'cyclops' | 'sparkle' }
      const v = new THREE.Mesh(visorG, visorM); v.scale.set(o.w / 2, o.h / 2, 0.34); v.position.set(0, o.y || 0, o.z - 0.1); head.add(v);
      const eyes = new THREE.Group(); eyes.position.set(0, (o.y || 0) + 0.06, o.z + 0.24); head.add(eyes);
      const em = flat(o.eye);
      if (o.kind === 'cyclops') {
        mesh(torus(0.3, 0.06), em, 0, 0, 0, eyes); mesh(sphere(0.17), em, 0, 0, 0, eyes).scale.z = 0.4; mesh(sphere(0.06), flat(0xffffff), 0.1, 0.1, 0.07, eyes);
      } else if (o.kind === 'happy') {
        [-1, 1].forEach(s => { const a = mesh(torus(0.17, 0.055, Math.PI), em, s * o.gap, -0.05, 0, eyes); });
      } else {
        [-1, 1].forEach(s => { const e = mesh(sphere(o.kind === 'sparkle' ? 0.2 : 0.16), em, s * o.gap, 0, 0, eyes); e.scale.set(1, 1.22, 0.4);
          mesh(sphere(0.055), flat(0xffffff), s * o.gap + 0.06, 0.08, 0.07, eyes); if (o.kind === 'sparkle') mesh(sphere(0.03), flat(0xffffff), s * o.gap - 0.06, -0.08, 0.07, eyes); });
      }
      const gl = mesh(T(new THREE.PlaneGeometry(o.w * 1.1, o.h * 1.1)), halo(o.eye, 0.22), 0, 0, -0.02, eyes);
      const low = new THREE.Group(); low.position.copy(eyes.position); head.add(low);
      const mouth = mesh(torus(0.1, 0.03, Math.PI), em, 0, -o.h * 0.3, 0, low); mouth.rotation.z = Math.PI;
      [-1, 1].forEach(s => mesh(T(new THREE.CircleGeometry(0.09, 24)), pinkM, s * (o.gap + 0.2), -o.h * 0.26, 0, low));
      return eyes;
    }
    function arm(parent, side, x, y, color, len) {
      const pivot = new THREE.Group(); pivot.position.set(side * x, y, 0); parent.add(pivot);
      mesh(capsule(0.15, len || 0.42), shell, side * 0.06, -0.32, 0, pivot);
      mesh(sphere(0.17), paint(color), side * 0.08, -0.68, 0, pivot);
      pivot.rotation.z = side * 0.22; pivot.userData.rest = side * 0.22; return pivot;
    }

    // ---------- the six robots
    const BUILD = [
      function analyst(root) {             // blue, square head, bulb antenna, clipboard
        const c = 0x3f63ff, head = new THREE.Group(); head.position.y = 0.95; root.add(head);
        mesh(rbox(2.1, 1.6, 1.55, 0.5), paint(c), 0, 0, 0, head);
        [-1, 1].forEach(s => { const e = mesh(cyl(0.28, 0.32, 0.26), paint(0x3a55d6), s * 1.1, 0, 0, head); e.rotation.z = Math.PI / 2; });
        mesh(cyl(0.05, 0.05, 0.5), darkM, 0, 1.0, 0, head); const bulb = mesh(sphere(0.16), lamp(0xffd25e, 1.6), 0, 1.3, 0, head); mesh(T(new THREE.PlaneGeometry(0.9, 0.9)), halo(0xffd25e, 0.5), 0, 1.3, 0.05, head);
        const eyes = face(head, { w: 1.6, h: 1.05, z: 0.78, eye: 0x63f0ff, gap: 0.38 });
        mesh(cyl(0.25, 0.3, 0.25), metalM, 0, 0.0, 0, root);
        const body = mesh(egg(0.72, 0.68), shell, 0, -0.75, 0, root);
        const panel = mesh(rbox(0.7, 0.32, 0.1, 0.06, 3), paint(0xdfe6ff), 0, -0.55, 0.66, root);
        [[0x5b7cff, -0.2], [0xffd25e, 0], [0xff8fb5, 0.2]].forEach(([k, x]) => mesh(sphere(0.06), lamp(k, 1.2), x, -0.55, 0.72, root));
        const L = arm(root, -1, 0.72, -0.3, c), R = arm(root, 1, 0.72, -0.3, c);
        const board = new THREE.Group(); board.position.set(0.18, -0.72, 0.28); board.rotation.set(-0.15, -0.35, 0.18); R.add(board);
        mesh(rbox(0.62, 0.8, 0.06, 0.04, 2), shell, 0, 0, 0, board); mesh(rbox(0.26, 0.1, 0.09, 0.03, 2), paint(0x3a55d6), 0, 0.4, 0.01, board);
        [0.15, -0.08].forEach(y => { const a = mesh(T(new THREE.BoxGeometry(0.1, 0.035, 0.02)), flat(0x2fb57c), -0.2, y - 0.02, 0.04, board); a.rotation.z = -0.8;
          const b = mesh(T(new THREE.BoxGeometry(0.2, 0.035, 0.02)), flat(0x2fb57c), -0.1, y + 0.02, 0.04, board); b.rotation.z = 0.9; mesh(T(new THREE.BoxGeometry(0.22, 0.03, 0.02)), flat(0xc9d3ff), 0.12, y, 0.04, board); });
        [-1, 1].forEach(s => { mesh(cyl(0.12, 0.12, 0.35), paint(0x3a55d6), s * 0.28, -1.5, 0, root); mesh(rbox(0.42, 0.18, 0.55, 0.08, 2), paint(c), s * 0.3, -1.72, 0.08, root); });
        return { head, eyes, L, R, floor: -1.82, tick(t) { bulb.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.5; } };
      },
      function finder(root) {              // cyan, dome head, swaying dish, one big eye, magnifier, rolls on a wheel
        const c = 0x12a6e0, head = new THREE.Group(); head.position.y = 0.9; root.add(head);
        const dome = mesh(sphere(1.05, 48), paint(c), 0, 0, 0, head); dome.scale.set(1.08, 0.92, 0.95);
        mesh(torus(1.0, 0.07), paint(0x1c8fbf), 0, -0.45, 0, head).rotation.x = Math.PI / 2;
        const dishG = new THREE.Group(); dishG.position.y = 0.92; head.add(dishG);
        mesh(cyl(0.05, 0.05, 0.35), darkM, 0, 0.12, 0, dishG);
        const dish = mesh(T(new THREE.SphereGeometry(0.42, 32, 12, 0, Math.PI * 2, 0, 1.0)), T(new THREE.MeshPhysicalMaterial({ color: 0xeefaff, roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide })), 0, 0.65, 0, dishG);
        dish.rotation.x = Math.PI; mesh(sphere(0.07), lamp(0xffd25e, 1.6), 0, 0.5, 0, dishG);
        const eyes = face(head, { w: 1.3, h: 0.95, z: 0.95, y: -0.02, eye: 0x63f0ff, gap: 0.38, kind: 'cyclops' });
        const body = mesh(sphere(0.78, 40), shell, 0, -0.62, 0, root);
        mesh(torus(0.24, 0.05), lamp(c, 1), 0, -0.55, 0.76, root); mesh(sphere(0.09), lamp(c, 1.4), 0, -0.55, 0.78, root);
        const L = arm(root, -1, 0.74, -0.35, c), R = arm(root, 1, 0.74, -0.35, c);
        const mag = new THREE.Group(); mag.position.set(0.25, -0.75, 0.25); mag.rotation.set(0, -0.4, -0.5); R.add(mag);
        mesh(cyl(0.05, 0.06, 0.45), darkM, 0, 0.1, 0, mag); const ring = mesh(torus(0.26, 0.05), paint(0x1c8fbf), 0, 0.58, 0, mag); const lens = mesh(cyl(0.24, 0.24, 0.02), glass, 0, 0.58, 0, mag); lens.rotation.x = Math.PI / 2;
        mesh(rbox(0.5, 0.22, 0.4, 0.08, 2), paint(0x1c8fbf), 0, -1.42, 0, root);
        const wheel = new THREE.Group(); wheel.position.y = -1.68; root.add(wheel);
        mesh(torus(0.26, 0.11), darkM, 0, 0, 0, wheel).rotation.y = Math.PI / 2;
        const hub = mesh(cyl(0.16, 0.16, 0.18), paint(c), 0, 0, 0, wheel); hub.rotation.z = Math.PI / 2;
        mesh(T(new THREE.BoxGeometry(0.2, 0.36, 0.06)), shell, 0, 0, 0, wheel);
        return { head, eyes, L, R, floor: -2.05, tick(t, dt) { dishG.rotation.z = Math.sin(t * 1.2) * 0.25; wheel.rotation.x += dt * 1.6; } };
      },
      function researcher(root) {          // purple, round head, two antennae, round glasses, bubbling flask
        const c = 0x7b52ff, head = new THREE.Group(); head.position.y = 0.95; root.add(head);
        mesh(sphere(1.0, 48), paint(c), 0, 0, 0, head).scale.set(1.08, 1, 1);
        [[-1, 0xff8fb5], [1, 0x5ee0c0]].forEach(([s, k]) => { const a = new THREE.Group(); a.position.set(s * 0.45, 0.82, 0); a.rotation.z = -s * 0.45; head.add(a);
          mesh(cyl(0.04, 0.04, 0.5), darkM, 0, 0.25, 0, a); mesh(sphere(0.12), lamp(k, 1.3), 0, 0.55, 0, a); });
        const eyes = face(head, { w: 1.45, h: 0.95, z: 0.95, eye: 0xc8b6ff, gap: 0.36 });
        [-1, 1].forEach(s => mesh(torus(0.27, 0.045), goldM, s * 0.36, 0.07, 1.24, head)); mesh(T(new THREE.BoxGeometry(0.2, 0.05, 0.05)), goldM, 0, 0.1, 1.24, head);
        mesh(cyl(0.24, 0.28, 0.25), metalM, 0, 0.0, 0, root);
        mesh(egg(0.74, 0.7), shell, 0, -0.78, 0, root);
        [-1, 1].forEach(s => { const lap = mesh(T(new THREE.BoxGeometry(0.16, 0.6, 0.06)), paint(0xefe9ff), s * 0.17, -0.45, 0.62, root); lap.rotation.z = s * 0.45; lap.rotation.x = -0.25; });
        mesh(rbox(0.22, 0.2, 0.06, 0.04, 2), paint(0xefe9ff), 0.32, -0.92, 0.66, root); mesh(cyl(0.025, 0.025, 0.24), flat(0xff8fb5), 0.36, -0.8, 0.7, root);
        const L = arm(root, -1, 0.74, -0.32, c), R = arm(root, 1, 0.74, -0.32, c);
        const fl = new THREE.Group(); fl.position.set(0.22, -0.78, 0.3); fl.rotation.z = -0.22; R.add(fl);
        const prof = [[0.001, 0], [0.32, 0.02], [0.34, 0.08], [0.12, 0.55], [0.1, 0.8], [0.13, 0.84]].map(([x, y]) => new THREE.Vector2(x, y));
        mesh(T(new THREE.LatheGeometry(prof, 32)), glass, 0, 0, 0, fl);
        const liq = [[0.001, 0.02], [0.3, 0.03], [0.31, 0.08], [0.2, 0.32], [0.001, 0.32]].map(([x, y]) => new THREE.Vector2(x, y));
        mesh(T(new THREE.LatheGeometry(liq, 32)), lamp(0x5ee0c0, 0.9), 0, 0.01, 0, fl); mesh(T(new THREE.PlaneGeometry(1, 1)), halo(0x5ee0c0, 0.35), 0, 0.2, 0.1, fl);
        const bubbles = [0, 1, 2].map(i => mesh(sphere(0.05, 12), lamp(0x9ff5e0, 1), (i - 1) * 0.07, 0.3, 0, fl));
        [-1, 1].forEach(s => { mesh(cyl(0.12, 0.12, 0.3), paint(0x6d4fe0), s * 0.26, -1.55, 0, root); mesh(rbox(0.4, 0.17, 0.52, 0.08, 2), paint(c), s * 0.28, -1.74, 0.07, root); });
        return { head, eyes, L, R, floor: -1.84, tick(t) { bubbles.forEach((b, i) => { const k = (t * 0.6 + i / 3) % 1; b.position.y = 0.3 + k * 0.75; b.scale.setScalar(1 - k * 0.6); b.position.x = (i - 1) * 0.07 + Math.sin(t * 3 + i) * 0.03; }); } };
      },
      function builder(root) {             // green, wide head, hard hat, happy eyes, wrench, tank treads
        const c = 0x12b072, head = new THREE.Group(); head.position.y = 0.85; root.add(head);
        mesh(rbox(2.35, 1.4, 1.45, 0.42), paint(c), 0, 0, 0, head);
        const hat = new THREE.Group(); hat.position.y = 0.62; head.add(hat);
        mesh(T(new THREE.SphereGeometry(0.98, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2)), goldM, 0, 0, 0, hat).scale.set(1.12, 0.78, 0.92);
        mesh(cyl(1.32, 1.32, 0.08, 48), goldM, 0, 0.02, 0.12, hat).scale.z = 0.82; mesh(rbox(0.22, 0.2, 1.6, 0.08, 2), goldM, 0, 0.66, 0, hat).scale.y = 1;
        const eyes = face(head, { w: 1.85, h: 0.9, z: 0.73, y: -0.08, eye: 0x63f0ff, gap: 0.42, kind: 'happy' });
        mesh(cyl(0.26, 0.3, 0.25), metalM, 0, -0.03, 0, root);
        mesh(rbox(1.6, 1.15, 1.1, 0.34), shell, 0, -0.75, 0, root);
        mesh(rbox(1.64, 0.18, 1.14, 0.08, 2), goldM, 0, -1.08, 0, root); mesh(rbox(0.3, 0.24, 0.1, 0.05, 2), paint(0xffe08a), 0, -1.08, 0.57, root);
        [-0.3, 0.3].forEach(x => mesh(rbox(0.36, 0.26, 0.08, 0.06, 2), paint(0xe1f8ee), x, -0.55, 0.56, root)); const led = mesh(sphere(0.07), lamp(c, 1.5), -0.3, -0.55, 0.62, root);
        const L = arm(root, -1, 0.9, -0.35, c), R = arm(root, 1, 0.9, -0.35, c);
        const wr = new THREE.Group(); wr.position.set(0.12, -0.7, 0.25); wr.rotation.set(0, 0, -0.6); R.add(wr);
        mesh(rbox(0.12, 0.9, 0.08, 0.04, 2), metalM, 0, 0.35, 0, wr); const jaw = mesh(torus(0.17, 0.07, Math.PI * 1.45), metalM, 0, 0.88, 0, wr); jaw.rotation.z = -Math.PI * 0.22;
        mesh(rbox(1.8, 0.5, 0.9, 0.24), darkM, 0, -1.65, 0, root);
        const wheels = [-0.6, 0, 0.6].map(x => { const w = mesh(cyl(0.17, 0.17, 0.94, 24), T(new THREE.MeshStandardMaterial({ color: 0x59607f, roughness: 0.5 })), x, -1.65, 0, root); w.rotation.x = Math.PI / 2; return w; });
        return { head, eyes, L, R, wrench: wr, floor: -1.92, tick(t) { wr.rotation.z = -0.6 + Math.max(0, Math.sin(t * 4)) * 0.45; led.material.emissiveIntensity = 1 + Math.sin(t * 5) * 0.5; } };
      },
      function evaluator(root) {           // amber, tall capsule head, star, monocle, "91" screen, gold medal, hovers on a jet
        const c = 0xf08a00, head = new THREE.Group(); head.position.y = 1.0; root.add(head);
        mesh(capsule(0.88, 0.45, 18), paint(c), 0, 0, 0, head).scale.set(1, 1, 0.92);
        const st = mesh(star(0.28, 0.12, 0.08), lamp(0xffd25e, 1.3), 0, 1.38, -0.05, head); mesh(cyl(0.04, 0.04, 0.3), darkM, 0, 1.08, 0, head); mesh(T(new THREE.PlaneGeometry(1, 1)), halo(0xffd25e, 0.45), 0, 1.4, 0.05, head);
        const eyes = face(head, { w: 1.3, h: 0.95, z: 0.8, eye: 0x63f0ff, gap: 0.32 });
        mesh(torus(0.26, 0.04), goldM, 0.32, 0.06, 1.08, head);
        mesh(cyl(0.22, 0.26, 0.22), metalM, 0, -0.02, 0, root);
        mesh(egg(0.72, 0.66), shell, 0, -0.76, 0, root);
        mesh(rbox(0.74, 0.42, 0.12, 0.08, 2), visorM, 0, -0.58, 0.72, root); mesh(T(new THREE.PlaneGeometry(0.6, 0.3)), label('91', 128, 64, '#5ee0a0'), 0, -0.58, 0.79, root);
        const L = arm(root, -1, 0.72, -0.3, c), R = arm(root, 1, 0.72, -0.3, c);
        const md = new THREE.Group(); md.position.set(0.2, -0.82, 0.28); md.rotation.y = -0.35; R.add(md);
        mesh(T(new THREE.BoxGeometry(0.1, 0.36, 0.02)), paint(0x5b7cff), -0.08, -0.24, -0.02, md).rotation.z = 0.25; mesh(T(new THREE.BoxGeometry(0.1, 0.36, 0.02)), paint(0x5b7cff), 0.08, -0.24, -0.02, md).rotation.z = -0.25;
        const coin = mesh(cyl(0.27, 0.27, 0.07, 40), goldM, 0, 0, 0, md); coin.rotation.x = Math.PI / 2;
        const ck1 = mesh(T(new THREE.BoxGeometry(0.1, 0.045, 0.02)), flat(0xffffff), -0.07, -0.02, 0.05, md); ck1.rotation.z = -0.8; const ck2 = mesh(T(new THREE.BoxGeometry(0.22, 0.045, 0.02)), flat(0xffffff), 0.04, 0.02, 0.05, md); ck2.rotation.z = 0.9;
        mesh(cyl(0.3, 0.22, 0.28), darkM, 0, -1.5, 0, root);
        const flame = mesh(T(new THREE.ConeGeometry(0.18, 0.55, 24)), T(new THREE.MeshBasicMaterial({ color: 0xffa94d, transparent: true, opacity: 0.9 })), 0, -1.92, 0, root); flame.rotation.x = Math.PI;
        const fg = mesh(T(new THREE.PlaneGeometry(1, 1.2)), halo(0xff9f43, 0.6), 0, -1.9, 0.1, root);
        return { head, eyes, L, R, floor: -2.45, hover: 0.12, tick(t) { const f = 0.85 + Math.sin(t * 22) * 0.12 + Math.sin(t * 13) * 0.06; flame.scale.set(1, f, 1); fg.material.opacity = 0.45 + f * 0.15; st.rotation.y = t * 1.2; } };
      },
      function tutor(root) {               // violet, wide round head, graduation cap + tassel, sparkly eyes, heart, star wand, floats
        const c = 0x6a3df5, head = new THREE.Group(); head.position.y = 0.95; root.add(head);
        mesh(sphere(1.0, 48), paint(c), 0, 0, 0, head).scale.set(1.18, 0.95, 1);
        const cap = new THREE.Group(); cap.position.y = 0.82; cap.rotation.z = -0.08; head.add(cap);
        mesh(cyl(0.55, 0.62, 0.32), darkM, 0, 0, 0, cap); const board = mesh(T(new THREE.BoxGeometry(1.45, 0.07, 1.45)), darkM, 0, 0.18, 0, cap); board.rotation.y = Math.PI / 4;
        mesh(sphere(0.06), goldM, 0, 0.23, 0, cap);
        const tas = new THREE.Group(); tas.position.set(0.95, 0.2, 0.2); cap.add(tas); mesh(cyl(0.02, 0.02, 0.45), goldM, 0, -0.22, 0, tas); mesh(sphere(0.07), goldM, 0, -0.46, 0, tas);
        const eyes = face(head, { w: 1.55, h: 0.95, z: 0.95, eye: 0xc8b6ff, gap: 0.36, kind: 'sparkle' });
        mesh(cyl(0.22, 0.26, 0.22), metalM, 0, 0.0, 0, root);
        const prof = []; for (let i = 0; i <= 32; i++) { const t = i / 32; const y = -1.25 + t * 1.25; const r = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) * 0.74 * (0.35 + 0.65 * Math.sqrt(t)); prof.push(new THREE.Vector2(Math.max(0.001, r), y)); }
        prof.push(new THREE.Vector2(0.001, 0.02)); mesh(T(new THREE.LatheGeometry(prof, 48)), shell, 0, -0.1, 0, root);
        const hs = new THREE.Shape(); hs.moveTo(0, -0.18); hs.bezierCurveTo(-0.3, 0.02, -0.18, 0.24, 0, 0.1); hs.bezierCurveTo(0.18, 0.24, 0.3, 0.02, 0, -0.18);
        const heart = mesh(T(new THREE.ExtrudeGeometry(hs, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 })), lamp(0xff8fb5, 0.6), 0, -0.5, 0.6, root); heart.rotation.x = -0.2;
        const L = arm(root, -1, 0.66, -0.3, c), R = arm(root, 1, 0.66, -0.3, c);
        const wand = new THREE.Group(); wand.position.set(0.15, -0.7, 0.25); wand.rotation.z = -0.5; R.add(wand);
        mesh(cyl(0.035, 0.035, 0.9), goldM, 0, 0.35, 0, wand); const ws = mesh(star(0.2, 0.09, 0.06), lamp(0xffd25e, 1.4), 0, 0.85, -0.03, wand); mesh(T(new THREE.PlaneGeometry(0.9, 0.9)), halo(0xffd25e, 0.5), 0, 0.86, 0.05, wand);
        const sparkles = Array.from({ length: 7 }, (_, i) => ({ m: mesh(T(new THREE.PlaneGeometry(0.22, 0.22)), halo(i % 2 ? 0xb8a2ff : 0xffd25e, 0.8), 0, 0, 0, root), a: i / 7 * Math.PI * 2 }));
        return { head, eyes, L, R, floor: -1.95, hover: 0.18, tick(t) { tas.rotation.z = Math.sin(t * 2.2) * 0.3; ws.rotation.z = t * 1.5;
          sparkles.forEach((s, i) => { const a = s.a + t * 0.8; s.m.position.set(Math.cos(a) * 1.05, -1.45 + Math.sin(t * 2 + i) * 0.1, Math.sin(a) * 0.5); s.m.material.opacity = 0.4 + 0.4 * Math.sin(t * 3 + i); }); } };
      }];
    const bots = BUILD.map(fn => { const root = new THREE.Group(); root.visible = false; scene.add(root);
      const inner = new THREE.Group(); root.add(inner); const b = fn(inner); b.root = root; b.inner = inner;
      const sh = new THREE.Mesh(T(new THREE.PlaneGeometry(2.6, 0.9)), T(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })));
      sh.rotation.x = -Math.PI / 2; sh.position.y = b.floor - 0.02; root.add(sh); b.shadow = sh; return b; });

    // ---------- motion: slide in / out, hello wave, idle bob, blink, look at the pointer
    let cur = opts.start || 0, leaving = null, enterT = 9, leaveT = 9, dirIn = 1, dirOut = -1, waveT = 9, blinkAt = 2.5, t = 0;
    const outBack = k => { const s = 1.5; k -= 1; return 1 + (s + 1) * k * k * k + s * k * k; }, inCubic = k => k * k * k, outCubic = k => 1 - Math.pow(1 - k, 3);
    bots[cur].root.visible = true; enterT = reduce ? 9 : 0; waveT = reduce ? 9 : -0.6;
    let mx = 0, my = 0, tmx = 0, tmy = 0;
    const onMove = e => { const r = host.getBoundingClientRect(); tmx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 1.2), -1, 1); tmy = clamp((e.clientY - (r.top + r.height * 0.4)) / (r.height * 1.4), -1, 1); };
    window.addEventListener('pointermove', onMove, { passive: true });
    function place(b, x, rotY, s, alpha) { b.root.position.x = x; b.root.rotation.y = rotY; b.root.scale.setScalar(s); }
    function pose(b, dt, active) {
      const bob = reduce ? 0 : Math.sin(t * 2.1) * 0.08 + (b.hover ? Math.sin(t * 1.4) * b.hover : 0);
      b.inner.position.y = bob; b.shadow.scale.setScalar(1 - bob * 0.6); b.shadow.material.opacity = 0.9 - bob * 1.2;
      if (b.tick && !reduce) b.tick(t, dt);
      const k = active ? 1 : 0;
      b.head.rotation.y += ((mx * 0.45 * k) - b.head.rotation.y) * Math.min(1, dt * 6);
      b.head.rotation.x += ((my * 0.25 * k) - b.head.rotation.x) * Math.min(1, dt * 6);
      // the hello: the left arm waves, the head tilts, a small hop
      let wave = 0, hop = 0, tilt = 0;
      if (active && waveT >= 0 && waveT < 2.2) { const p = waveT / 2.2, env = Math.sin(Math.min(1, p * 1.25) * Math.PI);
        wave = env * (1.9 + Math.sin(waveT * 11) * 0.45); tilt = env * 0.14; hop = waveT < 0.5 ? Math.sin(waveT / 0.5 * Math.PI) * 0.25 : 0; }
      b.L.rotation.z = b.L.userData.rest - wave; b.L.rotation.x = -wave * 0.12;
      b.R.rotation.z = b.R.userData.rest + Math.sin(t * 1.6) * 0.04;
      b.head.rotation.z = tilt; b.inner.position.y += hop;
      // blink: squash the eyes for a moment
      const bl = (t > blinkAt && t < blinkAt + 0.14) ? 0.12 : 1; b.eyes.scale.y += (bl - b.eyes.scale.y) * Math.min(1, dt * 30);
    }
    function show(i, back) {
      if (i === cur) return;
      if (leaving !== null) bots[leaving].root.visible = false;
      leaving = cur; leaveT = 0; dirOut = back ? 1 : -1;
      cur = i; enterT = reduce ? 9 : -0.18; dirIn = back ? -1 : 1; bots[cur].root.visible = true; waveT = reduce ? 9 : -0.75;
      if (reduce) { bots[leaving].root.visible = false; leaving = null; }
      wake();
    }
    function hi() { waveT = 0; wake(); }

    // ---------- the loop, sizing, pausing
    let w = 0, h = 0, raf = 0, running = false, visible = true, slowFor = 0, sdt = 1 / 60, drawn = 0, last = performance.now(), needSize = true;
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { needSize = true; }) : null; if (ro) ro.observe(host);
    function size() { if (!needSize) return; needSize = false; const r = host.getBoundingClientRect(), nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
      if (nw === w && nh === h) return; w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h;
      camera.position.z = w / h < 0.9 ? 13.5 : 11.5; camera.updateProjectionMatrix(); }
    function frame(now) {
      raf = 0; if (!running) return;
      const raw = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; sdt += (raw - sdt) * 0.2; const dt = sdt; t += dt;
      if (raw > 0.03 && drawn > 30) slowFor += raw; else slowFor = Math.max(0, slowFor - raw * 0.5);
      if (slowFor > 0.8 && pr > 1) { pr = Math.max(1, pr - 0.375); renderer.setPixelRatio(pr); needSize = true; w = 0; slowFor = 0; }
      size();
      mx += (tmx - mx) * Math.min(1, dt * 4); my += (tmy - my) * Math.min(1, dt * 4);
      if (t > blinkAt + 0.2) blinkAt = t + 2.2 + Math.random() * 2.6;
      enterT += dt; waveT += dt;
      const b = bots[cur]; const ke = clamp(enterT / 0.9, 0, 1), e = enterT < 0 ? 0 : outBack(ke);
      place(b, (1 - e) * 4.2 * dirIn, (1 - e) * -0.9 * dirIn, 0.55 + 0.45 * Math.min(1, e));
      b.root.position.y = (1 - outCubic(ke)) * 0.4;
      pose(b, dt, true);
      if (leaving !== null) { leaveT += dt; const l = bots[leaving], k = clamp(leaveT / 0.55, 0, 1), q = inCubic(k);
        place(l, q * 4.4 * dirOut, q * 0.9 * -dirOut, 1 - 0.45 * q); l.root.position.y = q * 0.3; pose(l, dt, false);
        if (k >= 1) { l.root.visible = false; leaving = null; } }
      renderer.render(scene, camera); drawn++;
      if (drawn === 2) canvas.style.opacity = '1';
      if (reduce && enterT > 0 && leaving === null) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); } }
    function sleep() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? wake() : sleep(); }, { threshold: 0.01 }) : null;
    if (io) io.observe(host);
    const onVis = () => document.hidden ? sleep() : wake(); document.addEventListener('visibilitychange', onVis);
    try { size(); bots.forEach(b => b.root.visible = true); renderer.compile(scene, camera); bots.forEach((b, i) => b.root.visible = i === cur); } catch (e) {}
    wake();
    return {
      show, hi,
      dispose() { sleep(); if (io) io.disconnect(); if (ro) ro.disconnect(); window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis);
        owned.forEach(o => o.dispose && o.dispose()); renderer.dispose(); canvas.remove(); }
    };
  }
  window.ArsenalCast = { mount };
})();
