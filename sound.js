// @ts-check
// All sounds are made here, in code. There is no sound before wake(), and wake() is only called from a real click or tap.

/** @type {AudioContext | null} */ let ctx = null;
/** @type {GainNode | null} */ let out = null;
/** @type {AudioBuffer | null} */ let hiss = null;
let on = true;

export function wake() {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain(); out.gain.value = on ? 0.5 : 0;
    const soft = ctx.createDynamicsCompressor(); out.connect(soft).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}
/** @param {boolean} value */
export function setSound(value) { on = value; if (ctx && out) out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.01); }

/** One note that slides from f to g. @param {number} f @param {number} g @param {number} long @param {number} vol @param {{ type?: OscillatorType, after?: number, pan?: number }} [o] */
function note(f, g, long, vol, { type = "sine", after = 0, pan = 0 } = {}) {
  if (!ctx || !out || !on) return;
  const t = ctx.currentTime + after, v = ctx.createOscillator(), a = ctx.createGain(), p = ctx.createStereoPanner();
  v.type = type; v.frequency.setValueAtTime(f, t); v.frequency.exponentialRampToValueAtTime(g, t + long); p.pan.value = pan;
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + long);
  v.connect(a).connect(p).connect(out); v.start(t); v.stop(t + long + 0.02);
}
/** Air, wings and cracks. @param {number} f @param {number} g @param {number} long @param {number} vol @param {{ q?: number, after?: number, pan?: number, to?: number }} [o] */
function air(f, g, long, vol, { q = 1.2, after = 0, pan = 0, to = 0 } = {}) {
  if (!ctx || !out || !hiss || !on) return;
  const t = ctx.currentTime + after, v = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(), p = ctx.createStereoPanner();
  v.buffer = hiss; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(g, t + long);
  p.pan.setValueAtTime(pan, t); p.pan.linearRampToValueAtTime(to, t + long);
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol, t + long * 0.35); a.gain.exponentialRampToValueAtTime(0.0001, t + long);
  v.connect(b).connect(a).connect(p).connect(out); v.start(t, Math.random() * 0.4); v.stop(t + long + 0.02);
}

/** A dragon flies in from its side and takes the egg. Your own is louder and higher. @param {"left" | "right"} side @param {boolean} mine */
export function swoop(side, mine) {
  const pan = side === "left" ? -0.8 : 0.8, vol = mine ? 1 : 0.45, base = side === "left" ? 1 : 1.19;
  air(380, 1700, 0.3, 0.55 * vol, { pan }); note(130, 62, 0.16, 0.5 * vol, { after: 0.26 });
  note(330 * base, 560 * base, 0.13, 0.28 * vol, { type: "triangle", pan: pan / 2 });
  if (mine) { note(660 * base, 990 * base, 0.16, 0.2, { type: "triangle", after: 0.28 }); note(990 * base, 1320 * base, 0.2, 0.12, { after: 0.36 }); }
}
/** The button rests. */
export const rest = () => note(190, 150, 0.08, 0.12, { type: "triangle" });
/** The friend knocks from inside: once a second, near the end. @param {number} left the seconds left */
export function knock(left) { const f = 300 + (4 - left) * 70; for (const after of left < 2 ? [0, 0.14, 0.28] : [0, 0.14]) { note(f * 1.6, f, 0.07, 0.34, { type: "triangle", after }); air(1900, 1200, 0.05, 0.3, { q: 3, after }); } }
/** @param {boolean} won */
export function hatch(won) {
  for (const after of [0, 0.07, 0.16]) air(2600, 900, 0.09, 0.6, { q: 2, after });
  const song = won ? [392, 494, 587, 784, 988] : [392, 440, 523];
  song.forEach((f, i) => { note(f, f, won ? 0.55 : 0.35, won ? 0.3 : 0.16, { type: "triangle", after: 0.24 + i * 0.12 }); if (won) note(f * 2, f * 2, 0.4, 0.07, { after: 0.24 + i * 0.12 }); });
  for (const [f, g, after] of [[1300, 1900, 0.9], [1500, 2200, 1.08]]) note(f, g, 0.13, won ? 0.16 : 0.08, { after }); // the first peep
}
/** A new egg lies in the nest. */
export const settle = () => { note(240, 170, 0.18, 0.25, { type: "triangle" }); note(480, 470, 0.3, 0.1, { after: 0.06 }); };
