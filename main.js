import { Lock, LOCKS, TOOLS, Picker, grams } from './sim.js';
import { createScene } from './scene.js';
import * as snd from './audio.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const COLORS = { White: '#f2efe6', Yellow: '#f2cd3c', Orange: '#ee7f2b', Green: '#3f9a59', Blue: '#2f74d0', Purple: '#8650b8', Brown: '#7d4f2e', Black: '#15181a' };
const KEY = 'locksport-v1', save = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } })(); save.best ||= {}; save.belts ||= {}; save.heat ||= {};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { } };
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, LIMIT = 600;
const st = { li: 2, seed: 1, tool: 'hook', F: 0, tx: -3, ty: -2.2, mode: 'practice', clock: 0, run: false, count: 0, demo: null, done: false, heat: 0, said: '', sayT: 0, maxF: 0, muted: false, cheat: false };
let lock, view, seenFalse = false;
const fresh = () => 1 + Math.floor(Math.random() * 1e6), def = () => LOCKS[st.li], closed = () => st.mode !== 'practice' && !st.done;
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v };

function load(seed = st.seed) { st.seed = seed; lock = new Lock(def(), seed); st.done = false; st.maxF = 0; seenFalse = false; setF(0); $('result').hidden = true;
  text('name', def().name); text('sub', st.mode === 'heat' ? `Lock ${st.heat + 1} of 3, ${def().belt.toLowerCase()} belt, ${lock.pins.length} pins` : `${def().belt} belt, ${lock.pins.length} pins. ${def().note}`);
  $('tags').innerHTML = lock.pins.map((_, i) => `<span><b>${i + 1}</b><u style="text-decoration:none"></u></span>`).join(''); goal() }
function goal() { const b = st.mode === 'heat' ? save.heat[def().belt] : save.best[def().belt]; text('goal', b ? `Best ${fmt(b)}` : st.mode === 'practice' ? '' : `Gold ${fmt(def().pace[0] * (st.mode === 'heat' ? 3 : 1))}`) }
function setF(f) { st.F = clamp(f, 0, 8); $('ten').value = st.F }
function start(mode, keep) { st.mode = mode; st.demo = null; text('demo', 'Show me'); st.cheat = false; st.clock = 0; st.run = false; st.heat = 0; st.count = mode === 'practice' ? 0 : 3; for (const b of $('modes').children) if (b.dataset.v) b.setAttribute('aria-pressed', b.dataset.v === mode); $('demo').hidden = mode !== 'practice'; load(keep ? st.seed : mode === 'practice' ? st.seed : fresh()) }
function demo() { if (st.demo) { stopDemo(); return } load(); st.demo = new Picker(lock, 2, 2.6); st.cheat = true; st.clock = 0; st.run = false; text('demo', 'Take over') }
function stopDemo() { if (!st.demo) return; st.demo = null; st.cheat = false; st.clock = 0; text('demo', 'Show me'); load() }
function say(s, hold = 0) { if (st.sayT > 0 && !hold) return; st.sayT = hold; text('cap', s) }

/* What a coach at your shoulder would say. Closed locks get only what your hands and ears could tell you. */
function coach() {
  const P = lock.pins, F = st.F, w = s => P.findIndex(p => p.state === s), deg = lock.angle * 57.3;
  if (st.demo) { const i = st.demo.i, p = P[i]; return p && p.state === 'false' ? `Demonstration: pin ${i + 1} is a ${p.type}. Tension is eased so the core can turn back as it lifts.` : 'Demonstration. Tap the lock to take over.' }
  if (closed()) return deg > 2.2 ? 'The core has turned a little and stopped.' : F < .15 ? 'Add light tension, then feel for the stiff pin.' : lock.pf > 4 ? 'That pin is very stiff.' : '';
  if (F < .15) return 'Add light tension: scroll up, press W, or use the slider.';
  if (F > 5) return 'That is a lot of tension. Several pins bind at once and none will move. Ease off to 25–50 g.';
  let i = w('overset'); if (i >= 0) return `Pin ${i + 1} is overset: its key pin now blocks the core. Ease tension until it drops, then lift more gently.`;
  i = w('false'); if (i >= 0) return `False set. The core has caught in the waist of pin ${i + 1}, a ${P[i].type} pin. Ease tension and lift slowly so the core can turn back.`;
  const b = P.map((p, i) => [p.N, i]).filter(a => P[a[1]].state === 'binding').sort((a, b) => b[0] - a[0]);
  if (b.length > 2 && F > 3.5) return `${b.length} pins are binding together. Ease the tension so one binds first.`;
  if (b.length) return `Pin ${b[0][1] + 1} is binding. Lift it until the core gives and it clicks.`;
  return lock.order.length ? 'Hold that tension. The set pins are resting on the ledge it makes.' : 'Move the pick under the pins and lift gently.';
}
function finish() {
  st.done = true; st.run = false; const d = def(), name = d.belt;
  if (st.demo) { say('Open. Now you try: tap the lock to take over.', 3); st.reload = 3; return }
  const medal = (t, k) => t <= d.pace[0] * k ? 'Gold pace' : t <= d.pace[1] * k ? 'Silver pace' : t <= d.pace[2] * k ? 'Bronze pace' : '';
  if (st.mode === 'heat' && st.heat < 2) { st.reload = 1.6; say(`Lock ${st.heat + 1} open. Next lock coming up.`, 1.6); return }
  let head = `${st.mode === 'heat' ? 'Three locks' : 'Open'} in ${fmt(st.clock)}`, note = [];
  if (st.mode !== 'practice') { const k = st.mode === 'heat' ? 3 : 1, book = k === 3 ? save.heat : save.best, m = medal(st.clock, k); if (m) note.push(m + '.'); if (!book[name] || st.clock < book[name]) { if (book[name]) note.push(`New best, ${(book[name] - st.clock).toFixed(1)} s faster.`); book[name] = st.clock }
    if (k === 1 && !save.belts[name]) { save.belts[name] = 1; head = `${name} belt earned, ${fmt(st.clock)}` } store() }
  else note.push('Ready for a belt test? The housing closes and the clock runs.');
  text('rT', head); text('rS', `${st.mode === 'heat' ? 'Last lock: ' : ''}${lock.oversets} overset${lock.oversets === 1 ? '' : 's'}, ${lock.drops} dropped pin${lock.drops === 1 ? '' : 's'}, peak tension ${grams(st.maxF).toFixed(0)} g.`);
  let a = 0; const o = lock.order.map(q => { const r = [q.i, q.at - a]; a = q.at; return r }), mx = Math.max(...o.map(q => q[1]), .1);
  $('rB').innerHTML = o.map(([i, t]) => `<div><span>Pin ${i + 1}, ${lock.pins[i].type}</span><i style="width:${(t / mx * 100).toFixed(1)}%"></i><output>${t.toFixed(1)} s</output></div>`).join('');
  text('rN', note.join(' ')); text('next', st.mode === 'practice' ? 'Take belt test' : st.li < 7 ? 'Next belt' : 'Race 3 locks'); text('again', st.mode === 'heat' ? 'Race again' : 'Pick it again'); $('result').hidden = false; goal();
}
function rack() { $('list').innerHTML = LOCKS.map((d, i) => `<button data-i="${i}" aria-pressed="${i === st.li}"><span class="belt" style="--c:${COLORS[d.belt]}"></span><span>${d.name}<small>${d.belt}, ${d.spec.length} pins. ${d.note}</small></span><em>${save.belts[d.belt] ? 'Earned' : ''}${save.best[d.belt] ? '<br>' + fmt(save.best[d.belt]) : ''}</em></button>`).join(''); $('rack').hidden = false; $('list').querySelector('[aria-pressed=true]').focus() }

/* ---------- input ---------- */
const canvas = $('view'), pts = new Map(), keys = {}; let gap = 0;
$('tools').insertAdjacentHTML('beforeend', Object.entries(TOOLS).map(([k, t]) => `<button data-v="${k}" aria-pressed="${k === st.tool}">${t.name}</button>`).join(''));
$('tools').onclick = e => { const v = e.target.dataset.v; if (!v) return; st.tool = v; for (const b of $('tools').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === v) };
$('modes').onclick = e => e.target.dataset.v && start(e.target.dataset.v);
$('ten').oninput = e => { if (st.demo) stopDemo(); setF(+e.target.value) };
$('demo').onclick = demo; $('repin').onclick = () => { st.seed = fresh(); start(st.mode, true) };
$('locks').onclick = rack; $('close').onclick = () => { $('rack').hidden = true; $('locks').focus() };
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.li = +b.dataset.i; st.seed = 1; $('rack').hidden = true; text('demo', 'Show me'); start(st.mode) };
$('again').onclick = () => start(st.mode); $('next').onclick = () => { if (st.mode === 'practice') start('belt'); else if (st.li < 7) { st.li++; st.seed = 1; start(st.mode) } else start('heat') };
$('snd').onclick = () => { st.muted = !st.muted; $('snd').setAttribute('aria-pressed', !st.muted); snd.wake(); snd.mute(st.muted) };
addEventListener('pointerdown', () => snd.wake(), true); addEventListener('keydown', () => snd.wake(), true);
canvas.oncontextmenu = e => e.preventDefault();
canvas.onpointerdown = e => { if (st.demo) stopDemo(); pts.set(e.pointerId, [e.clientX, e.clientY, e.button]); canvas.setPointerCapture(e.pointerId); gap = 0 };
canvas.onpointerup = canvas.onpointercancel = e => { pts.delete(e.pointerId); gap = 0 };
canvas.onpointermove = e => { const p = pts.get(e.pointerId), dx = p ? e.clientX - p[0] : 0, dy = p ? e.clientY - p[1] : 0; if (p) { p[0] = e.clientX; p[1] = e.clientY }
  if (p && (p[2] === 2 || e.shiftKey || pts.size === 2)) { const k = pts.size === 2 ? .5 : 1; view.user.az = clamp(view.user.az - dx * .006 * k, -1.2, 1.2); view.user.el = clamp(view.user.el + dy * .005 * k, -.3, 1.1);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) view.user.z = clamp(view.user.z * gap / d, .4, 1.6); gap = d } return }
  if (st.demo || !view) return;
  if (e.pointerType === 'mouse') { const q = view.at(e.clientX, e.clientY); if (q) { st.tx = q.x; st.ty = q.y } } else if (p) { const m = view.mm; st.tx += dx / m; st.ty -= dy / m * .8 }
  st.tx = clamp(st.tx, -5, lock.len); st.ty = clamp(st.ty, -3, 5.2) };
canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.shiftKey) { view.user.z = clamp(view.user.z * Math.exp((e.deltaY || e.deltaX) * .001), .4, 1.6); return } if (st.demo) stopDemo(); setF(st.F - Math.sign(e.deltaY) * Math.min(.6, Math.abs(e.deltaY) * .0016)) }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape') $('rack').hidden = true; if (e.target.matches('button,input')) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 's', ' '].includes(k)) { e.preventDefault(); if (st.demo) stopDemo(); keys[k] = 1; if (k === ' ') setF(0) } });
addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k] });

/* ---------- loop ---------- */
const WORD = { rest: '', binding: 'Binding', false: 'False set', set: 'Set', overset: 'Overset' }; let pads = [90, 200];
function tick(dt) {
  st.sayT -= dt;
  if (st.reload > 0 && (st.reload -= dt) <= 0) { st.reload = 0; if (st.demo) { load(); st.demo = new Picker(lock, 2, 2.6) } else if (st.mode === 'heat') { st.heat++; load(fresh()); st.run = true } }
  if (st.count > 0) { st.count -= dt; $('count').hidden = st.count <= 0; text('count', String(Math.ceil(st.count))); if (st.count <= 0) st.run = true; setF(0) }
  if (keys.w) setF(st.F + dt * 2.2); if (keys.s) setF(st.F - dt * 2.2); st.tx = clamp(st.tx + ((keys.arrowright || 0) - (keys.arrowleft || 0)) * dt * 7, -5, lock.len); st.ty = clamp(st.ty + ((keys.arrowup || 0) - (keys.arrowdown || 0)) * dt * 3, -3, 5.2);
  let F = st.F, x = st.tx, y = st.ty; if (st.demo && !st.done) { [F, x, y] = st.demo.step(dt); setF(F) }
  if (lock.open) { x = -4; y = -2.2 } if (st.count > 0) { F = 0; x = -4; y = -2.2 }
  if (st.mode === 'practice' && !st.run && !st.done && F > .15) st.run = true; if (st.run) { st.clock += dt; st.maxF = Math.max(st.maxF, F) }
  if (st.run && st.mode !== 'practice' && st.clock > LIMIT) { st.run = false; st.done = true; text('rT', 'Time is up'); text('rS', 'The ten-minute limit has passed.'); $('rB').innerHTML = ''; text('rN', 'Practise this one with the cutaway, then come back.'); text('again', 'Try again'); $('result').hidden = false }
  lock.step(dt, F, x, y, st.tool);
  snd.rub(lock.slide * lock.pf * .5 + (lock.pf > .3 ? Math.abs(lock.ds) * 3 : 0));
  if (Math.abs(lock.ds) > .012 && !lock.open) snd.play('tick', clamp(Math.abs(lock.ds) * 12, .1, 1));
  for (const e of lock.take()) { const pan = e.i == null ? 0 : e.i / lock.pins.length * .8 - .4;
    if (e.t === 'open') { snd.play('open'); finish() } else if (!lock.open) { snd.play(e.t, e.t === 'set' ? 1 : .8, pan); if (e.t === 'set') { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12); if (closed()) say('Click.', .7) } if (e.t === 'drop' && closed()) say('Something dropped.', .9) } }
  const f = lock.angle > .04; if (f && !seenFalse && !lock.open) snd.play('false'); seenFalse = f;
  if (!st.done) say(coach());
  else if (st.sayT <= 0) text('cap', st.demo ? 'Open. Now you try: tap the lock to take over.' : lock.open ? 'Open. The plug turns under the driver pins, which stay in the housing.' : '');
}
function hud(dt) {
  text('time', fmt(st.clock)); text('tenO', `${grams(st.F).toFixed(0)} g`); text('prO', `${(lock.pf * 102).toFixed(0)} g`); $('prB').style.transform = `scaleX(${clamp(lock.pf / 8, 0, 1)})`;
  const deg = lock.open ? 90 : lock.angle * 57.3; text('coO', lock.open ? 'Open' : deg.toFixed(1) + '°'); $('coB').style.transform = `scaleX(${clamp(deg / 8, 0, 1)})`;
  const show = !closed() && !lock.open; $('tags').hidden = !show; if (show) lock.pins.forEach((p, i) => { const e = $('tags').children[i], [x, y] = view.project(p.x, -9.6, 0); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (e.className !== p.state) { e.className = p.state; e.lastChild.textContent = WORD[p.state] } });
}
function boot(d) {
  Object.assign(st, { li: d.li ?? 2, seed: d.seed ?? 1, tool: d.tool ?? 'hook' }); for (const b of $('tools').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === st.tool);
  view = createScene(canvas); let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0, last = performance.now();
  const fit = () => { view.fit(innerWidth, innerHeight, dpr); pads = [document.querySelector('header').offsetHeight - 24, document.querySelector('footer').offsetHeight - 20] }; fit(); addEventListener('resize', fit); document.fonts?.ready.then(fit);
  start('practice', true); fit(); if (d.li == null && !matchMedia('(prefers-reduced-motion:reduce)').matches) demo(); $('load').remove();
  const frame = dt => { tick(dt); view.draw(dt, { lock, tool: st.tool, F: st.F, blind: closed(), padTop: pads[0], padBottom: pads[1], padRight: !$('result').hidden && innerWidth > 900 ? 380 : 0 }); hud(dt) };
  const loop = now => { const raw = (now - last) / 1000, dt = clamp(raw, .001, .05); last = now; frame(dt); slow = raw > .034 && raw < .3 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40 && dpr > .8) { dpr = Math.max(.75, dpr * .8); slow = 0; fit() } requestAnimationFrame(loop) }; requestAnimationFrame(loop);
  self.sim = { st, frame, get lock() { return lock }, view, start, demo };
}
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ li: st.li, seed: st.seed, tool: st.tool })); hot?.ready ? hot.ready(d => boot(d || {})) : boot(hot?.data ?? {});
