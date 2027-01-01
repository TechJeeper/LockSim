/* Every sound is synthesised: short bursts of ringing metal modes, plus a scrape loop for steel on brass. */
let ctx, out, scrape, bufs = {};
const V = { set: [[2850, 4620, 7150, 9900], .022, .9], tap: [[3900, 6100, 8800], .012, .3], tick: [[5200, 7800], .008, .3], over: [[1350, 2500, 4100], .018, .7], drop: [[2100, 3600, 6900], .016, .6], open: [[310, 760, 1480, 2900, 5200], .11, 1.3], false: [[900, 1900, 3300, 6100], .05, .9] };
export function wake() {
  if (ctx) { ctx.resume(); return } const A = self.AudioContext || self.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination);
  const sr = ctx.sampleRate;
  for (const k in V) { const [f, d] = V[k], n = sr * d * 8 | 0, b = ctx.createBuffer(1, n, sr), a = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / sr; let s = (Math.random() * 2 - 1) * Math.exp(-t / .0012) * .8; f.forEach((h, j) => s += Math.sin(6.2832 * h * t + j) * Math.exp(-t / d * (1 + j * .5)) / (j + 1.6)); a[i] = s * .5 } bufs[k] = b }
  const n = sr, b = ctx.createBuffer(1, n, sr), a = b.getChannelData(0); let g = 0; for (let i = 0; i < n; i++) { if (Math.random() < .004) g = Math.random(); g *= .9985; a[i] = (Math.random() * 2 - 1) * (.25 + g) }
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(); s.buffer = b; s.loop = true; q.type = 'bandpass'; q.frequency.value = 4300; q.Q.value = 1.1; scrape = ctx.createGain(); scrape.gain.value = 0; s.connect(q).connect(scrape).connect(out); s.start();
}
export function play(k, vol = 1, pan = 0) { if (!ctx || ctx.state !== 'running' || !bufs[k]) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = bufs[k]; s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = V[k][2] * vol; p.pan.value = pan; s.connect(g).connect(p).connect(out); s.start() }
export function rub(v) { if (scrape) scrape.gain.setTargetAtTime(Math.min(.35, v), ctx.currentTime, .02) }
export function mute(m) { if (out) out.gain.value = m ? 0 : .5 }
