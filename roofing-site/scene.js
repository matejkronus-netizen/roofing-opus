// 3D roof story. Scroll position drives everything; nothing here is needed to read or use the page.
(() => {
  const story = document.getElementById('story'), stage = document.getElementById('stage'), canvas = document.getElementById('scene');
  const panels = [...story.querySelectorAll('.panel')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { document.documentElement.classList.add('no3d'); return; }
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 120);

  // ---------- Light ----------
  const sun = new T.DirectionalLight('#fff0d4', 3.4);
  sun.position.set(-11, 17, 15); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -12, near: 5, far: 50 });
  const sky = new T.HemisphereLight('#ffffff', '#e8b52e', 1.1);
  scene.add(sun, sky);
  { // Soft-box reflections for paint, glass and metal
    const env = new T.Scene();
    env.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: '#8d8a78', side: T.BackSide })));
    [[0, 14, 0, 16, 9], [-14, 6, 8, 7, 12], [12, 5, 12, 4, 10]].forEach(([x, y, z, w, h]) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(4, 3.8, 3.4), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
  }

  // ---------- Helpers ----------
  const mat = (color, roughness = .85, extra = {}) => new T.MeshStandardMaterial({ color, roughness, envMapIntensity: .45, ...extra });
  const tex = (w, h, paint, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'), run = () => { c.width = w; c.height = h; paint(c.getContext('2d'), w, h); }; run();
    const t = new T.CanvasTexture(c); t.repaint = run; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
  };
  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b;
  };

  // ---------- Ground ----------
  const ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ color: '#4a2c00', opacity: .42 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const contact = (w, d, x, z, o) => {
    const t = tex(256, 256, (c) => { c.filter = 'blur(22px)'; c.fillStyle = '#000'; c.fillRect(48, 48, 160, 160); });
    const m = new T.Mesh(new T.PlaneGeometry(w * 1.6, d * 1.6), new T.MeshBasicMaterial({ map: t, color: '#2b1a00', transparent: true, opacity: o, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); return m;
  };
  scene.add(contact(13, 7, 0, 0, .5), contact(5.2, 5, -3.2, 3.4, .5));

  // ---------- House ----------
  const H = 2.9, PITCH = .66, OV = .55; // wall height, rise per run, eave overhang
  const MAIN = { w: 13, d: 7 }, WING = { x: -3.2, w: 5.4, z: 5.6 };
  const stonePaint = (c, w, h) => {
    c.fillStyle = '#cbbd9f'; c.fillRect(0, 0, w, h);
    const rows = 9, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let x = r % 2 ? -40 : 0; x < w;) {
      const bw = 45 + rnd() * 85, l = 80 + rnd() * 11;
      c.fillStyle = `hsl(${38 + rnd() * 8} ${20 + rnd() * 20}% ${l}%)`;
      c.beginPath(); c.roundRect(x + 2, r * rh + 2, Math.min(bw, w - x) - 3, rh - 4, 5); c.fill();
      for (let k = 0; k < 14; k++) { c.fillStyle = `rgba(110,85,45,${rnd() * .13})`; c.fillRect(x + rnd() * bw, r * rh + rnd() * rh, 2 + rnd() * 9, 1 + rnd() * 3); }
      x += bw;
    }
  };
  const stoneTex = tex(1024, 512, stonePaint, 1 / 5.2, 1 / 2.6);
  const stone = mat('#ffffff', .95, { map: stoneTex, bumpMap: stoneTex, bumpScale: 1.5 });
  const trim = mat('#f4f1e8', .6), timber = mat('#7a4a26', .75), dark = mat('#1b2422', .5), concrete = mat('#cfcabb', .95);
  const gable = (w, depth, m) => {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, H); s.lineTo(0, H + w / 2 * PITCH); s.lineTo(-w / 2, H); s.closePath();
    const g = new T.Mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), m); g.castShadow = g.receiveShadow = true; scene.add(g); return g;
  };
  const body = gable(MAIN.d, MAIN.w, stone); body.rotation.y = Math.PI / 2; body.position.x = -MAIN.w / 2;
  const wing = gable(WING.w, WING.z, stone); wing.position.x = WING.x;
  box(13.3, .16, 7.3, concrete, 0, .08, 0); box(5.7, .16, 5.8, concrete, WING.x, .08, 2.85);
  box(4.6, .05, 3.6, concrete, WING.x, .025, 7.4); box(1.5, .05, 2.4, concrete, 1.4, .025, 4.7);

  const glass = new T.MeshStandardMaterial({ color: '#25383a', roughness: .08, metalness: .3, envMapIntensity: 1.3, emissive: '#ffb14a', emissiveIntensity: 0 });
  const windowAt = (x, y, z, w, h) => {
    box(w + .24, h + .24, .1, trim, x, y, z + .03); box(w, h, .06, glass, x, y, z + .07);
    box(.05, h, .05, trim, x, y, z + .1); box(w, .05, .05, trim, x, y, z + .1);
    box(w + .4, .1, .22, trim, x, y - h / 2 - .14, z + .08);
  };
  const FZ = MAIN.d / 2;
  windowAt(3.4, 1.65, FZ, 1.7, 1.45); windowAt(5.45, 1.65, FZ, 1.0, 1.45);
  box(1.3, 2.4, .12, trim, 1.4, 1.36, FZ + .03); box(1.02, 2.16, .1, mat('#1c5140', .4), 1.4, 1.26, FZ + .08); box(.3, .7, .04, glass, 1.4, 1.8, FZ + .14); box(.05, .2, .08, mat('#d9b25a', .3, { metalness: .8 }), 1.78, 1.2, FZ + .16);
  // Garage door on the wing
  box(4.2, 2.42, .1, trim, WING.x, 1.28, WING.z + .03);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) box(.9, .48, .06, r === 3 ? glass : timber, WING.x - 1.41 + c * .94, .4 + r * .55, WING.z + .09);
  box(4.5, .24, .22, timber, WING.x, 2.62, WING.z + .08);
  { const v = new T.Mesh(new T.CircleGeometry(.36, 32), dark); v.position.set(WING.x, 3.72, WING.z + .03); scene.add(v); const r = new T.Mesh(new T.TorusGeometry(.38, .05, 10, 40), trim); r.position.copy(v.position); scene.add(r); }
  // Side windows (right gable end)
  [[-1.2], [1.4]].forEach(([z]) => { box(.1, 1.6, 1.3, trim, MAIN.w / 2 + .03, 1.65, z); box(.06, 1.36, 1.06, glass, MAIN.w / 2 + .07, 1.65, z); box(.05, 1.36, .05, trim, MAIN.w / 2 + .1, 1.65, z); });
  // Chimney
  const chim = box(1.1, 3, .95, stone, 4.3, 5, -1.1); box(1.35, .16, 1.2, concrete, 4.3, 6.55, -1.1); box(.5, .3, .5, dark, 4.3, 6.75, -1.1); chim.material = stone;

  // ---------- Roof ----------
  const L = Math.hypot(1, PITCH), mainTop = H + FZ * PITCH, wingTop = H + WING.w / 2 * PITCH;
  const mainY = (z) => mainTop - Math.abs(z) * PITCH, wingY = (x) => wingTop - Math.abs(x - WING.x) * PITCH;
  const wingLen = WING.z + OV;
  const slopes = [
    { o: V(-MAIN.w / 2 - OV, mainY(FZ + OV), FZ + OV), u: V(1, 0, 0), v: V(0, PITCH / L, -1 / L), w: MAIN.w + 2 * OV, len: (FZ + OV) * L, main: 1 },
    { o: V(MAIN.w / 2 + OV, mainY(FZ + OV), -FZ - OV), u: V(-1, 0, 0), v: V(0, PITCH / L, 1 / L), w: MAIN.w + 2 * OV, len: (FZ + OV) * L, back: 1 },
    { o: V(WING.x + WING.w / 2 + OV, wingY(WING.x + WING.w / 2 + OV), WING.z + OV), u: V(0, 0, -1), v: V(-1 / L, PITCH / L, 0), w: wingLen, len: (WING.w / 2 + OV) * L },
    { o: V(WING.x - WING.w / 2 - OV, wingY(WING.x + WING.w / 2 + OV), 0), u: V(0, 0, 1), v: V(1 / L, PITCH / L, 0), w: wingLen, len: (WING.w / 2 + OV) * L },
  ];
  const buried = (s, p) => s.main ? (Math.abs(p.x - WING.x) < WING.w / 2 + OV && p.z > 0 && wingY(p.x) > mainY(p.z) + .06) : (!s.back && mainY(p.z) > wingY(p.x) + .06);
  slopes.forEach((s) => { s.n = s.u.clone().cross(s.v).normalize(); s.q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(s.u, s.v, s.n)); s.at = (u, v, n) => s.o.clone().addScaledVector(s.u, u).addScaledVector(s.v, v).addScaledVector(s.n, n); });

  const edge0 = mat('#c99c62', .9);
  const grain = tex(512, 256, (c, w, h) => { c.fillStyle = '#d9b27c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(${rnd() > .4 ? '120,74,28' : '255,232,190'},${rnd() * .16})`; c.fillRect(rnd() * w - 80, rnd() * h, 60 + rnd() * 300, 1 + rnd() * 2); } });
  const ply = mat('#ffffff', .85, { map: grain }), edge = mat('#a87c49', .9);
  slopes.forEach((s) => { // Attic and rafters, seen when a board comes up
    const a = new T.Mesh(new T.BoxGeometry(s.w - .3, s.len - .3, .01), mat('#2a1f14', 1)); a.position.copy(s.at(s.w / 2, s.len / 2, .006)); a.quaternion.copy(s.q); scene.add(a);
    if (s.main) for (let u = .4; u < s.w; u += .6) { const r = new T.Mesh(new T.BoxGeometry(.07, s.len - .1, .03), edge0); r.position.copy(s.at(u, s.len / 2, .02)); r.quaternion.copy(s.q); r.receiveShadow = true; scene.add(r); }
  });
  const strips = [];
  let badBoard;
  const wrapTex = tex(1024, 256, (c, w, h) => {
    c.fillStyle = '#25614d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4c63a'; c.fillRect(0, 10, w, 7); c.fillRect(0, h - 17, w, 7);
    c.fillStyle = '#ffffff'; c.font = '800 76px Archivo, Arial, sans-serif'; if ('fontStretch' in c) c.fontStretch = 'expanded'; c.textBaseline = 'middle'; c.fillText('Green Sky Roofing', 60, h / 2 + 4, 860);
  });
  slopes.forEach((s, si) => {
    // Plywood deck
    const rows = Math.round(s.len / 1.2), dh = s.len / rows;
    for (let r = 0; r < rows; r++) for (let x = r % 2 ? -1.2 : 0; x < s.w - .01; x += 2.4) {
      const a = Math.max(0, x), b = Math.min(s.w, x + 2.4), m = new T.Mesh(new T.BoxGeometry(b - a - .025, dh - .025, .09), [edge, edge, edge, edge, ply, ply]);
      m.position.copy(s.at((a + b) / 2, (r + .5) * dh, .045)); m.quaternion.copy(s.q); m.castShadow = m.receiveShadow = true; scene.add(m);
      if (si === 0 && r === 1 && x > 9 && !badBoard) { badBoard = m; m.userData = { s, home: m.position.clone() }; }
    }
    // Branded underlayment, revealed left to right
    const n = Math.ceil(s.len / 1.15), sh = s.len / n, SEG = 80;
    for (let r = 0; r < n; r++) {
      const g = new T.PlaneGeometry(s.w, sh + .06, SEG, 1), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * s.w / 4.6 + r * .37);
      const m = new T.Mesh(g, mat('#ffffff', .55, { map: wrapTex, side: T.DoubleSide }));
      m.position.copy(s.at(s.w / 2, (r + .5) * sh, .1 + r * .004)); m.quaternion.copy(s.q); m.receiveShadow = true; scene.add(m);
      const roll = new T.Mesh(new T.CylinderGeometry(.13, .13, sh, 20), mat('#2f7a61', .5)); roll.quaternion.copy(s.q); roll.castShadow = true; scene.add(roll);
      strips.push({ m, SEG, roll, s, v: (r + .5) * sh, k: (r / n) * .55 });
    }
  });
  const badMat = [edge, edge, edge, edge, mat('#4b3826', 1, { map: grain }), edge]; const goodMat = badBoard.material;

  // Trim boards along eaves and rakes
  const bar = (a, b, w, h, m = trim) => { const d = b.clone().sub(a), o = box(w, h, d.length(), m, 0, 0, 0); o.position.copy(a).addScaledVector(d, .5); o.lookAt(b); return o; };
  slopes.forEach((s) => {
    if (s.main) { bar(s.at(s.w * .47, -.05, -.06), s.at(s.w, -.05, -.06), .13, .2); bar(s.at(0, -.05, -.06), s.at(.6, -.05, -.06), .13, .2); }
    else if (s.back) bar(s.at(0, -.05, -.06), s.at(s.w, -.05, -.06), .13, .2);
    else { const e = 2.1; s.u.z < 0 ? bar(s.at(0, -.05, -.06), s.at(e, -.05, -.06), .13, .2) : bar(s.at(s.w - e, -.05, -.06), s.at(s.w, -.05, -.06), .13, .2); }
    if (s.main || s.back) { bar(s.at(-.02, -.05, -.06), s.at(-.02, s.len, -.06), .06, .22); bar(s.at(s.w + .02, -.05, -.06), s.at(s.w + .02, s.len, -.06), .06, .22); }
    else { const u = s.u.z < 0 ? -.02 : s.w + .02; bar(s.at(u, -.05, -.06), s.at(u, s.len, -.06), .06, .22); }
  });

  // Shingles: one instanced mesh, each tab with its own landing time
  const EXP = .2, TW = .36, tabs = [];
  slopes.forEach((s) => {
    const rows = Math.ceil(s.len / EXP);
    for (let r = 0; r < rows; r++) for (let x = (r % 3) * -.12; x < s.w; x += TW) {
      const a = Math.max(0, x), b = Math.min(s.w, x + TW); if (b - a < .05) continue;
      const v = Math.min(r * EXP + .13, s.len - .1), p = s.at((a + b) / 2, v, .135);
      if (buried(s, p)) continue;
      tabs.push({ p, q: s.q, n: s.n, w: (b - a - .008) / TW, k: r / rows * .86 + rnd() * .14, tone: .72 + rnd() * .5, spin: (rnd() - .5) * 5 });
    }
  });
  const cap = (a, b, dir) => { const d = b.clone().sub(a), len = d.length(); d.normalize(); for (let x = .1; x < len; x += .22) for (const s of dir) tabs.push({ p: a.clone().addScaledVector(d, x).addScaledVector(s.v, -.1).addScaledVector(s.n, .165), q: s.q, n: s.n, w: .66, k: .9 + rnd() * .1, tone: .8 + rnd() * .3, spin: 2 }); };
  cap(V(-MAIN.w / 2 - OV, mainTop, 0), V(MAIN.w / 2 + OV, mainTop, 0), [slopes[0], slopes[1]]);
  cap(V(WING.x, wingTop, WING.z + OV), V(WING.x, wingTop, (mainTop - wingTop) / PITCH), [slopes[2], slopes[3]]);
  const grit = tex(128, 128, (c, w, h) => { c.fillStyle = '#d2d2d2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const g = 130 + rnd() * 125; c.fillStyle = `rgba(${g},${g},${g},.7)`; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } });
  const shingles = new T.InstancedMesh(new T.BoxGeometry(TW, .27, .035), mat('#ffffff', .95, { map: grit, envMapIntensity: .25 }), tabs.length);
  shingles.castShadow = shingles.receiveShadow = true; shingles.frustumCulled = false; scene.add(shingles);
  const tilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), .06), tmpQ = new T.Quaternion(), spinQ = new T.Quaternion(), tmpP = V(0, 0, 0), tmpS = V(1, 1, 1), M = new T.Matrix4(), axis = V(.6, .3, .5).normalize();
  function layShingles(cover) {
    tabs.forEach((t, i) => {
      const l = clamp((cover * 1.22 - t.k) / .22), e = 1 - (1 - l) ** 3;
      tmpP.copy(t.p).addScaledVector(t.n, (1 - e) * 2.6); tmpP.y += (1 - e) * 1.2;
      tmpQ.copy(t.q).multiply(tilt); if (e < 1) tmpQ.multiply(spinQ.setFromAxisAngle(axis, (1 - e) * t.spin));
      const sc = clamp(l * 5); tmpS.set(t.w * sc || 1e-5, sc || 1e-5, sc || 1e-5);
      shingles.setMatrixAt(i, M.compose(tmpP, tmpQ, tmpS));
    });
    shingles.instanceMatrix.needsUpdate = true;
  }
  const col = new T.Color();
  function paintShingles(base) { tabs.forEach((t, i) => shingles.setColorAt(i, col.copy(base).multiplyScalar(t.tone))); shingles.instanceColor.needsUpdate = true; }

  // Standing seam alternative
  const metal = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#8f9b9d', roughness: .45, metalness: .75, envMapIntensity: .8 }), pans = [];
  slopes.forEach((s) => {
    const n = Math.round(s.w / .46), w = s.w / n;
    for (let i = 0; i <= n; i++) {
      const add = (gw, gd, u, nn) => { const m = new T.Mesh(new T.BoxGeometry(gw, s.len, gd), steel); m.quaternion.copy(s.q); m.castShadow = m.receiveShadow = true; metal.add(m); pans.push({ m, s, u, nn, k: i / n * .7 }); };
      if (i < n) add(w, .03, (i + .5) * w, .135);
      add(.035, .09, i * w, .165);
    }
  });
  const ridgeM = [bar(V(-MAIN.w / 2 - OV, mainTop + .2, 0), V(MAIN.w / 2 + OV, mainTop + .2, 0), .34, .05, steel), bar(V(WING.x, wingTop + .2, WING.z + OV), V(WING.x, wingTop + .2, .8), .34, .05, steel)];
  ridgeM.forEach((m) => metal.add(m)); scene.add(metal);
  function layMetal(p) {
    metal.visible = p > 0;
    pans.forEach(({ m, s, u, nn, k }) => { const l = ramp(p, k, k + .3); m.scale.y = Math.max(l, 1e-4); m.position.copy(s.at(u, s.len * l / 2, nn + (1 - l) * .4)); });
    ridgeM.forEach((m) => { m.visible = p > .97; });
  }

  // ---------- Van ----------
  const van = new T.Group(), K = 5.7 / 930, px = (x) => (x - 510) * K, py = (y) => (423 - y) * K, wheels = [];
  const PROFILE = 'M44 372V112Q44 74 82 73L622 68Q696 68 734 106L810 192L926 220Q964 230 968 268L976 350Q977 372 956 372Z';
  const profile = () => { const s = new T.Shape(); s.moveTo(px(44), py(372)); s.lineTo(px(44), py(112)); s.quadraticCurveTo(px(44), py(74), px(82), py(73)); s.lineTo(px(622), py(68)); s.quadraticCurveTo(px(696), py(68), px(734), py(106)); s.lineTo(px(810), py(192)); s.lineTo(px(926), py(220)); s.quadraticCurveTo(px(964), py(230), px(968), py(268)); s.lineTo(px(976), py(350)); s.quadraticCurveTo(px(977), py(372), px(956), py(372)); s.closePath(); return s; };
  const paint = new T.MeshPhysicalMaterial({ color: '#174a39', roughness: .32, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .8 });
  const WD = 1.95, shell = new T.Mesh(new T.ExtrudeGeometry(profile(), { depth: WD - .16, bevelSize: .06, bevelThickness: .08, bevelSegments: 5, curveSegments: 20 }), paint);
  shell.position.z = -WD / 2 + .08; shell.castShadow = shell.receiveShadow = true; van.add(shell);
  const livery = tex(2020, 856, (c) => {
    c.scale(2, 2); c.clip(new Path2D(PROFILE));
    c.fillStyle = '#1c5140'; c.fillRect(0, 0, 1010, 428);
    c.fillStyle = '#f7f8f5'; c.fill(new Path2D('M0 372V338L300 268l340 70h370v90H0z'));
    c.strokeStyle = '#f4c63a'; c.lineWidth = 14; c.stroke(new Path2D('M-10 330 300 258l342 70h380'));
    c.fillStyle = '#101917'; c.fillRect(0, 358, 1010, 70);
    c.beginPath(); c.arc(212, 366, 70, 0, 7); c.fill(); c.beginPath(); c.arc(826, 366, 70, 0, 7); c.fill();
    const g = c.createLinearGradient(660, 100, 760, 200); g.addColorStop(0, '#4d6a68'); g.addColorStop(.45, '#1c2b2b'); g.addColorStop(1, '#0e1716'); c.fillStyle = g;
    c.fill(new Path2D('M664 104h44q12 0 22 11l66 78q5 7-4 7H664z'));
    c.strokeStyle = 'rgba(5,25,18,.75)'; c.lineWidth = 2.5; c.stroke(new Path2D('M646 80V358M814 206V300M646 208h168M74 84V358M646 84H300V250'));
    c.fillStyle = '#0a1f18'; c.beginPath(); c.roundRect(664, 224, 38, 9, 4); c.fill();
    c.fillStyle = '#c23a20'; c.fillRect(44, 210, 12, 70);
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; if ('fontStretch' in c) c.fontStretch = 'expanded';
    c.font = '800 80px Archivo, Arial, sans-serif'; c.fillText('Green Sky', 98, 160, 510); c.font = '800 60px Archivo, Arial, sans-serif'; c.fillText('Roofing', 100, 224, 300);
    c.fillStyle = '#14211e'; c.font = '800 35px Archivo, Arial, sans-serif'; c.fillText('(512) 555-0142', 306, 347, 260);
  });
  const skinG = new T.ShapeGeometry(profile(), 20), sp = skinG.attributes.position, su = skinG.attributes.uv;
  for (let i = 0; i < sp.count; i++) su.setXY(i, (sp.getX(i) / K + 510) / 1010, 1 - (423 - sp.getY(i) / K) / 428);
  const skin = new T.Mesh(skinG, new T.MeshPhysicalMaterial({ map: livery, roughness: .35, clearcoat: .8, clearcoatRoughness: .1, envMapIntensity: .6 }));
  skin.position.z = WD / 2 + .004; skin.receiveShadow = true; van.add(skin);
  const glassV = new T.MeshStandardMaterial({ color: '#101a1b', roughness: .06, metalness: .4, envMapIntensity: 1.5 });
  const lamp = new T.MeshStandardMaterial({ color: '#fffbe9', roughness: .15, emissive: '#fff0c0', emissiveIntensity: .25 });
  { const w = box(.72, .03, WD - .3, glassV, px(772) + .045, py(149) + .045, 0, van); w.rotation.z = -Math.atan2(86, 76); }
  [-1, 1].forEach((z) => { box(.16, .24, .4, lamp, px(960) + .06, py(262), z * .68, van); box(.12, .26, .2, dark, px(794), py(196), z * (WD / 2 + .13), van); });
  box(.1, .3, 1.0, dark, px(970) + .06, py(300), 0, van); box(.24, .3, WD + .04, dark, px(966) + .02, py(350), 0, van); box(.2, .2, WD, dark, px(46), py(358), 0, van);
  const tyre = mat('#141717', .9), rim = new T.MeshStandardMaterial({ color: '#c9d0ce', metalness: .8, roughness: .3 });
  [212, 826].forEach((x) => [-1, 1].forEach((z) => {
    const w = new T.Group(); w.position.set(px(x), .35, z * (WD / 2 - .07)); van.add(w); wheels.push(w);
    const t = new T.Mesh(new T.CylinderGeometry(.35, .35, .26, 40), tyre); t.rotation.x = Math.PI / 2; t.castShadow = true; w.add(t);
    const r = new T.Mesh(new T.CylinderGeometry(.215, .215, .28, 32), dark); r.rotation.x = Math.PI / 2; w.add(r);
    for (let i = 0; i < 5; i++) { const s = box(.055, .2, .3, rim, 0, 0, 0, w); s.position.set(Math.sin(i * 1.2566) * .11, Math.cos(i * 1.2566) * .11, 0); s.rotation.z = -i * 1.2566; }
    const ring = new T.Mesh(new T.TorusGeometry(.215, .022, 8, 40), rim); ring.position.z = z * .14; w.add(ring);
  }));
  const alu = new T.MeshStandardMaterial({ color: '#d5dadb', metalness: .7, roughness: .35 });
  [150, 390, 610].forEach((x) => { box(.06, .06, 1.7, dark, px(x), 2.34, 0, van); [-.8, .8].forEach((z) => box(.05, .16, .05, dark, px(x), 2.27, z, van)); });
  [.2, .68].forEach((z) => box(3.7, .09, .05, alu, px(375), 2.42, z, van)); for (let i = 0; i < 12; i++) box(.04, .04, .48, alu, px(375) - 1.7 + i * .31, 2.42, .44, van);
  van.add(contact(5.5, 1.9, 0, 0, .75));
  scene.add(van);

  // Planting
  const leaf = [mat('#5d7347', .95), mat('#6f8452', .95), mat('#4c6340', .95)];
  const clump = (x, y, z, r, n) => { for (let i = 0; i < n; i++) { const s = new T.Mesh(new T.SphereGeometry(r * (.5 + rnd() * .5), 28, 20), leaf[i % 3]); const pos = s.geometry.attributes.position; for (let k = 0; k < pos.count; k++) { const a = pos.getX(k), b = pos.getY(k), c = pos.getZ(k), q = 5 / r, f = 1 + .06 * Math.sin(a * q * 1.7 + i) * Math.sin(b * q * 1.5) * Math.cos(c * q * 1.6); pos.setXYZ(k, a * f, b * f, c * f); } s.geometry.computeVertexNormals(); s.position.set(x + (rnd() - .5) * r * 2.4, y + (rnd() - .5) * r * .9, z + (rnd() - .5) * r * 1.8); s.castShadow = s.receiveShadow = true; scene.add(s); } };
  [2.7, 3.7, 4.7, 5.8].forEach((x) => clump(x, .32, 4.05, .34, 5)); clump(-6.6, .4, 3.9, .45, 7);
  { const t = new T.Mesh(new T.CylinderGeometry(.16, .3, 3.6, 12), mat('#5b4a38', 1)); t.position.set(9.5, 1.8, -3.4); t.rotation.z = -.06; t.castShadow = true; scene.add(t); clump(9.6, 4.9, -3.4, 1.6, 18); }

  // Evening lights
  const porch = new T.PointLight('#ffb35c', 0, 9, 1.6); porch.position.set(2.3, 2.5, 4.9);
  const garage = new T.PointLight('#ffb35c', 0, 9, 1.6); garage.position.set(WING.x, 2.7, 7.1);
  const beam = new T.SpotLight('#fff0c8', 0, 16, .5, .9, 1.2); beam.position.set(px(985), .95, .2); beam.target.position.set(px(985) + 8, 0, .2); van.add(beam, beam.target);
  scene.add(porch, garage);

  // ---------- Story ----------
  const SHOTS = [
    [V(-7, 7, 35), V(1.2, 2.6, 2)],
    [V(-9, 15, 30), V(1.2, 4, 1)],
    [V(5.5, 14.5, 28.5), V(1.7, 3.9, 1)],
    [V(-9, 16, 29), V(1.2, 3.9, 1)],
    [V(5, 14, 31), V(1.1, 4, 1)],
    [V(-8, 8.5, 34), V(1.2, 2.7, 2)],
  ];
  const OLD = new T.Color('#8b7c6b');
  const ROOFS = { charcoal: '#3f4649', wood: '#7d6650', red: '#7e3427', metal: null };
  const fresh = new T.Color(ROOFS.charcoal), freshTo = fresh.clone(), paintNow = new T.Color();
  const DAY = new T.Color('#f4c63a'), NIGHT = new T.Color('#17302a'), bg = new T.Color();
  const sunDay = new T.Color('#fff0d4'), sunNight = new T.Color('#a9c4e8'), skyG = new T.Color('#e8b52e'), skyGN = new T.Color('#1a302b'), skyT = new T.Color('#ffffff'), skyTN = new T.Color('#4d6f86');
  let W = 0, HH = 0, s = 0, goal = 0, metalNow = 0, metalTo = 0, arrive = calm ? 1 : 0, mx = 0, my = 0, px0 = 0, py0 = 0, last = 0, dirty = true, visible = true, cover = -1, wrapP = -1, metalP = -1, painted = '';

  function readScroll() {
    const y = scrollY, tops = panels.map((p) => p.offsetTop + story.offsetTop);
    let i = 0; while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    goal = i === tops.length - 1 ? i : i + clamp((y - tops[i]) / (tops[i + 1] - tops[i]));
    dirty = true;
  }
  function resize() {
    W = stage.clientWidth; HH = stage.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.75 : 2)); renderer.setSize(W, HH, false); camera.aspect = W / HH; readScroll();
  }
  const pos = V(0, 0, 0), tgt = V(0, 0, 0);
  function apply() {
    const i = Math.min(Math.floor(s), SHOTS.length - 2), f = ramp(s - i, .1, .95);
    pos.lerpVectors(SHOTS[i][0], SHOTS[i + 1][0], f); tgt.lerpVectors(SHOTS[i][1], SHOTS[i + 1][1], f);
    const tall = camera.aspect < 1, asp = camera.aspect, back = tall ? clamp(1.32 / asp, 1, 3.2) : clamp(1.75 / asp, 1, 1.6);
    pos.sub(tgt).multiplyScalar(back); pos.applyAxisAngle(V(0, 1, 0), px0 * .07); pos.y += py0 * .7; pos.add(tgt);
    camera.position.copy(pos); camera.lookAt(tgt);
    const h = ramp(s, 0, .7);
    if (tall) camera.setViewOffset(W, HH, 0, HH * (mix(-.2, .15, h) + .12 * ramp(s, 4.2, 5)), W, HH); else camera.setViewOffset(W, HH, -W * .21, HH * mix(-.05, .07, h), W, HH);

    const off = ramp(s, .3, 1.02), on = ramp(s, 3.12, 4.05), c = s < 2.5 ? 1 - off : on;
    const m = metalNow * (s > 4 ? 1 : 0);
    const cov = Math.max(0, c - (m > .02 ? 1 : 0));
    if (Math.abs(cov - cover) > .0004) layShingles(cover = cov);
    if (m !== metalP) layMetal(metalP = m);
    paintNow.copy(s < 2.5 ? OLD : fresh).multiplyScalar(1 + ramp(s, 4.35, 4.92) * 1.1); if (paintNow.getHexString() !== painted) { painted = paintNow.getHexString(); paintShingles(paintNow); }

    const b = clamp((s - 1.25) / .8), lift = Math.sin(b * Math.PI) ** .8 || 0;
    badBoard.material = b < .5 ? badMat : goodMat; badBoard.position.copy(badBoard.userData.home).addScaledVector(badBoard.userData.s.n, lift * 2.1); badBoard.rotation.setFromQuaternion(tmpQ.copy(badBoard.userData.s.q).multiply(spinQ.setFromAxisAngle(V(1, 0, 0), lift * .35)));

    const wr = s < 2.05 ? 0 : clamp((s - 2.1) / .85);
    if (wr !== wrapP) { wrapP = wr; strips.forEach((t) => { const p = clamp((wr - t.k) / .45), n = Math.round(p * t.SEG); t.m.visible = n > 0; t.m.geometry.setDrawRange(0, n * 6); t.roll.visible = p > 0 && p < 1; t.roll.position.copy(t.s.at(n / t.SEG * t.s.w, t.v, .22)); }); }

    const d = ramp(s, 4.35, 4.92);
    sun.color.lerpColors(sunDay, sunNight, d); sun.intensity = mix(3.4, 1.7, d);
    sky.color.lerpColors(skyT, skyTN, d); sky.groundColor.lerpColors(skyG, skyGN, d); sky.intensity = mix(1.1, 1.25, d);
    glass.emissiveIntensity = d * 1.7; lamp.emissiveIntensity = mix(.25, 3, d); porch.intensity = garage.intensity = d * 26; beam.intensity = d * 60; ground.material.opacity = mix(.42, .5, d);
    bg.lerpColors(DAY, NIGHT, d); stage.style.backgroundColor = '#' + bg.getHexString(); story.classList.toggle('night', d > .45);

    const a = 1 - (1 - arrive) ** 3; van.position.set(mix(-30, 1.9, a), 0, 9.4); wheels.forEach((w) => { w.rotation.z = -(van.position.x - 1.9) / .35; });
  }
  function tick(t) {
    requestAnimationFrame(tick);
    const dt = Math.min((t - last) / 1000, .1); last = t;
    if (!visible) return;
    const ease = calm ? 1 : 1 - Math.exp(-dt * 7);
    const go = (a, b, e = ease) => { if (Math.abs(b - a) < .0004) return b; dirty = true; return a + (b - a) * e; };
    s = go(s, goal); px0 = go(px0, mx, ease * .5); py0 = go(py0, my, ease * .5); metalNow = go(metalNow, metalTo, ease * .45);
    if (arrive < 1) { arrive = Math.min(1, arrive + dt / 1.7); dirty = true; }
    if (Math.abs(fresh.r - freshTo.r) + Math.abs(fresh.g - freshTo.g) + Math.abs(fresh.b - freshTo.b) > .002) { fresh.lerp(freshTo, ease); dirty = true; }
    if (!dirty) return;
    dirty = false; apply(); renderer.render(scene, camera);
    stage.dataset.s = s.toFixed(2);
  }

  addEventListener('scroll', readScroll, { passive: true });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; dirty = true; }).observe(stage);
  if (!calm && matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.querySelectorAll('input[name=roofpick]').forEach((r) => r.addEventListener('change', () => { if (r.value === 'metal') metalTo = 1; else { metalTo = 0; freshTo.set(ROOFS[r.value]); } dirty = true; }));

  resize(); s = goal;
  // The van and underlayment are lettered with the web font, so wait for it before the first frame
  Promise.race([document.fonts.load('800 80px Archivo'), new Promise((r) => setTimeout(r, 1500))]).then(() => { redraw(); requestAnimationFrame(tick); });
  function redraw() { [livery, wrapTex].forEach((t) => { t.repaint(); t.needsUpdate = true; }); }
})();
