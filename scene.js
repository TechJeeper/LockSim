/* The bench, the cutaway lock and the tools. 1 unit = 1 mm. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R as RP, Y0, PR, TOP, KB, TOOLS, cut, rng } from './sim.js';
const PI = Math.PI, KTOP = 1.7, OUT = 8.6, FLUSH = Math.sqrt((RP - .03) ** 2 - PR * PR) - .03, LID = TOP + 1.3, BENCH = -21;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = v => { v = clamp(v); return v * v * (3 - 2 * v) };

export function createScene(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 4, 700), BG = new T.Color(0x0c2733);
  scene.background = BG; scene.fog = new T.Fog(BG, 130, 330);

  /* studio softboxes, baked once */
  { const s = new T.Scene(); s.background = new T.Color(.04, .055, .065);
    const box = (w, h, x, y, z, r, g, b) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(r, g, b), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) };
    box(9, 5, -5, 9, 6, 7, 6.6, 6); box(2, 10, -11, 3, 4, 5, 5.2, 5.6); box(1.6, 9, 10, 4, 6, 3.4, 3.9, 4.6); box(11, 1.6, 2, 6, -10, 5, 5.2, 5.6);
    box(5, 1.3, 3, 3, 12, 1.6, 1.5, 1.4); box(14, 3, -3, -2, 10, .9, 1, 1.1); box(1.2, 6, 5, 0, 10, 2.4, 2.3, 2.2);
    box(7, 7, -9, -1.5, -6, 2.3, 2.1, 1.9); box(3, 8, -12, 5, -7, 2.4, 2.35, 2.25);
    const f = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ color: new T.Color(.05, .11, .14) })); f.rotation.x = -PI / 2; f.position.y = -3; s.add(f);
    const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(s, .012, .1, 100).texture; scene.environmentIntensity = .78 }
  for (const [dx, dz] of [[-6, -3], [5, -5], [1, 7]]) {
    const l = new T.DirectionalLight(0xfff0dc, .95); l.position.set(-28 + dx, 62, 46 + dz); l.target.position.set(14, 2, 0); l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 4; l.shadow.bias = -.0006; l.shadow.normalBias = .06; Object.assign(l.shadow.camera, { left: -46, right: 46, top: 40, bottom: -40, near: 10, far: 170 }); scene.add(l, l.target) }
  const facing = new T.DirectionalLight(0xffe9cc, .4); facing.position.set(-60, 22, 12); scene.add(facing);
  const rim = new T.DirectionalLight(0x9fd0ff, .9); rim.position.set(40, 30, -50); scene.add(rim);

  /* procedural surfaces */
  const rnd = rng(7), N = 256;
  const noise = c => { const g = new Float32Array(c * c).map(rnd), o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * c, v = y / N * c, i = u | 0, j = v | 0, a = ease(u - i), b = ease(v - j), I = (i + 1) % c, J = (j + 1) % c; o[y * N + x] = mix(mix(g[j * c + i], g[j * c + I], a), mix(g[J * c + i], g[J * c + I], a), b) } return o };
  const tex = f => { const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const c = f(i % N, i / N | 0); for (let k = 0; k < 3; k++) d[i * 4 + k] = clamp(c[k]) * 255; d[i * 4 + 3] = 255 }
    const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t };
  const normalOf = (H, k) => tex((x, y) => { const a = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], b = H[(y + 1) % N * N + x] - H[(y + N - 1) % N * N + x], l = Math.hypot(a * k, b * k, 1); return [-a * k / l * .5 + .5, -b * k / l * .5 + .5, .5 / l + .5] });
  const fine = noise(128), mid = noise(48), big = noise(7), rows = new Float32Array(N).map(rnd);
  const brush = new Float32Array(N * N).map((_, i) => rows[i / N | 0] * .5 + rows[i / N >> 2] * .3 + fine[i] * .12), grain = new Float32Array(N * N).map((_, i) => fine[i] * .5 + mid[i] * .5);
  const brushN = normalOf(brush, .6), brushR = tex((x, y) => { const i = y * N + x; return [1, .55 + brush[i] * .25 + (big[i] - .5) * .22, 1] }), grainN = normalOf(grain, 2.2);
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c };
  const metal = (color, rough, ns, rx, ry, o = {}) => new T.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, side: T.DoubleSide, normalMap: rep(brushN, rx, ry), normalScale: new T.Vector2(ns, ns), roughnessMap: rep(brushR, rx, ry), ...o });
  const M = { face: metal(0xb9c0c4, .5, .22, .03, .32), body: metal(0xc9ced2, .46, .16, .03, .3), plug: metal(0xe6b558, .4, .22, .03, .32), bore: metal(0x4a4f54, .62, .4, 1, 3), pbore: metal(0x8a6228, .62, .5, 1, 3), way: metal(0xa87c36, .56, .25, .03, .3),
    key: metal(0xe3b04f, .32, .3, 1, 3), drv: metal(0xd9dee3, .27, .3, 1, 3), spring: metal(0xc8cdd2, .3, .1, 6, 1), pick: metal(0xd5dadd, .3, .1, .02, .5), wrench: metal(0x8f979d, .42, .4, .1, .1), dark: metal(0x56646d, .5, .3, .05, .05),
    rubber: new T.MeshPhysicalMaterial({ color: 0x1b1e21, roughness: .62, clearcoat: .25, clearcoatRoughness: .5, normalMap: rep(grainN, .1, .1), normalScale: new T.Vector2(.12, .12) }),
    grip: new T.MeshPhysicalMaterial({ color: 0x8d2417, roughness: .5, clearcoat: .5, clearcoatRoughness: .3, normalMap: rep(grainN, .1, .1), normalScale: new T.Vector2(.15, .15) }) };

  /* bench mat with a 10 mm grid */
  const matM = new T.MeshStandardMaterial({ color: 0x15485c, roughness: .88, normalMap: rep(grainN, 60, 60), normalScale: new T.Vector2(.5, .5) });
  matM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <fog_vertex>', '#include <fog_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <map_fragment>', `#include <map_fragment>
    {vec2 f=fwidth(wP.xz)+1e-4,g=abs(fract(wP.xz/10.+.5)-.5)*10.;vec2 l=(1.-smoothstep(vec2(.09),vec2(.09)+f*1.3,g))*clamp(.3/max(f,vec2(1e-4)),0.,1.);diffuseColor.rgb+=vec3(.045,.075,.08)*max(l.x,l.y);
     vec2 c=(wP.xz-vec2(14.,-1.))/vec2(26.,13.);diffuseColor.rgb*=1.-.6*exp(-dot(c,c));}`) };
  const mat = new T.Mesh(new T.PlaneGeometry(900, 900), matM); mat.rotation.x = -PI / 2; mat.position.y = BENCH; mat.receiveShadow = true; scene.add(mat);

  /* ---------- geometry helpers ---------- */
  const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o };
  /* sweep a [z, y] outline along x */
  const ribbon = (pts, x0, x1) => { const p = [], n = [], u = [], seg = []; let a = 0;
    for (let i = 0; i + 1 < pts.length; i++) { const dz = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dz, dy) || 1; seg.push([-dz / l, dy / l, l]) }
    const nn = (i, j) => { const s = seg[i], o = seg[j]; if (!o || s[0] * o[0] + s[1] * o[1] < .85) return [0, s[0], s[1]]; const q = [s[0] + o[0], s[1] + o[1]], l = Math.hypot(...q); return [0, q[0] / l, q[1] / l] };
    seg.forEach((s, i) => { const A = pts[i], B = pts[i + 1], na = nn(i, i - 1), nb = nn(i, i + 1), b = a + s[2];
      for (const [x, P, q, v] of [[x0, A, na, a], [x1, A, na, a], [x1, B, nb, b], [x0, A, na, a], [x1, B, nb, b], [x0, B, nb, b]]) { p.push(x, P[1], P[0]); n.push(...q); u.push(x, v) } a = b });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); return g };
  /* rear half of the core's round surface, with a half-round mouth where each pin chamber breaks through the sawn edge */
  const drilled = (xs, w, len, r, rows = 44) => { const cols = [0], p = [], n = [], u = [], id = []; for (const x of xs) for (let i = 0; i <= 24; i++) cols.push(x - w * Math.cos(i / 24 * PI)); cols.push(len);
    cols.forEach((x, i) => { const z = Math.sqrt(Math.max(0, ...xs.map(c => w * w - (x - c) ** 2))), a = Math.asin(z / r);
      for (let j = 0; j <= rows; j++) { const t = mix(a, PI, j / rows), k = i * (rows + 1) + j; p.push(x, Math.cos(t) * r, -Math.sin(t) * r); n.push(0, Math.cos(t), -Math.sin(t)); u.push(x, t * r); if (j < rows && i + 1 < cols.length) id.push(k, k + rows + 1, k + 1, k + 1, k + rows + 1, k + rows + 2) } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id); return g };
  const arc = (r, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [Math.sin(t) * r, Math.cos(t) * r] });      // [z, y]; angle 0 is up, negative is the far side
  const slab = (pts, depth, bev) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: depth - bev * 2, bevelEnabled: true, bevelSize: bev, bevelOffset: -bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -depth + bev); return g }; // front at z = 0
  const endcap = (pts, depth, bev) => slab(pts, depth, bev).rotateY(-PI / 2);                     // shape x becomes world z, front looks along -x
  const WL = [[0, KB], [-.75, KB], [-.75, -3.6], [-1.3, -3.3], [-1.3, -2.3], [-.6, -2], [-.6, -.6], [-1.15, -.3], [-1.15, 1], [-.7, KTOP], [0, KTOP]];
  const WR = [[0, KB], [.75, KB], [.75, -3.9], [.45, -3.6], [.45, -2.6], [1.1, -2.3], [1.1, -1.1], [.5, -.8], [.5, .4], [.7, KTOP], [0, KTOP]];
  const houseHalf = (() => { const w = 3.7, a = Math.asin(w / OUT), c = 1.1; return [[0, LID], [-w + c, LID], ...Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 7 * PI / 2; return [-w + c - Math.sin(t) * c, LID - c + Math.cos(t) * c] }), [-w, LID - c], ...arc(OUT, -a, -PI, 46)] })();
  function pinGeo(type, L, key) { const p = [], o = 90; // bottom to top
    if (key) p.push([.001, 0], [.42, 0], [.5, .04], [PR - .05, .86]);
    else p.push([.001, 0]);
    for (let i = 0; i <= o; i++) { const e = (i / o) ** 1 * L, y = key ? L - (1 - i / o) * (L - .95) : e; p.push([PR - cut(type, key ? L - y : y, L), y]) }
    p.push([.001, L]); const g = new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 40); return hard(g, p.length, 40) }
  /* keep the flat ends crisp: lathe normals would smear round the corner */
  function hard(g, n, s) { const a = g.attributes.normal, set = (j, y) => { for (let i = 0; i <= s; i++) a.setXYZ(i * n + j, 0, y, 0) }; set(0, -1); set(n - 1, 1); return g }

  /* ---------- the lock ---------- */
  let L = null;
  const COIL = 9, NS = 190, NC = 7;
  function springMesh(parent, x) { const g = new T.BufferGeometry(), pos = new Float32Array(NS * NC * 3), nor = new Float32Array(NS * NC * 3), uv = new Float32Array(NS * NC * 2), id = []; g.userData = { t: [], o: [] };
    for (let i = 0; i < NS; i++) { const t = i / (NS - 1), a = t * COIL * 2 * PI, e = clamp((Math.min(t, 1 - t) - .09) / .05), yy = t < .1 ? t * .25 : t > .9 ? 1 - (1 - t) * .25 : mix(.025, .975, (t - .1) / .8);
      for (let j = 0; j < NC; j++) { const b = j / (NC - 1) * 2 * PI, k = i * NC + j, c = Math.cos(b), s = Math.sin(b), r = 1.14 + c * .15; pos.set([Math.sin(a) * r, 0, Math.cos(a) * r], k * 3); nor.set([Math.sin(a) * c, s, Math.cos(a) * c], k * 3); uv.set([t, b / 6.28], k * 2); g.userData.t.push(yy); g.userData.o.push(s * .15);
        if (i < NS - 1 && j < NC - 1) id.push(k, k + NC, k + 1, k + 1, k + NC, k + NC + 1) } }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(id); const m = mesh(g, M.spring, parent, x); m.frustumCulled = false; return m }
  function setSpring(m, y0, y1) { if (Math.abs((m.userData.h || 0) - y0) < .002) return; m.userData.h = y0; const u = m.geometry.userData, a = m.geometry.attributes.position; for (let i = 0; i < u.t.length; i++) a.array[i * 3 + 1] = mix(y0 + .15, y1 - .15, u.t[i]) + u.o[i]; a.needsUpdate = true }

  function setLock(lock) { const floor = W => W.map(([z, y]) => [z, y === KB ? lock.kb : y]), FL = floor(WL), FR = floor(WR);
    if (L) { scene.remove(L.g); L.g.traverse(o => o.geometry?.dispose()) }
    const g = new T.Group(), plug = new T.Group(), shell = new T.Group(), pshell = new T.Group(), len = lock.len, n = lock.pins.length, xs = lock.pins.map(p => p.x), w = 1.56; scene.add(g); g.add(plug, shell); plug.add(pshell);
    // housing: sawn face with the spring chambers notched into it
    const up = [[0, RP + .07]]; for (const x of xs) up.push([x - w, RP + .07], [x - w, TOP], [x + w, TOP], [x + w, RP + .07]); up.push([len, RP + .07], [len, LID], [0, LID]);
    mesh(slab(up, .8, .09), M.face, g); mesh(slab([[0, -OUT], [len, -OUT], [len, -RP - .07], [0, -RP - .07]], .8, .09), M.face, g);
    mesh(ribbon(houseHalf, .1, len), M.body, g); mesh(ribbon(houseHalf, .1, len), M.body, shell).scale.z = -1;
    const cap = [...houseHalf, ...arc(RP + .08, -PI, 0, 40)]; mesh(endcap(cap, .6, .1), M.body, g); mesh(endcap(cap, .6, .1), M.body, shell).scale.z = -1;
    const bore = (y0, y1, p, x) => mesh(new T.CylinderGeometry(w, w, y1 - y0, 24, 1, true, PI / 2, PI), p === g ? M.bore : M.pbore, p, x, (y0 + y1) / 2, -.02);
    for (const x of xs) { bore(RP, TOP, g, x); { const q = bore(Y0 - .15, RP - .05, plug, x).geometry.attributes.position, m = (Y0 - .15 + RP - .05) / 2; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setY(i, Math.sqrt((RP - .03) ** 2 - (q.getZ(i) - .02) ** 2) - m) }   // chamber mouths follow the round core
      const c = mesh(new T.CircleGeometry(w, 20, 0, PI), M.bore, g, x, TOP - .01, 0); c.rotation.x = PI / 2; c.rotation.z = PI }
    // plug: rear half with sawn faces, plus the front half that closes it
    let a = 0; for (const x of [...xs, len + 2 * w]) { const b = Math.min(x - w, len); if (b - a > .1) mesh(slab([[a, KTOP], [b, KTOP], [b, RP - .1], [a, RP - .1]], .7, .07), M.plug, plug); a = x + w }
    mesh(slab([[0, -RP + .05], [len, -RP + .05], [len, lock.kb], [0, lock.kb]], .7, .06), M.plug, plug);
    mesh(ribbon(FL, -.77, len), M.way, plug); mesh(drilled(xs, w, len, RP - .03), M.plug, plug);
    mesh(ribbon(FR, -.77, len), M.way, pshell); mesh(ribbon(arc(RP - .03, 0, PI), 0, len), M.plug, pshell);
    // the faceplate slot is cut a hair wider than the keyway lining: coincident walls flicker through each other
    const slot = W => W.map(([z, y]) => [z + Math.sign(z) * .07, y === lock.kb ? y - .07 : y === KTOP ? y + .07 : y]).reverse();
    const fL = [...arc(7.1, -PI, 0, 44), ...slot(FL)], fR = [...arc(7.1, PI, 0, 44), ...slot(FR)];
    mesh(endcap(fL, .96, .12), M.plug, plug, -.9); mesh(endcap(fR, .96, .12), M.plug, pshell, -.9);
    const keys = lock.pins.map(p => mesh(pinGeo(p.ktype, p.K, 1), M.key, plug, p.x)), drv = lock.pins.map(p => mesh(pinGeo(p.type, p.D, 0), M.drv, g, p.x)), spr = lock.pins.map(p => springMesh(g, p.x));
    // the shear line, drawn only while teaching
    const shear = new T.Mesh(new T.BoxGeometry(len + .6, .09, .02), new T.MeshBasicMaterial({ color: 0x8fe0d2 })); shear.position.set(len / 2, RP, PR + .25); g.add(shear);
    // stand
    mesh(new RoundedBoxGeometry(5, 11 - BENCH, 15, 4, .8), M.dark, g, len + 2.6, (11 + BENCH) / 2, -2); mesh(new RoundedBoxGeometry(len + 22, 2.4, 30, 4, .7), M.dark, g, len / 2 + 2, BENCH + 1.2, -6);
    for (const y of [6, -3]) { const s = mesh(new T.CylinderGeometry(1.6, 1.6, 1.2, 32), M.drv, g, len + 2.6, y, 5.9); s.rotation.x = PI / 2; const h = mesh(new T.CylinderGeometry(.8, .8, .1, 6), M.dark, g, len + 2.6, y, 6.52); h.rotation.x = PI / 2 }
    L = { shear, g, plug, shell, pshell, keys, drv, spr, len, lock };
  }

  /* ---------- tools: the drawn outline is the one the pins feel ---------- */
  const toolG = new T.Group(); scene.add(toolG); const toolM = {};
  for (const id in TOOLS) { const { h, hook, outline } = TOOLS[id], g = new T.Group();
    mesh(slab(outline, .6, .07).translate(0, 0, .3), M.pick, g);
    const hg = new T.Shape(); hg.moveTo(-34, -h - 2); hg.bezierCurveTo(-38, -h - 4.2, -52, -h - 2.6, -62, -h - 4.4); hg.bezierCurveTo(-96, -h - 6.4, -112, -h - 6, -116, -h - 3); hg.bezierCurveTo(-118, -h + .6, -112, -h + 3.4, -96, -h + 3.6); hg.bezierCurveTo(-76, -h + 3.8, -44, -h + 1.9, -34, -h + .6);
    const e = new T.ExtrudeGeometry(hg, { depth: 1.6, bevelEnabled: true, bevelSize: .8, bevelOffset: -.8, bevelThickness: 1, bevelSegments: 5, curveSegments: 20 }); e.translate(0, 0, -.8); mesh(e, hook ? M.rubber : M.grip, g);
    if (!hook) for (const x of [-44, -74, -104]) { const r = mesh(new T.CylinderGeometry(1, 1, 3.9, 24), M.key, g, x, -h - (x < -60 ? 1.1 : .9), 0); r.rotation.x = PI / 2 }
    g.visible = false; toolG.add(g); toolM[id] = g }
  const wrench = new T.Group(); scene.add(wrench); const barPts = k => new T.CatmullRomCurve3([[5.5, 0, 0], [0, 0, 0], [-2.6, 0, 0], [-4.1, -.1, .7], [-4.5, -.3, 2.4], [-4.5, -1.2 - k * .5, 12], [-4.5, -3 - k * 2.2, 24], [-4.5, -5.4 - k * 4.8, 36]].map(p => new T.Vector3(...p)), false, 'catmullrom', .4);
  const barS = new T.Shape([[-.42, -.55], [.42, -.55], [.42, .55], [-.42, .55]].map(p => new T.Vector2(...p))); let bar = null, barK = -1;
  function bend(k) { if (Math.abs(k - barK) < .02) return; barK = k; const p = [], id = [], uv = [], c = barPts(k), n = 60, W = .5, H = .5; // flat bar: explicit frames, no twist
    for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n), t = c.getTangent(i / n), up = new T.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize(), sd = new T.Vector3().crossVectors(t, up); for (const [a, b] of [[-1, -1], [1, -1], [1, -1], [1, 1], [1, 1], [-1, 1], [-1, 1], [-1, -1]]) { p.push(q.x + sd.x * a * W + up.x * b * H, q.y + sd.y * a * W + up.y * b * H, q.z + sd.z * a * W + up.z * b * H); uv.push(i * .7, a + b) } }
    for (let i = 0; i < n; i++) for (let j = 0; j < 8; j += 2) { const a = i * 8 + j; id.push(a, a + 8, a + 1, a + 1, a + 8, a + 9) }
    for (const o of [0, n * 8]) id.push(o, o + 1, o + 3, o, o + 3, o + 5); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); bar?.geometry.dispose(); if (bar) bar.geometry = g; else { bar = mesh(g, M.wrench, wrench, 0, KB + .55, 0); bar.frustumCulled = false } }
  /* spare parts on the mat */
  for (const [t, x, z, a] of [['spool', -22, -18, .6], ['serrated', -16, -24, 2], ['standard', -28, -26, 1.2], ['mushroom', -12, -32, -.4], ['spool', 52, 10, .9], ['standard', 57, 4, 2.4], ['serrated', 60, 14, .1]]) { const m = mesh(pinGeo(t, 4.6, 0), x % 2 ? M.key : M.drv, scene, x, BENCH + PR, z); m.rotation.set(PI / 2, 0, a) }

  /* ---------- per-frame ---------- */
  const user = { az: 0, el: 0, z: 1 }, v = { blind: 0, turn: 0, side: 0 }, size = { w: 1, h: 1, dpr: 1 }, ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), tmp = new T.Vector3();
  function draw(dt, o) { // o: {lock, tool, F, blind, padTop, padBottom}
    const k = o.lock; if (L?.lock !== k) { setLock(k); if (o.blind) v.blind = 1; wrench.position.y = k.kb - KB }   // a closed lock never shows its pins first
    v.blind = clamp(v.blind + Math.sign((o.blind ? 1 : 0) - v.blind) * dt * 1.6); if (Math.abs(v.blind - (o.blind ? 1 : 0)) < dt * 1.7) v.blind = o.blind ? 1 : 0;
    const b = ease(v.blind); L.shear.visible = !!o.teach && !k.open; L.shell.visible = L.pshell.visible = b > 0; L.shell.position.z = L.pshell.position.z = (1 - b) * 70 - .24;  // halves overlap by their edge break, so the seam closes
    v.turn = k.open ? mix(v.turn, 1.35, 1 - Math.exp(-dt * 7)) : k.angle; L.plug.rotation.x = wrench.rotation.x = v.turn;
    const sunk = k.open ? clamp(v.turn / .3) : 0;   // a flat pin top has to sit below the round core, or its edges stick out as it turns
    k.pins.forEach((p, i) => { L.keys[i].position.y = Math.min(p.k, mix(p.k, FLUSH - p.K, sunk)); L.drv[i].position.y = k.open ? Math.max(p.d, RP) : p.d; setSpring(L.spr[i], L.drv[i].position.y + p.D, TOP) });
    for (const id in toolM) toolM[id].visible = id === o.tool; toolG.position.set(k.px, k.py, 0); toolG.rotation.z = k.tilt || 0; bend(Math.round(Math.min(8, o.F) * 12) / 96);
    const W = size.w, H = size.h, az = mix(-.34, -.98, b) + user.az, el = clamp(mix(.15, .2, b) + user.el, -.1, 1.3), asp = W / H, use = clamp((H - o.padTop - o.padBottom) / H, .3, 1), t = Math.tan(cam.fov * PI / 360);
    const needW = L.len + (asp < .9 ? 9 : 22), needH = 31, D = Math.max(needH / 2 / t / use, needW / 2 / (t * asp * (1 - (o.fitRight || 0) / W))) * user.z, cx = L.len / 2 + (asp < .9 ? .5 : -3) - b * 5, cy = 5;
    cam.aspect = asp; cam.position.set(cx + Math.sin(az) * Math.cos(el) * D, cy + Math.sin(el) * D, Math.cos(az) * Math.cos(el) * D); cam.lookAt(cx, cy, 0); v.side += ((o.fitRight || o.padRight || 0) - v.side) * (1 - Math.exp(-dt * 6)); cam.setViewOffset(W, H, v.side / 2, (o.padBottom - o.padTop) / 2, W, H); cam.updateMatrixWorld();
    scene.fog.near = D + 30; scene.fog.far = D + 260; R.render(scene, cam);
  }
  return { draw, user, R,
    fit(w, h, dpr) { Object.assign(size, { w, h, dpr }); R.setPixelRatio(dpr); R.setSize(w, h, false) },
    at(px, py) { ray.setFromCamera({ x: px / size.w * 2 - 1, y: 1 - py / size.h * 2 }, cam); return ray.ray.intersectPlane(plane, tmp) },
    project(x, y, z) { tmp.set(x, y, z).project(cam); return [(tmp.x + 1) / 2 * size.w, (1 - tmp.y) / 2 * size.h] },
    get mm() { const a = this.project(0, 0, 0)[0], b = this.project(1, 0, 0)[0]; return b - a } };
}
