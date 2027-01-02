import { Lock, LOCKS, TOOLS, Picker, grams, snug } from './sim.js';
import { createScene } from './scene.js';
import * as snd from './audio.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const COLORS = { White: '#f2efe6', Yellow: '#f2cd3c', Orange: '#ee7f2b', Green: '#3f9a59', Blue: '#2f74d0', Purple: '#8650b8', Brown: '#7d4f2e', Black: '#15181a' };
const KEY = 'locksport-v1', save = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } })(); save.best ||= {}; save.belts ||= {}; save.heat ||= {};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { } };
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, LIMIT = 600;
const st = { li: 2, seed: 1, tool: 'short', hook: 'short', F: 0, tx: -3, ty: -2.2, mode: 'practice', clock: 0, run: false, count: 0, demo: null, done: false, heat: 0, said: '', sayT: 0, maxF: 0, muted: false, cheat: false };
let lock, view; const hist = [];   // the last seconds of pressure and rotation, as hands would remember them
const SITE = 'https://locksim.techjeeper.com/';
const fresh = () => 1 + Math.floor(Math.random() * 1e6), def = () => LOCKS[st.li], closed = () => st.mode !== 'practice' && (!st.done || st.expired), timed = () => st.mode === 'belt' || st.mode === 'heat', touch = matchMedia('(hover:none)').matches;
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v };

/* The demonstration: the picker at work, slowed down and explained */
class Tour {
  constructor(l, skip) { this.l = l; this.b = new Picker(l, 2, 2.6); this.t = skip ? 9 : 0; this.wait = 0; this.n = 0; this.seen = 0; this.y = -2.2; this.cap = '' }
  step(dt) {
    const { l, b } = this, n = l.order.length; this.t += dt;
    if (this.t < 4.5) { this.cap = 'Inside a lock, spring-loaded pins cross the line between the brass core and the steel housing. They stop the core turning.'; return [0, -3, -2.2] }
    if (this.t < 9) { this.cap = 'The bent bar is the tension wrench. It pushes the core to turn, very lightly.'; return [Math.min(2, this.t - 4.5), -3, -2.2] }
    if (n > this.n) { this.y = l.py; this.wait = n === 1 ? 4 : 1.8; this.cap = n === l.pins.length ? 'That was the last pin.' : `Click. Pin ${l.order[n - 1].i + 1} is set: its steel driver pin now rests on the core, out of the way.` } this.n = n;
    if (this.wait > 0) { this.wait -= dt; this.y = Math.max(-2.2, this.y - dt * 6); return [2, b.x, this.y] }
    const was = b.ph, a = b.step(dt * .65), p = l.pins[b.i];
    if (b.ph === 'move' && was !== 'move') { this.y = -2.2; this.wait = this.seen++ ? 1.4 : 4; this.cap = this.seen === 1 ? `Pin ${b.i + 1} jams first, because the holes are never drilled perfectly in line. A jammed pin is called binding.` : `Now pin ${b.i + 1} is binding.` }
    else if (b.ph === 'lift') this.cap = p.state === 'false' ? `False set: the core has caught in the narrow waist of pin ${b.i + 1}, a ${p.type} pin. Tension is eased so the core can turn back as it lifts.` : `The pick lifts pin ${b.i + 1} until the core gives a little.`;
    return a;
  }
}
function load(seed = st.seed) { st.seed = seed; st.reload = 0; st.warn = 7; st.expired = false; st.caught = false; hist.length = 0; lock = new Lock(def(), seed); st.done = false; st.maxF = 0; setF(0); $('result').hidden = true;
  text('name', def().name); text('sub', st.mode === 'heat' ? `Lock ${st.heat + 1} of 3, ${def().belt.toLowerCase()} belt, ${lock.pins.length} pins` : `${def().belt} belt, ${lock.pins.length} pins. ${def().note}`);
  $('tags').innerHTML = lock.pins.map((_, i) => `<span><b>${i + 1}</b><u style="text-decoration:none"></u></span>`).join(''); goal() }
function goal() { if (st.shared && st.mode === 'belt') return text('goal', st.shared.t ? `To beat ${fmt(st.shared.t)}` : 'Shared lock'); const b = st.mode === 'heat' ? save.heat[def().belt] : save.best[def().belt]; text('goal', b ? `Best ${fmt(b)}` : !timed() ? '' : `Gold time ${fmt(def().pace[0] * (st.mode === 'heat' ? 3 : 1))}`) }
function setF(f) { st.F = clamp(f, 0, 8); $('ten').value = st.F }
function start(mode, keep) { if (view && st.mode) st.hold = st.hold && mode === 'belt' && !!st.shared; st.mode = mode; st.demo = null; text('demo', 'Show me'); st.cheat = false; st.clock = 0; st.run = false; st.heat = 0; st.since = 0; st.splits = []; st.count = timed() ? 3 : 0; for (const b of $('modes').children) if (b.dataset.v) b.setAttribute('aria-pressed', b.dataset.v === mode); $('demo').hidden = mode !== 'practice'; load(keep || !timed() ? st.seed : mode === 'belt' && st.shared ? st.shared.seed : fresh()) }
function demo() { if (st.demo) { stopDemo(); return } load(); st.demo = new Tour(lock, save.toured); save.toured = 1; st.cheat = true; st.clock = 0; st.run = false; text('demo', 'Take over') }
function stopDemo() { if (!st.demo) return; st.demo = null; st.cheat = false; st.clock = 0; st.run = false; text('demo', 'Show me'); load() }
/* Vibration, where the browser has it (Android; not iPhone). A new pattern cancels the last, so small ones never cut off big ones. */
const canBuzz = !!navigator.vibrate && matchMedia('(any-pointer:coarse)').matches, BUZZ = { touch: [28, 1], give: [32, 1], set: [65, 2], drop: [[40, 60, 40], 3], false: [[90, 50, 45], 3], over: [150, 3], open: [[60, 50, 60, 50, 240], 4] };   // ms: phone motors need about 25 to be felt, and length is the only strength control a page gets
save.vib ??= save.still ? 0 : 1; save.sens ??= 1;
let buzzEnd = 0, buzzRank = 0, pressed = -1;
function buzz(k) { if (!canBuzz || !save.vib || !navigator.userActivation?.hasBeenActive) return; const [q, rank] = BUZZ[k], p = [].concat(q).map((v, i) => i % 2 || save.vib < 2 ? v : Math.round(v * 1.8)), now = performance.now(); if (now < buzzEnd && rank <= buzzRank || rank === 1 && now < buzzEnd + 90) return; navigator.vibrate(p); buzzRank = rank; buzzEnd = now + p.reduce((a, b) => a + b, 0) }
function say(s, hold = 0) { if (st.sayT > 0 && !hold) return; st.sayT = hold; text('cap', s) }

/* What a coach at your shoulder would say. Closed locks get only what your hands and ears could tell you. */
function coach() {
  if (st.demo) return st.demo.cap;
  const P = lock.pins, F = st.F, w = s => P.findIndex(p => p.state === s), deg = lock.angle * 57.3, green = !save.learned;
  const more = touch ? 'slide the Tension bar right' : 'scroll up, press W or use the slider', less = touch ? 'Slide the Tension bar left' : 'Scroll down';
  if (F >= .15 && st.warn > 0 && lock.tight > .15) return `The ${TOOLS[st.tool].name} is too tall for this keyway, so it rubs and hides the feel. A lower hook, such as the Short or Steep Hook, will fit.`;
  if (closed()) return F < .15 ? `Add light tension: ${more}.` : st.caught ? 'The core jumped and stopped: a security pin has caught. Ease the tension and find the pin that pushes back.' : lock.pf > 4 ? 'That pin is very stiff.' : F > 3.5 ? `Heavy tension hides the feel. ${less}.` : 'Touch each pin in turn. Loose ones spring; the stiff one is next.';
  if (F < .15) return `Add light tension: ${more}.`;
  if (F > 5) return `Far too much tension: several pins jam and none will move. ${less} to 25–50 g.`;
  let i = w('overset'); if (i >= 0) return `Pin ${i + 1} is overset: lifted too far and trapped above the line. Lower the pick and ease the tension until it drops, or press Reset to start over.`;
  i = w('false'); if (i >= 0) return `False set: the core has caught in the narrow waist of pin ${i + 1}, a ${P[i].type} pin. Ease the tension and lift slowly so the core can turn back.`;
  const b = P.map((p, i) => [p.N, i]).filter(a => P[a[1]].state === 'binding').map(a => a[1] === st.tip ? [a[0] * 1.5 + .1, a[1]] : a).sort((a, b) => b[0] - a[0]); st.tip = b[0]?.[1];   // keep naming the same pin unless another is clearly tighter
  if (F > 3.5) return `${b.length > 1 ? `${b.length} pins are jammed together.` : 'That is more tension than you need.'} ${less} to 25–50 g.`;
  if (b.length) return green ? `Pin ${b[0][1] + 1} is binding: jammed by the turning force. Put the pick under it and lift until it clicks.` : `Pin ${b[0][1] + 1} is binding. Lift it until the core gives and it clicks.`;
  return lock.order.length ? 'Hold that tension. It keeps the set pins from falling back.' : 'Move the pick under the pins and lift gently.';
}
function finish() {
  st.done = true; st.run = false; const d = def(), name = d.belt;
  if (st.demo) { say('Open. Now you try: tap the lock to take over.', 3); st.reload = 3; return }
  const medal = (t, k) => t <= d.pace[0] * k ? 'Gold pace' : t <= d.pace[1] * k ? 'Silver pace' : t <= d.pace[2] * k ? 'Bronze pace' : '';
  if (st.mode === 'heat') { st.splits.push([st.clock - st.since, lock.oversets, lock.drops]); st.since = st.clock }
  if (st.mode === 'heat' && st.heat < 2) { st.reload = 1.6; say(`Lock ${st.heat + 1} open. Next lock coming up.`, 1.6); return }
  save.learned = 1; store();
  let head = `${st.mode === 'heat' ? 'Three locks' : 'Open'} in ${fmt(st.clock)}`, note = [];
  const shared = st.mode === 'belt' && st.shared;
  if (shared) { head = `Shared lock open in ${fmt(st.clock)}`; note.push(shared.t ? st.clock < shared.t ? `You beat ${fmt(shared.t)}.` : `${(st.clock - shared.t).toFixed(1)} s behind ${fmt(shared.t)}.` : '', 'Shared locks do not count towards belts.') }
  else if (timed()) { const k = st.mode === 'heat' ? 3 : 1, book = k === 3 ? save.heat : save.best, m = medal(st.clock, k); if (m) note.push(m + '.'); if (!book[name] || st.clock < book[name]) { if (book[name]) note.push(`New best, ${(book[name] - st.clock).toFixed(1)} s faster.`); book[name] = st.clock }
    if (k === 1 && !save.belts[name]) { save.belts[name] = 1; head = `${name} belt earned, ${fmt(st.clock)}` } store() }
  else note.push(st.mode === 'practice' ? 'Next, try it with the housing closed. Pin numbers still show where the pick is.' : 'Ready for the belt test: no pin numbers, and the clock runs.');
  const sum = i => st.mode === 'heat' ? st.splits.reduce((a, q) => a + q[i], 0) : i === 1 ? lock.oversets : lock.drops, ov = sum(1), dr = sum(2); $('share').hidden = st.mode === 'heat'; text('share', 'Share lock');
  text('rT', head); text('rS', `${ov} overset${ov === 1 ? '' : 's'}, ${dr} dropped pin${dr === 1 ? '' : 's'}, peak tension ${grams(st.maxF).toFixed(0)} g.`);
  let a = 0; const o = st.mode === 'heat' ? st.splits.map((q, i) => [`Lock ${i + 1}`, q[0]]) : lock.order.map(q => { const r = [`Pin ${q.i + 1}, ${lock.pins[q.i].type}`, q.at - a]; a = q.at; return r }), mx = Math.max(...o.map(q => q[1]), .1);
  $('rB').innerHTML = o.map(([i, t]) => `<div><span>${i}</span><i style="width:${(t / mx * 100).toFixed(1)}%"></i><output>${t.toFixed(1)} s</output></div>`).join('');
  text('rN', note.join(' ')); text('next', st.mode === 'practice' ? 'Try it closed' : st.mode === 'blind' ? 'Take belt test' : st.shared ? 'Take belt test' : st.li < 7 ? 'Next belt' : 'Race 3 locks'); text('again', st.mode === 'heat' ? 'Race again' : 'Pick it again'); $('result').hidden = false; goal();
}
function rack() { $('list').innerHTML = LOCKS.map((d, i) => `<button data-i="${i}" aria-pressed="${i === st.li}"><span class="belt" style="--c:${COLORS[d.belt]}"></span><span>${d.name}<small>${d.belt}, ${d.spec.length} pins. ${d.note}</small></span><em>${save.belts[d.belt] ? 'Earned' : ''}${save.best[d.belt] ? '<br>' + fmt(save.best[d.belt]) : ''}</em></button>`).join(''); $('rack').hidden = false; $('list').querySelector('[aria-pressed=true]').focus() }

/* ---------- input ---------- */
const canvas = $('view'), pts = new Map(), keys = {}; let gap = 0;
const ids = Object.keys(TOOLS), shape = t => `<svg viewBox="-8.6 -.5 10.4 5" aria-hidden="true"><path d="M${t.outline.map(([x, y]) => `${Math.max(x, -9).toFixed(2)} ${(-y).toFixed(2)}`).join('L')}Z"/></svg>`;
$('tools').insertAdjacentHTML('beforeend', `<button id="hooks" aria-haspopup="true" aria-expanded="false" aria-controls="hookMenu"></button>` + ids.filter(k => !TOOLS[k].hook).map(k => `<button data-v="${k}">${TOOLS[k].name}</button>`).join(''));
$('hookList').innerHTML = ids.filter(k => TOOLS[k].hook).map(k => `<button data-v="${k}">${shape(TOOLS[k])}<span>${TOOLS[k].name}<small>${TOOLS[k].note}</small></span></button>`).join('');
function setTool(v) { if (!TOOLS[v]) v = 'short'; st.tool = v; st.warn = 7; if (TOOLS[v].hook) st.hook = v; $('hooks').innerHTML = `<span>${TOOLS[st.hook].name}</span><i aria-hidden="true"></i>`; $('hooks').setAttribute('aria-label', `Hooks, ${TOOLS[st.hook].name}`); $('hooks').setAttribute('data-on', !!TOOLS[v].hook);
  for (const b of document.querySelectorAll('#tools [data-v],#hookList [data-v]')) b.setAttribute('aria-pressed', b.dataset.v === v) }
function placeMenu() { const m = $('hookMenu'), r = $('hooks').getBoundingClientRect(); m.style.bottom = `${innerHeight - r.top + 8}px`; m.style.maxHeight = `${r.top - 20}px`; if (sidebar()) { m.style.bottom = '8px'; m.style.maxHeight = `${innerHeight - 16}px`; m.style.left = '12px'; return } m.style.left = `${clamp(r.left, 12, innerWidth - m.offsetWidth - 12)}px` }
function hookMenu(open, focus) { const m = $('hookMenu'), b = $('hooks'); if (m.hidden === !open) return; m.hidden = !open; b.setAttribute('aria-expanded', open); if (!open) { if (focus) b.focus(); return }
  for (const e of $('hookList').children) { const t = TOOLS[e.dataset.v]; e.querySelector('small').textContent = snug(e.dataset.v, lock.kb) > .15 ? 'Too tall for this lock: it will rub' : t.note }
  placeMenu(); $('hookList').querySelector(`[data-v=${st.hook}]`).focus() }
$('hooks').onclick = () => hookMenu($('hookMenu').hidden); $('hookList').onclick = e => { const b = e.target.closest('button'); if (b) { setTool(b.dataset.v); hookMenu(false, !e.detail) } };
addEventListener('pointerdown', e => { if (!e.target.closest('#hookMenu,#hooks')) hookMenu(false) }, true); addEventListener('resize', () => $('hookMenu').hidden || placeMenu());
$('tools').onclick = e => { const v = e.target.dataset.v; if (v) setTool(v) };
$('modes').onclick = e => e.target.dataset.v && start(e.target.dataset.v);
$('ten').oninput = e => { const f = +e.target.value; if (st.demo) stopDemo(); setF(f) };
// a mouse or finger press must not leave the keyboard stuck on the control it touched
addEventListener('click', e => { if (e.detail && !e.target.closest('#rack,#hookMenu,#locks,#hooks,#tune,#feelBtn')) document.activeElement?.blur() }); $('ten').addEventListener('pointerup', () => $('ten').blur());
$('share').onclick = async () => { const u = `${SITE}?lock=${st.li + 1}&pins=${st.seed}${st.mode === 'belt' && st.clock ? `&t=${st.clock.toFixed(1)}` : ''}`; try { if (touch && navigator.share) await navigator.share({ title: 'LockSim', text: `Can you open this ${def().belt.toLowerCase()} belt lock faster?`, url: u }); else { await navigator.clipboard.writeText(u); text('share', 'Link copied') } } catch (e) { if (e.name !== 'AbortError') { $('rN').textContent = u; $('rN').style.userSelect = 'text' } } };
$('demo').onclick = demo; $('repin').onclick = () => { st.shared = null; st.seed = fresh(); start(st.mode, true) };
$('locks').onclick = rack; $('close').onclick = () => { $('rack').hidden = true; $('locks').focus() };
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.shared = null; st.li = +b.dataset.i; save.li = st.li; store(); st.seed = 1; $('rack').hidden = true; text('demo', 'Show me'); start(st.mode) };
$('again').onclick = $('reset').onclick = () => start(st.mode); $('next').onclick = () => { if (st.expired) start('practice'); else if (st.mode === 'practice') start('blind'); else if (st.mode === 'blind') start('belt'); else if (st.shared) { st.shared = null; start('belt') } else if (st.li < 7) { st.li++; save.li = st.li; store(); st.seed = 1; start(st.mode) } else start('heat') };
$('snd').onclick = () => { st.muted = !st.muted; $('snd').setAttribute('aria-pressed', !st.muted); snd.wake(); snd.mute(st.muted) };
/* Feel: how far the pick moves per finger stroke, how hard the phone buzzes, and what the chart means */
const coarse = matchMedia('(any-pointer:coarse)').matches; $('sensRow').hidden = !coarse; $('vibRow').hidden = !canBuzz; $('noVib').hidden = !coarse || !!navigator.vibrate;
function tune(open, focus) { const m = $('tune'); if (m.hidden === !open) return; m.hidden = !open; $('feelBtn').setAttribute('aria-expanded', open); if (open) $('tuneX').focus(); else if (focus) $('feelBtn').focus() }
function showTune() { $('sens').value = save.sens; text('sensO', `${Math.round(save.sens * 100)}%`); for (const b of $('vib').children) if (b.dataset.v) b.setAttribute('aria-pressed', +b.dataset.v === save.vib) } showTune();
$('feelBtn').onclick = () => tune($('tune').hidden); $('tuneX').onclick = () => tune(false, true); $('sens').oninput = e => { save.sens = +e.target.value; store(); showTune() };
$('vib').onclick = e => { const v = e.target.dataset.v; if (!v) return; save.vib = +v; store(); showTune(); if (save.vib) { buzzEnd = 0; buzz('set') } else navigator.vibrate(0) };
addEventListener('pointerdown', e => { if (!e.target.closest('#tune,#feelBtn')) tune(false) }, true);
addEventListener('pointerdown', () => snd.wake(), true); addEventListener('keydown', () => snd.wake(), true);
canvas.oncontextmenu = e => e.preventDefault();
canvas.onpointerdown = e => { if (st.demo) stopDemo(); pts.set(e.pointerId, [e.clientX, e.clientY, e.button]); canvas.setPointerCapture(e.pointerId); gap = 0 };
canvas.onpointerup = canvas.onpointercancel = e => { pts.delete(e.pointerId); gap = 0 };
canvas.onpointermove = e => { const p = pts.get(e.pointerId), dx = p ? e.clientX - p[0] : 0, dy = p ? e.clientY - p[1] : 0; if (p) { p[0] = e.clientX; p[1] = e.clientY }
  if (p && (p[2] === 2 || e.shiftKey || pts.size === 2)) { const k = pts.size === 2 ? .5 : 1; view.user.az = clamp(view.user.az - dx * .006 * k, -1.2, 1.2); view.user.el = clamp(view.user.el + dy * .005 * k, -.3, 1.1);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) view.user.z = clamp(view.user.z * gap / d, .4, 1.6); gap = d } return }
  if (st.demo || !view) return;
  if (e.pointerType === 'mouse') { const q = view.at(e.clientX, e.clientY); if (q) { st.tx = q.x; st.ty = q.y } } else if (p) { const m = view.mm / save.sens; st.tx += dx / m * .75; st.ty -= dy / m * .4 }   // lifting is geared down most: a pin's whole travel is about 2 mm
  st.tx = clamp(st.tx, -5, lock.len); st.ty = clamp(st.ty, -3, 5.2) };
canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.shiftKey) { view.user.z = clamp(view.user.z * Math.exp((e.deltaY || e.deltaX) * .001), .4, 1.6); return } if (st.demo) stopDemo(); setF(st.F - Math.sign(e.deltaY) * Math.min(.6, Math.abs(e.deltaY) * .0016)) }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape') { $('rack').hidden = true; hookMenu(false, true); tune(false, true) } if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('#rack,#hookMenu,#tune')) return; const k = e.key.toLowerCase(), on = e.target; if (k === ' ' && on.matches?.('button') || k.startsWith('arrow') && on === $('ten')) return; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 's', ' '].includes(k)) { e.preventDefault(); if (st.demo) stopDemo(); keys[k] = 1; if (k === ' ') setF(0) } });
addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k] });

/* ---------- loop ---------- */
const WORD = { rest: '', binding: 'Binding', false: 'False set', set: 'Set', overset: 'Overset' }; let pads = [90, 200];
function tick(dt) {
  st.sayT -= dt; if (st.F >= .15 && !st.demo) st.warn -= dt;
  if (st.reload > 0 && (st.reload -= dt) <= 0) { st.reload = 0; if (st.demo) { load(); st.demo = new Tour(lock, 1) } else if (st.mode === 'heat') { st.heat++; load(fresh()); st.run = true } }
  if (st.hold) { st.count = 3; $('count').hidden = true; text('cap', `Shared ${def().belt.toLowerCase()} belt lock. Tap the lock or press any key to start the clock.`) }
  else if (st.count > 0) { st.count -= dt; $('count').hidden = st.count <= 0; text('count', String(Math.ceil(st.count))); if (st.count <= 0) st.run = true; setF(0) }
  if (keys.w) setF(st.F + dt * 2.2); if (keys.s) setF(st.F - dt * 2.2); st.tx = clamp(st.tx + ((keys.arrowright || 0) - (keys.arrowleft || 0)) * dt * 7, -5, lock.len); st.ty = clamp(st.ty + ((keys.arrowup || 0) - (keys.arrowdown || 0)) * dt * 3, -3, 5.2);
  let F = st.F, x = st.tx, y = st.ty; if (st.demo && !st.done) { [F, x, y] = st.demo.step(dt); setF(F) }
  if (lock.open) { x = -4; y = -2.2 } if (st.count > 0) { F = 0; x = -4; y = -2.2 }
  if (!timed() && !st.run && !st.done && F > .15) st.run = true; if (st.run) { st.clock += dt; st.maxF = Math.max(st.maxF, F) }
  if (st.run && timed() && st.clock - st.since > LIMIT) { st.run = false; st.done = st.expired = true; st.sayT = 0; snd.rub(0); setF(0); text('cap', ''); text('rT', 'Time is up'); text('rS', 'The ten-minute limit for one lock has passed.'); $('rB').innerHTML = ''; text('rN', 'Practise this one with the cutaway, then come back.'); text('again', 'Try again'); text('next', 'Practise it'); $('share').hidden = true; $('result').hidden = false }
  if (st.expired) return;   // pens down: nothing after the limit counts
  if (!st.run) lock.time = 0;   // pin times share the visible clock
  lock.step(dt, F, x, y, st.tool);
  snd.rub(lock.slide * lock.pf * .5 + (lock.pf > .3 ? Math.abs(lock.ds) * 3 : 0));
  if (Math.abs(lock.ds) > .012 && !lock.open) { snd.play('tick', clamp(Math.abs(lock.ds) * 12, .1, 1)); buzz('give') }
  const stiff = lock.pf > STIFF ? lock.pins.findIndex(p => p.pick > .5 && (p.state === 'binding' || p.state === 'false')) : lock.pf < .3 ? -1 : pressed; if (stiff >= 0 && stiff !== pressed) buzz('touch'); pressed = stiff;  // the pick meets a pin that is binding
  for (const e of lock.take()) { const pan = e.i == null ? 0 : e.i / lock.pins.length * .8 - .4;
    if (e.t === 'open') { snd.play('open'); buzz('open'); finish() } else if (!lock.open) { snd.play(e.t, e.t === 'set' ? 1 : .8, pan); if (BUZZ[e.t]) buzz(e.t); if (e.t === 'set' && hist.length) hist.at(-1)[2] = 1; if (e.t === 'set' && closed()) say('Click. Something set.', 1.4); if (e.t === 'drop' && closed()) say('Something dropped.', 1.4) } }
  hist.push([lock.pf, lock.angle, 0]); if (hist.length > 360) hist.shift();
  // a security pin lets the core jump; a plain set only nudges it
  const ago = hist[Math.max(0, hist.length - 16)][1]; if (!st.caught && lock.angle - ago > .04 && lock.angle - (hist.at(-6)?.[1] ?? 0) < .01 && !lock.open) { st.caught = true; snd.play('false'); buzz('false') } if (lock.angle < .035) st.caught = false;
  if (!st.done && !st.hold) say(coach());
  else if (st.done && st.sayT <= 0) text('cap', st.demo ? 'Open. Now you try: tap the lock to take over.' : lock.open ? 'Open. The plug turns under the driver pins, which stay in the housing.' : '');
}
function hud(dt) {
  text('time', fmt(st.clock)); text('tenO', `${grams(st.F).toFixed(0)} g`); text('prO', `${(lock.pf * 102).toFixed(0)} g`); $('prB').style.transform = `scaleX(${clamp(lock.pf / 8, 0, 1)})`;
  const deg = lock.open ? 90 : lock.angle * 57.3; text('coO', lock.open ? 'Open' : deg.toFixed(1) + '°'); $('coB').style.transform = `scaleX(${clamp(deg / 8, 0, 1)})`;
  const open = !closed(), show = (open || st.mode === 'blind') && !lock.open; $('tags').hidden = !show;
  if (show) lock.pins.forEach((p, i) => { const e = $('tags').children[i], [x, y] = view.project(p.x, open ? -9.6 : 21, 0), c = open ? p.state : Math.abs(lock.px - p.x) < 1.4 ? 'near' : ''; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (e.className !== c) { e.className = c; e.lastChild.textContent = WORD[c] || '' } });
  const fl = charted(); $('feel').hidden = !fl; if (fl) feel();
  const teach = teaching(); $('parts').hidden = !teach; if (teach) { const n = lock.pins.at(-1), at = [[n.x + 1, 14.5], [n.x + 1.5, n.d + 2.8], [n.x + 1.5, n.k + 2], [lock.len - .5, -4.2]], [ex] = view.project(lock.len + 1, 6, 0);
    at.forEach(([x, y], i) => { const e = $('parts').children[i], [px, py] = view.project(x, y, 1), lead = Math.max(6, ex - px), over = Math.max(0, px + lead + 6 + PARTW[i] + 8 - innerWidth + sidebar()); e.firstChild.style.width = `${Math.max(4, lead - over).toFixed(0)}px`; e.style.transform = `translate(${px.toFixed(1)}px,${(py - 8).toFixed(1)}px)` });
    for (const [i, x, y, z, end] of [[4, lock.px - 9, lock.py - TOOLS[st.tool].h + 1.5, 0, 0], [5, -1.4, 6.35, 1, 1], [6, -5.2, -6.6, 9, 1]]) { const [px, py] = view.project(x, y, z); $('parts').children[i].style.transform = `translate(${Math.max(8, px - (end ? PARTW[i] + 6 : 0)).toFixed(1)}px,${(py - 8).toFixed(1)}px)` } }
}
const charted = () => !st.done && !st.expired;
const STIFF = .5, level = f => Math.sqrt(clamp(f / 6, 0, 1));   // a square-root scale, so a spring's faint push shows beside a jammed pin's
function feel() { const c = $('feel').firstChild, w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const L = 70, X = i => w - (hist.length - i) * (w - L) / 360, H = h - 12;
  g.strokeStyle = '#f4f1e888'; g.beginPath(); hist.forEach((q, i) => { if (q[2]) { g.moveTo(X(i), 2); g.lineTo(X(i), H) } }); g.stroke();
  const Y = v => H - 2 - clamp(v, 0, 1) * (H - 6), sy = Y(level(STIFF)); g.fillStyle = '#f0bd5b1c'; g.fillRect(0, 0, w, sy); g.fillStyle = '#a9c0c8'; g.font = '600 11px Barlow,sans-serif'; g.textBaseline = 'middle'; g.fillText('Stiff pin', 6, sy / 2 + 1); g.fillText('Springy pin', 6, (sy + H) / 2);
  for (const [k, f, col] of [[1, v => v / .14, '#8fe0d2'], [0, level, '#f0bd5b']]) { g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); hist.forEach((q, i) => g.lineTo(X(i), Y(f(q[k])))); g.stroke() }
  g.fillStyle = '#2a4b58'; for (let m = 0; m < lock.len; m += 5) g.fillRect(6 + m / lock.len * (w - 12), h - 9, 1.5, 7); g.fillStyle = '#f0bd5b'; g.fillRect(4 + clamp(lock.px / lock.len, 0, 1) * (w - 12), h - 10, 4, 9);
  $('feel').querySelector('span').textContent = `Depth ${Math.max(0, lock.px).toFixed(1)} mm` }
const PARTS = ['Spring', 'Driver pin', 'Key pin', 'Core', 'Pick', 'Shear line', 'Tension wrench'], PARTW = []; $('parts').innerHTML = PARTS.map((p, i) => `<span>${i < 4 ? '<i></i>' : ''}<b>${p}</b></span>`).join('');
const teaching = () => st.mode === 'practice' && !lock.open && (!!st.demo || !save.learned), sidebar = () => innerHeight <= 460 && innerWidth > innerHeight ? 330 : 0;
function boot(d) {
  Object.assign(st, { li: clamp(d.li ?? save.li ?? (Object.keys(save.belts).length ? 2 : 0), 0, 7), seed: d.seed ?? 1 }); setTool(d.tool);
  view = createScene(canvas); let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0, last = performance.now();
  const fit = () => { view.fit(innerWidth, innerHeight, dpr); pads = [document.querySelector('header').offsetHeight - 24, sidebar() ? 30 : document.querySelector('footer').offsetHeight - (innerWidth < 720 ? 0 : 20)]; const h = $('parts').hidden; $('parts').hidden = false; [...$('parts').children].forEach((e, i) => PARTW[i] = e.lastChild.offsetWidth); $('parts').hidden = h }; fit(); addEventListener('resize', fit); document.fonts?.ready.then(fit);
  const q = new URLSearchParams(location.search), ql = +q.get('lock'), qp = +q.get('pins'), qt = +q.get('t');
  if (Number.isInteger(ql) && ql >= 1 && ql <= 8 && Number.isInteger(qp) && qp > 0 && qp <= 1e7) { st.shared = { seed: qp, t: qt > 0 && qt < 3600 ? qt : 0 }; st.li = ql - 1; st.hold = true; const go = e => { if (e.type === 'keydown' || e.target === canvas) { st.hold = false; removeEventListener('pointerdown', go); removeEventListener('keydown', go) } }; addEventListener('pointerdown', go); addEventListener('keydown', go) }
  start(st.shared ? 'belt' : 'practice', !st.shared); fit(); if (!st.shared && d.li == null && !matchMedia('(prefers-reduced-motion:reduce)').matches) demo(); $('load').remove();
  const frame = dt => { tick(dt); view.draw(dt, { lock, tool: st.tool, F: st.F, blind: closed(), padTop: pads[0] + (charted() ? sidebar() ? 50 : innerWidth < 720 ? 84 : 0 : 0), padBottom: pads[1], teach: teaching(), fitRight: sidebar(), padRight: !$('result').hidden && innerWidth > 900 ? 380 : 0 }); hud(dt); offerInstall(dt) };
  const loop = now => { const raw = (now - last) / 1000, dt = clamp(raw, .001, .05); last = now; if (st.run && timed() && raw > dt) { st.clock += raw - dt; lock.time += raw - dt }   // hiding the tab does not stop a test clock
    frame(dt); slow = raw > .034 && raw < .3 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40 && dpr > .8) { dpr = Math.max(.75, dpr * .8); slow = 0; fit() } requestAnimationFrame(loop) }; requestAnimationFrame(loop);
  self.sim = { st, frame, get lock() { return lock }, view, start, demo };
}
/* One offer, ever, to add the game to a phone's home screen. Android hands us its own prompt; iPhone only allows instructions. */
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; let askInstall = null, played = 0;
addEventListener('beforeinstallprompt', e => { if (touch) { e.preventDefault(); askInstall = e } });
addEventListener('appinstalled', () => { save.asked = 1; store(); $('install').hidden = true });
function offerInstall(dt) { if (save.asked || !touch || self !== top || navigator.standalone || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || !(askInstall || iOS)) return;
  if (!st.demo) played += dt; const quiet = !st.demo && !timed() && $('rack').hidden && $('hookMenu').hidden && $('tune').hidden && !pts.size; if (!quiet || !(lock.open && st.done && played > 3 || played > 60 && st.F < .15)) return;
  save.asked = 1; store(); if (!askInstall) { text('inHow', 'Tap the Share button in your browser, then “Add to Home Screen”.'); $('inYes').hidden = true; text('inNo', 'Got it') } $('install').hidden = false }
$('inNo').onclick = () => { $('install').hidden = true };
$('inYes').onclick = async () => { $('install').hidden = true; const p = askInstall; askInstall = null; await p?.prompt() };
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ li: st.li, seed: st.seed, tool: st.tool })); hot?.ready ? hot.ready(d => boot(d || {})) : boot(hot?.data ?? {});
