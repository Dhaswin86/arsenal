/* The Arsenal robot for the start page: the viewer's glossy mascot, with a show of its own.
   - rises out of its pedestal and waves hello; waves again when you click it
   - its head follows the pointer, it blinks (and tells the logo to blink with it)
   - five agent cubes and the Tutor's violet cube orbit it on a tilted ring
   - scrolling turns it and tilts its head down the page; drag to spin it
   - jump() and spin when the install command is copied; excited(on) while you hover the copy button
   Uses Three.js r128 (global THREE). window.ArsenalRobot.mount(host) returns { wave, jump, excited, dispose }.
   Respects prefers-reduced-motion (a still pose) and pauses when off screen or in a hidden tab. */
(function () {
  function mount(host, opts) {
    opts = opts || {};
    const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    const DPR = window.devicePixelRatio || 1; let pr = Math.min(DPR, 1.75); renderer.setPixelRatio(pr);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;opacity:0;transition:opacity .9s cubic-bezier(.22,1,.36,1);cursor:grab;touch-action:pan-y';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The Arsenal robot on its glowing pedestal, waving. Drag to turn it, click it to say hello.');
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const owned = [], T = o => { owned.push(o); return o; };

    // a soft lavender studio to reflect in, so the white shell has glossy highlights
    const pmrem = new THREE.PMREMGenerator(renderer), studio = new THREE.Scene();
    const wallG = new THREE.SphereGeometry(20, 32, 16), wallM = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true });
    const cols = [], top = new THREE.Color(0xeef1ff), bottom = new THREE.Color(0x4a56a8);
    for (let i = 0; i < wallG.attributes.position.count; i++) { const y = wallG.attributes.position.getY(i) / 20; const c = bottom.clone().lerp(top, (y + 1) / 2); cols.push(c.r, c.g, c.b); }
    wallG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    studio.add(new THREE.Mesh(wallG, wallM));
    const boxM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[6, 8, 6, 8, 4], [-8, 4, 5, 5, 6], [0, 12, 0, 10, 10], [2, -2, 9, 6, 2]].forEach(([x, y, z, w2, h2]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), boxM); p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
    });
    scene.environment = T(pmrem.fromScene(studio, 0.02).texture);
    wallG.dispose(); wallM.dispose(); boxM.dispose(); pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf2f4ff, 0x6070c8, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 0.95); key.position.set(4, 6, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9bcff, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);
    const under = new THREE.PointLight(0x4f8bff, 3.2, 6); under.position.set(0, -1.5, 0.8); scene.add(under);

    // a soft round glow texture for halos, the light pool and the sparkles
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gx = gc.getContext('2d'), grd = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = grd; gx.fillRect(0, 0, 128, 128);
    const glowTex = T(new THREE.CanvasTexture(gc));
    const halo = (color, opacity) => T(new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));

    const white = T(new THREE.MeshPhysicalMaterial({ color: 0xf3f5fc, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.85 }));
    const lilac = T(new THREE.MeshPhysicalMaterial({ color: 0x6f7ef0, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.45 }));
    const visorM = T(new THREE.MeshPhysicalMaterial({ color: 0x020309, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55 }));
    const glow = T(new THREE.MeshStandardMaterial({ color: 0x3d6bff, emissive: 0x2f66ff, emissiveIntensity: 1.2, roughness: 0.3 }));
    const earGlow = T(new THREE.MeshStandardMaterial({ color: 0xdfe6ff, emissive: 0x9fb4ff, emissiveIntensity: 1.6, roughness: 0.3 }));
    const eyeM = T(new THREE.MeshBasicMaterial({ color: 0xeef7ff }));
    const neckM = T(new THREE.MeshStandardMaterial({ color: 0x9aa6e8, roughness: 0.5 }));

    // the robot, built like the viewer's mascot
    const stage = new THREE.Group(); scene.add(stage);           // turns with scroll and drag
    const bot = new THREE.Group(); stage.add(bot);
    const head = new THREE.Group(); head.position.y = 0.95; bot.add(head);
    const skull = new THREE.Mesh(T(new THREE.SphereGeometry(1.25, 56, 40)), white); skull.scale.set(1.32, 1.02, 1.06); head.add(skull);
    const vg = new THREE.SphereGeometry(1, 56, 40), vp = vg.attributes.position;
    for (let i = 0; i < vp.count; i++) { const x = vp.getX(i), y = vp.getY(i); vp.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 0.55)); vp.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.62)); }
    vg.computeVertexNormals(); T(vg);
    const visor = new THREE.Mesh(vg, visorM); visor.scale.set(1.2, 0.68, 0.6); visor.position.set(0, 0.02, 0.74); head.add(visor);
    const eyeHalos = [];
    const eyes = [-0.46, 0.46].map(x => {
      const g = new THREE.Group(); g.position.set(x, -0.06, 1.39); g.rotation.y = x * 0.42; head.add(g);
      g.add(new THREE.Mesh(T(new THREE.TorusGeometry(0.25, 0.068, 18, 48, Math.PI)), eyeM));
      const hl = new THREE.Mesh(T(new THREE.PlaneGeometry(0.85, 0.65)), halo(0x4f8bff, 0.3)); hl.position.set(0, 0.1, 0.03); hl.scale.set(0.9, 0.8, 1); g.add(hl);
      eyeHalos.push(hl.material); return g;
    });
    const earRings = [];
    [-1, 1].forEach(side => {
      const ear = new THREE.Group(); ear.position.set(side * 1.76, -0.02, 0); ear.rotation.z = side * -Math.PI / 2; head.add(ear);
      ear.add(new THREE.Mesh(T(new THREE.CylinderGeometry(0.46, 0.5, 0.34, 64)), lilac));
      const face = new THREE.Mesh(T(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 64)), earGlow); face.position.y = 0.18; ear.add(face);
      const ring = new THREE.Mesh(T(new THREE.TorusGeometry(0.4, 0.035, 12, 64)), glow); ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; ear.add(ring);
      earRings.push(ring);
    });
    const neck = new THREE.Mesh(T(new THREE.CylinderGeometry(0.28, 0.34, 0.3, 40)), neckM); neck.position.y = -0.3; bot.add(neck);
    const prof = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI; prof.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * 0.6 * (1 + 0.14 * Math.cos(t))), -Math.cos(t) * 0.74)); }
    const body = new THREE.Mesh(T(new THREE.LatheGeometry(prof, 56)), white); body.position.y = -1.08; bot.add(body);
    const tri = new THREE.Shape(); tri.moveTo(0, 0.13); tri.lineTo(0.12, -0.08); tri.lineTo(-0.12, -0.08); tri.closePath();
    const chest = new THREE.Mesh(T(new THREE.ShapeGeometry(tri)), T(new THREE.MeshBasicMaterial({ color: 0x9fc4ff }))); chest.position.set(0, -0.98, 0.6); chest.rotation.x = -0.12; bot.add(chest);
    const chestHalo = new THREE.Mesh(T(new THREE.PlaneGeometry(0.75, 0.75)), halo(0x4f8bff, 0.8)); chestHalo.position.set(0, -0.98, 0.59); bot.add(chestHalo);
    const arms = [-1, 1].map(side => {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.6, -0.78, 0.02); bot.add(pivot);
      const arm = new THREE.Mesh(T(new THREE.SphereGeometry(0.2, 28, 20)), white); arm.scale.set(1, 2.0, 1); arm.position.set(side * 0.1, -0.28, 0); pivot.add(arm);
      pivot.rotation.z = side * 0.32; return pivot;
    });

    // pedestal with a glowing top, rim and pool of light, and a beam that flares when the robot rises
    const ped = new THREE.Group(); ped.position.y = -2.55; scene.add(ped);
    ped.add(new THREE.Mesh(T(new THREE.CylinderGeometry(1.75, 1.85, 0.45, 96)), white));
    const pedTop = new THREE.Mesh(T(new THREE.CylinderGeometry(1.5, 1.5, 0.04, 96)), glow); pedTop.position.y = 0.23; ped.add(pedTop);
    const pedRing = new THREE.Mesh(T(new THREE.TorusGeometry(1.62, 0.04, 12, 128)), glow); pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.23; ped.add(pedRing);
    const pool = new THREE.Mesh(T(new THREE.PlaneGeometry(4.6, 4.6)), halo(0x2f66ff, 0.6)); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.27; ped.add(pool);
    const beam = new THREE.Mesh(T(new THREE.PlaneGeometry(3.0, 4.6)), halo(0x6f9bff, 0)); beam.position.set(0, 2.2, -0.4); ped.add(beam);
    // a ripple that runs out across the pedestal top on every landing
    const ripple = new THREE.Mesh(T(new THREE.RingGeometry(0.9, 1.0, 96)), T(new THREE.MeshBasicMaterial({ color: 0x8fb2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.26; ped.add(ripple);

    // the team: five agent cubes and the Tutor's violet cube, orbiting on a tilted ring
    const orbit = new THREE.Group(); orbit.rotation.set(0.42, 0, -0.16); orbit.position.y = -0.15; scene.add(orbit);
    const track = new THREE.Mesh(T(new THREE.TorusGeometry(2.75, 0.012, 6, 160)), T(new THREE.MeshBasicMaterial({ color: 0x9db4ff, transparent: true, opacity: 0.55 })));
    track.rotation.x = Math.PI / 2; orbit.add(track);
    const TEAM = [0x6f8dff, 0x58c2e8, 0x9a7cff, 0x4fc996, 0xf0b25a, 0x7b5cff];
    const cubes = TEAM.map((c, i) => {
      const g = new THREE.Group(); orbit.add(g);
      const m = T(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.25, emissive: c, emissiveIntensity: 0.75 }));
      const cube = new THREE.Mesh(T(new THREE.BoxGeometry(0.36, 0.36, 0.36)), m); g.add(cube);
      const gl = new THREE.Mesh(T(new THREE.PlaneGeometry(0.9, 0.9)), halo(c, 0.3)); gl.renderOrder = -1; g.add(gl);
      return { g, cube, gl, a: i / TEAM.length * Math.PI * 2, spin: 0.6 + i * 0.13 };
    });
    // sparkles drifting up from the pedestal
    const sparks = Array.from({ length: 18 }, (_, i) => {
      const s = new THREE.Mesh(T(new THREE.PlaneGeometry(0.16, 0.16)), halo(i % 3 ? 0x8fb2ff : 0xc7b6ff, 0)); scene.add(s);
      return { s, life: Math.random(), speed: 0.18 + Math.random() * 0.22, x: (Math.random() - 0.5) * 3, z: (Math.random() - 0.5) * 1.6 };
    });

    // ---------- state and input
    let w = 0, h = 0, raf = 0, running = false, visible = true, shown = false;
    let mx = 0, my = 0, tmx = 0, tmy = 0, scrollP = 0, scrollGoal = 0, sdt = 1 / 60, slowFor = 0, yaw = 0, yawVel = 0, drag = null, moved = 0, idle = 9;
    let tt = 0, drawn = 0, introT = reduce ? 9 : 0, waveT = reduce ? 9 : -0.95, waveLen = 2.2, jumpT = 9, excite = 0, exciteGoal = 0, blinkAt = 2.8, blinkSent = false;
    const ease = { outBack: k => { const c = 1.6; k -= 1; return 1 + (c + 1) * k * k * k + c * k * k; }, outCubic: k => 1 - Math.pow(1 - k, 3) };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let needSize = true;
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { needSize = true; }) : null;
    if (ro) ro.observe(host); else window.addEventListener('resize', () => { needSize = true; });
    const size = () => {
      if (!needSize) return; needSize = false;
      const r = host.getBoundingClientRect(), nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
      if (nw === w && nh === h) return; w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h;
      // keep the orbit ring in frame on narrow or tall boxes
      const fit = camera.aspect < 1 ? 1 / camera.aspect : 1;
      camera.position.set(0, 1.9, 13.6 * Math.min(fit, 1.6)); camera.lookAt(0, -0.55, 0); camera.updateProjectionMatrix();
    };
    const onMove = e => { tmx = (e.clientX / window.innerWidth) * 2 - 1; tmy = (e.clientY / window.innerHeight) * 2 - 1; };
    const onScroll = () => { scrollGoal = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1.5); };
    const onDown = e => { drag = { last: e.clientX }; moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} canvas.style.cursor = 'grabbing'; };
    const onDrag = e => { if (!drag) return; const dx = e.clientX - drag.last; drag.last = e.clientX; moved += Math.abs(dx); yaw += dx * 0.012; yawVel = dx * 0.012; idle = 0; };
    const onUp = () => { if (drag && moved < 4) api.wave(); drag = null; canvas.style.cursor = 'grab'; };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll(); scrollP = scrollGoal;
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onDrag);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', () => { drag = null; canvas.style.cursor = 'grab'; });
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es[0].isIntersecting; wake(); }, { threshold: 0.01 }) : null;
    if (io) io.observe(host);
    const onVis = () => wake();
    document.addEventListener('visibilitychange', onVis);

    try { size(); renderer.compile(scene, camera); } catch (e) {}
    const clock = new THREE.Clock();
    function frame() {
      if (!running) return;
      if (!visible || document.hidden) { running = false; return; }      // asleep until it is seen again
      raf = requestAnimationFrame(frame);
      size();
      const raw = Math.min(1 / 20, clock.getDelta());
      sdt += (raw - sdt) * 0.18;                       // a steady frame time: no jitter from uneven frames
      const dt = sdt, k60 = dt * 60; tt += dt; const t = tt;
      // a slow GPU: draw at a lower resolution rather than stutter
      if (raw > 0.024) slowFor += raw; else slowFor = Math.max(0, slowFor - raw * 0.5);
      if (slowFor > 0.8 && pr > 1) { pr = Math.max(1, pr - 0.375); renderer.setPixelRatio(pr); needSize = true; w = 0; slowFor = 0; }
      const ki = 1 - Math.exp(-dt * 7);
      mx += (tmx - mx) * ki; my += (tmy - my) * ki; scrollP += (scrollGoal - scrollP) * (1 - Math.exp(-dt * 5));

      // turning: drag spin with inertia, then ease back to face you; scrolling turns it a little
      if (!drag) {
        yaw += yawVel * k60; yawVel *= Math.pow(0.92, k60); idle += dt;
        if (idle > 2.5) { const turns = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; yaw += (turns - yaw) * Math.min(1, dt * 2.2); }
      }
      jumpT += dt;
      const spin = jumpT < 1.1 ? (k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)(clamp(jumpT / 1.1, 0, 1)) * Math.PI * 2 : 0;
      stage.rotation.y = yaw + spin + (reduce ? 0 : Math.sin(Math.min(scrollP, 1) * Math.PI) * 0.35);

      // entrance: rise out of the pedestal with a little overshoot, beam flaring; it waits for the first frames
      if (drawn > 2) introT += dt;
      const kin = clamp(introT / 1.15, 0, 1), up = ease.outBack(kin);
      bot.scale.setScalar(0.35 + 0.65 * Math.min(1, up * 1.02));
      let y = -1.7 * (1 - up);
      beam.material.opacity = kin < 1 ? Math.sin(kin * Math.PI) * 0.55 : 0;
      if (introT > 1.0 && introT < 1.0 + dt * 1.5) ripple.userData.t = 0;

      if (!reduce) {
        y += Math.sin(t * 1.6) * 0.12;
        // a jump: a quick squash, a hop and a spin
        if (jumpT < 1.1) {
          const j = jumpT / 1.1; y += Math.pow(Math.sin(j * Math.PI), 1.3) * 1.0;
          const sq = j < 0.14 ? 1 - Math.sin(j / 0.14 * Math.PI) * 0.1 : (j > 0.86 ? 1 - Math.sin((j - 0.86) / 0.14 * Math.PI) * 0.08 : 1); bot.scale.y *= sq; bot.scale.x *= 2 - sq; bot.scale.z *= 2 - sq;
          if (jumpT > 1.0 && ripple.userData.t === undefined) ripple.userData.t = 0;
        }
        const ke = 1 - Math.exp(-dt * 3.6);
        head.rotation.y += ((mx * 0.32) - head.rotation.y) * ke;
        head.rotation.x += ((my * 0.18 + scrollP * 0.35) - head.rotation.x) * ke;
        head.rotation.z = Math.sin(t * 0.9) * 0.04;

        // arms sway; the right one waves on hello
        const prevW = waveT; if (drawn > 2) waveT += dt;
        if (prevW < 0 && waveT >= 0 && opts.onWave) opts.onWave(waveLen);
        arms.forEach((p, i) => { p.rotation.z = (i ? 1 : -1) * (0.32 + Math.sin(t * 1.6 + i) * 0.06); });
        if (waveT >= 0 && waveT < waveLen) {
          const kw = waveT / waveLen, sm = x => x * x * (3 - 2 * x), lift = sm(clamp(kw / 0.22, 0, 1)) * (1 - sm(clamp((kw - 0.78) / 0.22, 0, 1)));
          arms[1].rotation.z = 0.32 + lift * (2.25 + Math.sin(waveT * 11) * 0.34);
          head.rotation.z += lift * 0.12;
        }
        // excitement while the copy button is hovered: bigger, brighter eyes and faster cubes
        excite += (exciteGoal - excite) * (1 - Math.exp(-dt * 6));
        const es = 1 + excite * 0.22;
        const pulse = 1.15 + Math.sin(t * 2.2) * 0.25 + excite * 0.6; glow.emissiveIntensity = pulse;
        earRings.forEach((r, i) => r.scale.setScalar(1 + Math.sin(t * 3 + i * 1.4) * 0.06));
        eyeHalos.forEach(m => { m.opacity = 0.3 + excite * 0.45; });
        pool.material.opacity = 0.5 + Math.sin(t * 2.2) * 0.12 + excite * 0.2;
        let sy = 1;
        if (t > blinkAt) {
          if (!blinkSent) { blinkSent = true; window.dispatchEvent(new CustomEvent('arsenal:blink')); }
          const kb = (t - blinkAt) / 0.22; sy = kb < 1 ? 1 - Math.pow(Math.sin(kb * Math.PI), 1.4) * 0.88 : 1;
          if (kb >= 1) { blinkAt = t + 2.5 + Math.random() * 3; blinkSent = false; }
        }
        eyes.forEach(e => { e.scale.set(es, es * sy, 1); });

        // the orbit: cubes run round the ring, tumbling, faster when excited
        const speed = 0.32 + excite * 0.9 + (jumpT < 1.1 ? 1.4 : 0);
        cubes.forEach((c, i) => {
          c.a += dt * speed;
          c.g.position.set(Math.cos(c.a) * 2.75, Math.sin(t * 1.3 + i) * 0.08, Math.sin(c.a) * 2.75);
          c.cube.rotation.x += dt * c.spin; c.cube.rotation.y += dt * c.spin * 0.8;
          c.gl.quaternion.copy(camera.quaternion);
          const depth = (Math.sin(c.a) + 1) / 2; c.gl.material.opacity = 0.12 + depth * 0.22;
        });
        // sparkles rise from the pedestal and fade
        sparks.forEach(p => {
          p.life += dt * p.speed; if (p.life > 1) { p.life = 0; p.x = (Math.random() - 0.5) * 3; p.z = (Math.random() - 0.5) * 1.6; }
          p.s.position.set(p.x * (1 - p.life * 0.3), -2.2 + p.life * 4.2, p.z); p.s.quaternion.copy(camera.quaternion);
          p.s.material.opacity = Math.sin(p.life * Math.PI) * (0.55 + excite * 0.4);
        });
      } else {
        cubes.forEach((c, i) => { c.g.position.set(Math.cos(c.a) * 2.75, 0, Math.sin(c.a) * 2.75); c.gl.quaternion.copy(camera.quaternion); });
      }
      bot.position.y = y;
      // landing ripple
      if (ripple.userData.t !== undefined) {
        ripple.userData.t += dt; const kr = ripple.userData.t / 0.9;
        ripple.scale.setScalar(1 + kr * 0.9); ripple.material.opacity = Math.max(0, 0.75 * (1 - kr));
        if (kr >= 1) { ripple.userData.t = undefined; ripple.material.opacity = 0; }
      }
      renderer.render(scene, camera); drawn++;
      if (!shown) { shown = true; requestAnimationFrame(() => { canvas.style.opacity = '1'; if (opts.onReady) opts.onReady(); }); }
    }
    function wake() { if (!running && visible && !document.hidden) { running = true; clock.getDelta(); sdt = 1 / 60; frame(); } }
    clock.start(); wake();
    setTimeout(() => { if (!shown) { canvas.style.opacity = '1'; shown = true; } }, 900);

    const api = {
      wave() { if (reduce) return; if (waveT >= waveLen) { waveT = 0; if (opts.onWave) opts.onWave(waveLen); } },
      jump() { if (reduce) return; if (jumpT >= 1.1) { jumpT = 0; ripple.userData.t = undefined; } },
      excited(on) { exciteGoal = on ? 1 : 0; },
      dispose() {
        running = false; cancelAnimationFrame(raf); if (io) io.disconnect(); if (ro) ro.disconnect();
        window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onVis);
        owned.forEach(o => o.dispose && o.dispose()); renderer.dispose(); canvas.remove();
      },
    };
    return api;
  }
  window.ArsenalRobot = { mount };
})();
