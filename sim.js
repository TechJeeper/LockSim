/* Pin tumbler physics. Units: mm, newtons, seconds.
   Nothing here is scripted: binding order, false sets, counter-rotation, oversets and dropped pins
   all come from pin profiles being squeezed between the plug and the housing at the shear line. */
export const R = 6.35;            // plug radius; the shear line sits at y = R above the plug axis
export const Y0 = -1.2;           // key pins rest here, poking into the keyway
export const PR = 1.46;           // pin radius
export const PITCH = 3.96, X0 = 5, KB = -5.4, TOP = R + 11.6;
const KC = 60, CS = .18, B = .04, MU = .28, TOL = .025, CH = .12, CHL = .08, LIP = .1, RUB = 2.5, KP = 3, KT = 14, CP = .05;
const ARM = 40;                   // wrench lever arm, for showing tension as grams at the fingertip
export const grams = f => f * R / ARM * 101.97;

const sm = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v) };
/* Radius removed from a pin at distance e from its shear-line end. The meshes are turned from this same function. */
export function cut(type, e, len) {
  if (e < 0) return CH;
  let q = e < CHL ? CH * (1 - e / CHL) : 0;
  if (type === 'spool') q += .06 + .54 * sm((e - .5) / .55) * sm((len - .5 - e) / .55);   // lips are turned slightly undersize
  else if (type === 'mushroom') q += .05 + .42 * sm((e - .4) / 1.7) * sm((len - .5 - e) / .4);
  else if (type === 'serrated') for (const c of [.55, 1.15, 1.75, 2.35]) q += .09 * sm(1 - Math.abs(e - c) / .27);
  return q;
}
/* Hooks follow the Sparrows range; tip shapes are judged by eye from the maker's product photos, sizes in mm are estimates.
   rise: tip above the shaft, bend: degrees, r: bend radius, w / tw: shaft and tip width, notch: hollow in the tip, dip: relief before the bend,
   grip: how far the hand can wander before a loaded, hollowed tip slips off its pin */
export const TOOLS = {
  short:   { name: 'Short Hook',         hook: 1, rise: 1.3, bend: 48, r: 2.2, w: 1.2, tw: .55, notch: -.1, note: 'Low tip, fits most keyways' },
  steep:   { name: 'Steep Hook',         hook: 1, rise: 2,   bend: 62, r: 2.6, w: 1.2, tw: .5,  notch: -.1, note: 'Taller, reaches past low pins' },
  reach:   { name: 'High Reach',         hook: 1, rise: 2.7, bend: 70, r: 2.3, w: 1.2, tw: 1,   notch: .14, grip: .5, note: 'Tall and broad, dimpled tip' },
  euro:    { name: 'Euro Hook',          hook: 1, rise: 1.2, bend: 42, r: 2.4, w: 1.2, tw: .55, notch: -.1, dip: .25, note: 'Short, with a dip before the hook' },
  paw:     { name: 'Monkey Paw',         hook: 1, rise: 1.5, bend: 52, r: 2,   w: 1.3, tw: .85, notch: .22, grip: .75, note: 'Low, notched to hold a pin' },
  classic: { name: 'Monkey Paw Classic', hook: 1, rise: 2.2, bend: 66, r: 2.1, w: 1.2, tw: 1,   notch: .22, grip: .75, note: 'Taller notched tip' },
  ssdevS:  { name: 'SSDeV small',        hook: 1, rise: 1.7, bend: 75, r: 1.7, w: .9,  tw: .5,  notch: -.1, note: 'Slim, tight curve' },
  ssdevM:  { name: 'SSDeV medium',       hook: 1, rise: 2.3, bend: 72, r: 2.4, w: 1.1, tw: .6,  notch: -.1, note: 'Round curve, deep access' },
  ssdevL:  { name: 'SSDeV large',        hook: 1, rise: 2.8, bend: 80, r: 2.9, w: 1.2, tw: .8,  notch: -.1, note: 'Longest reach' },
  diamond: { name: 'Half diamond', h: 1.5, w: 1.1, top: (x, h) => x > 0 ? -1.5 * x : Math.max(-h, x * .52) },
  rake:    { name: 'Wave rake',    h: 1.5, w: 1.1, top: (x, h) => x < -7.6 ? -h : x > 0 ? -1.2 * x * x : x < -6.4 ? -h * sm((-6.4 - x) / 1.2) : -.95 * (1 - Math.cos(x * Math.PI * 2 / 3.2)) / 2 } };
/* Each pick's outline, tip at (0, 0), x < 0 running back to the handle. The mesh is cut from it and the pins ride on its top edge. */
const BACK = -46, FAR = -9, DX = .02;
for (const t of Object.values(TOOLS)) {
  const top = [], bot = [], end = [];
  if (t.hook) {
    const q = t.bend * Math.PI / 180, { r, w, tw } = t, S = Math.sin(q), C = Math.cos(q), ext = Math.max(0, (t.rise + w / 2 - C * tw / 2 - r * (1 - C)) / S), L = r * q + ext, n = 30;
    for (let i = 0; i <= n; i++) { const l = i / n * L, a = Math.min(q, l / r), e = Math.max(0, l - r * q), x = r * Math.sin(a) + e * C, y = r * (1 - Math.cos(a)) + e * S, k = (w + (tw - w) * sm(l / L * 1.15)) / 2;
      top.push([x - Math.sin(a) * k, y + Math.cos(a) * k]); bot.push([x + Math.sin(a) * k, y - Math.cos(a) * k]) }
    const A = top[n], B = bot[n]; for (let i = 1; i < 12; i++) { const u = i / 12, d = t.notch * Math.sin(u * Math.PI) ** (t.notch > 0 ? 2 : .8); end.push([A[0] + (B[0] - A[0]) * u - C * d, A[1] + (B[1] - A[1]) * u - S * d]) }
    const all = [...top, ...end], hi = all.reduce((m, p) => p[1] > m[1] ? p : m), ox = t.notch > 0 ? (A[0] + B[0]) / 2 : hi[0], oy = hi[1];
    for (const p of [...top, ...bot, ...end]) { p[0] -= ox; p[1] -= oy }
    t.h = oy - w / 2; const x0 = top[0][0];
    if (t.dip) for (let i = 1; i < 16; i++) top.splice(i - 1, 0, [x0 - 3.2 + i * .2, -t.h - t.dip * Math.sin(i / 16 * Math.PI) ** 2]);
  } else { for (let x = FAR; x <= .74; x += .07) top.push([x, t.top(x, t.h)]); for (const [x, y] of top) bot.push([x, x > -.9 ? Math.min(y - .12, -t.h - 1.1 + (y - .5 + t.h + 1.1) * sm((x + .9) / 1.5)) : -t.h - 1.1]) }
  t.outline = [[BACK, -t.h], ...top, ...end, ...bot.reverse(), [BACK, -t.h - t.w]];
  t.front = Math.max(...t.outline.map(p => p[0]));
  const edge = t.outline; t.edge = Float64Array.from({ length: Math.ceil((t.front - FAR) / DX) + 1 }, (_, i) => { const x = Math.min(FAR + i * DX, t.front - 1e-6); let y = -99; for (let j = 0; j + 1 < edge.length; j++) { const [a, b] = [edge[j], edge[j + 1]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.max(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])) } return y });
}
export function toolTop(id, x) { const t = TOOLS[id]; if (x > t.front) return -99; if (x < FAR) return -t.h; const u = (x - FAR) / DX, i = Math.min(t.edge.length - 2, u | 0), k = Math.min(1, u - i); return t.edge[i] * (1 - k) + t.edge[i + 1] * k }
export const LOCKS = [
  { belt: 'White',  name: 'Bench trainer',    spec: 'sss',     tol: .36, step: 1, pace: [20, 45, 90],   note: 'Loose and forgiving, and it rakes' },
  { belt: 'Yellow', name: 'Shed padlock',     spec: 'ssss',    tol: .24, step: 2, pace: [25, 60, 120],  note: 'Standard pins' },
  { belt: 'Orange', name: 'Hallway cylinder', spec: 'sspss',   tol: .22, pace: [40, 90, 180],  note: 'One spool: meet your first false set' },
  { belt: 'Green',  name: 'Front door',       spec: 'spsps',   tol: .19, pace: [50, 110, 210], kb: -4.8, note: 'Two spools, snug keyway' },
  { belt: 'Blue',   name: 'Workshop door',    spec: 'sprpsr',  tol: .17, pace: [70, 140, 260], note: 'Spools and serrated drivers' },
  { belt: 'Purple', name: 'Dock office',      spec: 'pmrspm',  tol: .15, pace: [90, 170, 300], kb: -4.6, note: 'Tight keyway. Mushrooms creep, not click' },
  { belt: 'Brown',  name: 'Records room',     spec: 'pRmpRr',  tol: .12, pace: [110, 210, 360], kb: -4.5, note: 'Tight keyway and serrated key pins' },
  { belt: 'Black',  name: 'The long night',   spec: 'pRmPrMp', tol: .10, pace: [150, 280, 480], kb: -4.4, note: 'Seven pins, tight keyway, everything at once' }];
/* How many mm too tall a pick is for a keyway */
export const snug = (tool, kb = KB) => Math.max(0, TOOLS[tool].h + TOOLS[tool].w - (Y0 - kb));
const TYPE = { s: 'standard', p: 'spool', r: 'serrated', m: 'mushroom' };

export function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

export class Lock {
  constructor(def, seed = 1) {
    this.def = def; this.seed = seed; this.kb = def.kb ?? KB;   // floor of the keyway: a high one leaves tall hooks no room under the pins
    const r = rng(seed * 7919 + 13), n = def.spec.length;
    let code = 3 + Math.floor(r() * 3);
    const rank = [...Array(n).keys()].map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    this.pins = [...def.spec].map((c, i) => {
      if (i) { let q; do q = Math.floor(r() * 8); while (Math.abs(q - code) > (def.step || 4) || q === code); code = q }
      const K = 7.05 - code * .38, low = c.toLowerCase();
      // drilling error: how far the plug turns before this pin is pinched
      const m = .03 + def.tol * ((rank.indexOf(i) + .25 + r() * .5) / n);
      return { x: X0 + i * PITCH, K, D: 4.6, code, type: TYPE[low], ktype: 'rR'.includes(c) && c === 'R' || 'PM'.includes(c) ? 'serrated' : 'standard',
        m, k: Y0, d: Y0 + K, N: 0, state: 'rest', pick: 0 };
    });
    this.len = X0 + n * PITCH + 1.6;
    this.s = 0; this.open = false; this.px = -4; this.py = -2.2; this.pf = 0; this.time = 0; this.events = []; this.oversets = 0; this.drops = 0; this.order = [];
    this.H = new Float64Array(n); this.pinsUnder = -1;
  }
  get angle() { return this.s / R }
  /* room left for the plug at pin p: [limit, dlimit/de, part] */
  lim(p) {
    const kt = p.k + p.K, base = p.m;
    if (kt <= R + TOL && p.d >= R - TOL) return [99, 0, 0];
    const key = kt > R + TOL, e = key ? kt - R : R - p.d, t = key ? p.ktype : p.type, L = key ? p.K : p.D;
    if (e > L) return [99, 0, 0];
    return [base + cut(t, e, L), (cut(t, e + .004, L) - cut(t, e - .004, L)) / .008, key ? 1 : 2];
  }
  /* F: turning force at the plug surface. (tx, ty): where the hand wants the pick tip. */
  step(dt, F, tx, ty, tool) {
    const P = this.pins, n = P.length; this.time += dt;
    const { h, w, front, grip } = TOOLS[tool]; const tight = this.tight = snug(tool, this.kb), rub = RUB * tight;   // too tall for the keyway: the pick rubs on its walls
    ty = Math.max(this.kb + h + w, Math.min(5.2, ty)); tx = Math.max(-5, Math.min(this.len - 1.8, tx));
    const held = grip && this.pf > .25 && Math.abs(tx - this.px) < grip && P.some(p => Math.abs(p.x - this.px) < .6);  // a hollowed tip keeps its pin
    const vx = held ? 0 : (tx - this.px) * Math.min(1, dt * 30 / (1 + 12 * tight)); this.px += vx;
    this.tilt = Math.max(-.02, Math.min(.3, (this.py - h - .5 + 3.9) / Math.max(8, this.px + 7)));
    // height of the pick under each pin's cone, relative to the tip
    for (let i = 0; i < n; i++) { let b = -99; for (let o = -1.3; o <= 1.31; o += .13) { const x = P[i].x + o - this.px; if (x > front) break; b = Math.max(b, toolTop(tool, x) + x * this.tilt - Math.max(0, Math.abs(o) - .45) * .9) } this.H[i] = b }
    const N = Math.max(1, Math.ceil(dt / .0006)), t = dt / N, s0 = this.s; let pf = 0;
    for (let q = 0; q < N && !this.open; q++) {
      let sumN = 0, kN = 0, sumP = 0, kP = 0;
      for (let i = 0; i < n; i++) {
        const p = P[i], [lim, g, part] = this.lim(p), pen = Math.max(0, this.s - lim), Nn = KC * pen; p.N = Nn; p.part = part; p.q = lim - p.m;
        if (pen) { sumN += Nn; kN += KC }
        const fe = Nn * g, touchP = this.py + this.H[i] - p.k, fp = Math.max(0, touchP) * KT; p.pick = fp; sumP += fp; if (fp) kP += KT;
        const hold = this.s > p.m + CH + .01 && part === 0;       // a full ledge has formed: a hard stop
        const comp = TOP - (p.d + p.D), fs = .17 + .04 * (8.6 - comp);
        const kl = pen ? KC * g * g : 0;
        let Fk = fp - .03 + (part === 1 ? fe : 0), Fd = -fs - (part === 2 ? fe : 0), fk = part === 1 ? 2 * MU * Nn : .01, fd = part === 2 ? 2 * MU * Nn : .01;
        const v = (f, c, k) => Math.abs(f) <= c ? 0 : (f - Math.sign(f) * c) / (B + t * k);
        let vk, vd; const touch = p.d - (p.k + p.K) < 1e-4, kk = (fp ? KT : 0) + kl;
        vk = v(Fk, fk, kk + .5); vd = v(Fd, fd, kl + .5);
        if (touch && vk > vd) vk = vd = v(Fk + Fd, fk + fd, kk + 1);
        p.k = Math.max(Y0, p.k + vk * t); p.d += vd * t;
        if (hold) { if (p.k + p.K > R) p.k = R - p.K; if (p.d < R) p.d = R }
        p.d = Math.max(p.d, p.k + p.K); if (p.d + p.D > TOP - 2.2) { p.d = TOP - 2.2 - p.D; p.k = Math.min(p.k, p.d - p.K) }
      }
      const fh = KP * (ty - this.py), net = fh - sumP, stuck = Math.abs(net) <= rub; if (!stuck) this.py += (net - Math.sign(net) * rub) * t / (CP + t * (KP + kP));
      pf += rub ? Math.max(sumP, Math.min(Math.abs(fh), sumP + rub)) : sumP;   // the hand feels the rubbing too
      this.s = Math.max(0, this.s + (F - .1 * Math.sign(F) - sumN - (F < .02 ? 30 * this.s : 0)) * t / (CS + t * kN));
      if (this.s > 2.1) { this.open = true; this.events.push({ t: 'open' }) }
    }
    this.pf = pf / N; this.ds = this.s - s0; this.slide = Math.abs(vx);
    for (let i = 0; i < n; i++) {
      const p = P[i], kt = p.k + p.K, was = p.state;
      const held = p.d > R - .085 && kt <= R + LIP && this.s > p.m + .02;   // pressed up against the ledge still counts as set
      // each state is easier to stay in than to enter, so a pin near a limit does not flicker
      const jam = was === 'binding' || was === 'false';
      let st = held ? 'set' : kt > R + LIP && p.d > R ? 'overset' : p.N > (jam ? .05 : .14) ? (p.q > (was === 'false' ? .2 : .27) ? 'false' : 'binding') : 'rest';
      if (st === 'overset' && p.N < (was === 'overset' ? .02 : .05)) st = 'rest';
      // a pin that bounces past the line and settles again has not been lost: a mistake must last before it counts
      if (st !== was && st !== 'set' && !this.open) {
        p.grace = (p.grace || 0) + dt;
        if (p.grace < .12) st = was;
        else { p.grace = 0; if (was === 'set') { this.order = this.order.filter(o => o.i !== i); if (st !== 'overset') { this.drops++; this.events.push({ t: 'drop', i }) } } }
      } else p.grace = 0;
      if (st === 'set' && was !== 'set') { this.order.push({ i, at: this.time }); this.events.push({ t: 'set', i }) }
      if (st === 'overset' && was !== 'overset') { p.over = 0; this.events.push({ t: 'over', i }) }
      if (st === 'overset') { const o = p.over || 0; p.over = o + dt; if (o < .4 && p.over >= .4) this.oversets++ }   // a brief overshoot that settles is not a mistake
      if (was !== 'rest' && st === 'rest' && p.k < Y0 + .01) this.events.push({ t: 'tap', i });
      p.state = st;
    }
  }
  take() { const e = this.events; this.events = []; return e }
}
/* A patient picker, used for tests and for the demonstration */
export class Picker {
  constructor(lock, F = 2.6, push = 2.2) { this.l = lock; this.F0 = F; this.F = F; this.push = push; this.i = -1; this.y = -2.1; this.t = 0; this.x = -3; this.ph = 'feel'; this.reset = 0 }
  step(dt) {
    const l = this.l, P = l.pins; this.t += dt;
    if (this.reset > 0) { this.reset -= dt; this.y = -2.2; return [0, this.x, this.y] }
    const over = P.filter(p => p.state === 'overset').length;
    if (this.ph === 'feel') {
      this.y = Math.max(-2.2, this.y - dt * 12);
      if (this.t > .45) { const b = P.map((p, i) => [p.N, i]).filter(a => P[a[1]].state !== 'set').sort((a, b) => b[0] - a[0]);
        if (over || !b.length || b[0][0] < .05 || this.stuck > 5) { this.stuck = 0; this.reset = .5; this.t = 0; return [0, this.x, this.y] }
        this.i = b[0][1]; if (this.i === this.last) this.stuck = (this.stuck || 0) + 1; else this.stuck = 0; this.last = this.i; this.ph = 'move'; this.t = 0 }
    } else if (this.ph === 'move') { this.x = P[this.i].x; if (this.t > .35) { this.ph = 'lift'; this.t = 0; this.y = l.py } }
    else { const p = P[this.i], spool = p.state === 'false' || p.part === 2 && p.q > .2; if (l.pf < this.push + (spool ? 1.2 : 0)) this.y += dt * 2.2;
      this.F += ((spool ? this.F0 * .5 : this.F0) - this.F) * Math.min(1, dt * 8);
      if (p.state === 'set' || p.state === 'overset' || p.k + p.K > R + .05 || this.t > 4) { this.ph = 'feel'; this.t = 0; this.F = this.F0 } }
    return [this.F, this.x, this.y];
  }
}
