// @ts-check
// The drawings: one little dragon with many poses, the egg, and the small pieces that fly around.
// Everything is drawn in units: 1 is the `u` that the world picks for the size of the window.

/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ main: string, dark: string, belly: string, fin: string, horn: number, marks: number }} Look */
/** @typedef {{ turn: number, wing: number, flap: number, arms: "rest" | "hug" | "reach" | "up", mood: "calm" | "happy" | "shock", blink: number, tilt: number, squash: number, sway: number, baby?: boolean }} Pose */

/** This player is always the coral one. Nobody else gets this colour. */
export const YOU = /** @type {Look} */ ({ main: "#ff8f63", dark: "#c4512f", belly: "#ffe9c9", fin: "#ffd166", horn: 0, marks: 1 });
/** @type {Look[]} */
export const LOOKS = [
  { main: "#86b86b", dark: "#47753f", belly: "#eef0c0", fin: "#e3a948", horn: 1, marks: 2 },
  { main: "#52b5ab", dark: "#26736f", belly: "#d9f3e0", fin: "#f3cc6c", horn: 2, marks: 0 },
  { main: "#b487c4", dark: "#734b88", belly: "#f3e2f1", fin: "#8fd0bf", horn: 3, marks: 1 },
  { main: "#7cb2e4", dark: "#3f6e9f", belly: "#e3f0f8", fin: "#f4b0be", horn: 0, marks: 2 },
  { main: "#dcbb70", dark: "#94733a", belly: "#fbf0cf", fin: "#5f9a93", horn: 2, marks: 1 },
  { main: "#8b92d8", dark: "#50569d", belly: "#e7e7f9", fin: "#ecbf68", horn: 1, marks: 0 },
  { main: "#dc86a3", dark: "#9c4d6b", belly: "#fde7e4", fin: "#8f74b8", horn: 3, marks: 2 },
  { main: "#a3b3b0", dark: "#5f7472", belly: "#f0efe2", fin: "#79b98d", horn: 0, marks: 0 },
];
/** What is in the egg: the shell's pattern and the friend's colours. One for each round, in turn. */
export const EGGS = [
  { shell: "#fff0d2", mark: "#e08a4f", kind: 0, look: /** @type {Look} */ ({ main: "#ffd27a", dark: "#b97f2c", belly: "#fff6dc", fin: "#ef8d6a", horn: 2, marks: 0 }) },
  { shell: "#e9f4e6", mark: "#5da796", kind: 1, look: /** @type {Look} */ ({ main: "#8ed8c2", dark: "#3c8a78", belly: "#effbe9", fin: "#f3cc6c", horn: 2, marks: 1 }) },
  { shell: "#fbe8e6", mark: "#c9748f", kind: 2, look: /** @type {Look} */ ({ main: "#f4aabb", dark: "#a95a73", belly: "#fff0ec", fin: "#9f8cd0", horn: 2, marks: 0 }) },
  { shell: "#e8edf8", mark: "#6f87c4", kind: 0, look: /** @type {Look} */ ({ main: "#a8c3f0", dark: "#566fa9", belly: "#f1f6ff", fin: "#f4b0be", horn: 2, marks: 1 }) },
];

const TAU = Math.PI * 2;

/** The same numbers every time, so a rock keeps its shape. @param {number} seed */
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** @param {G} g @param {number} x @param {number} y @param {number} rx @param {number} ry @param {string | CanvasGradient} fill @param {number} [turn] */
export function oval(g, x, y, rx, ry, fill, turn = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); g.fillStyle = fill; g.fill(); }

/** A limb or a tail: a bend that gets thinner. @param {G} g @param {number[]} b eight numbers: a cubic bend @param {number} w0 @param {number} w1 @param {string} fill @param {string} [edge] */
export function taper(g, b, w0, w1, fill, edge) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = b, L = [], R = [], n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = 1 - t;
    const x = q * q * q * x0 + 3 * q * q * t * x1 + 3 * q * t * t * x2 + t * t * t * x3, y = q * q * q * y0 + 3 * q * q * t * y1 + 3 * q * t * t * y2 + t * t * t * y3;
    let dx = q * q * (x1 - x0) + 2 * q * t * (x2 - x1) + t * t * (x3 - x2), dy = q * q * (y1 - y0) + 2 * q * t * (y2 - y1) + t * t * (y3 - y2);
    const l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2; dx /= l; dy /= l;
    L.push([x - dy * w, y + dx * w]); R.push([x + dy * w, y - dx * w]);
  }
  g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const p of L) g.lineTo(p[0], p[1]);
  g.arc(x3, y3, w1 / 2, 0, TAU); for (const p of R.reverse()) g.lineTo(p[0], p[1]); g.closePath();
  if (edge) { g.strokeStyle = edge; g.lineWidth = 0.07; g.lineJoin = "round"; g.stroke(); }
  g.fillStyle = fill; g.fill();
  oval(g, x0, y0, w0 / 2, w0 / 2, fill); oval(g, x3, y3, w1 / 2, w1 / 2, fill);
}

/** One wing, drawn to the right of its shoulder. @param {G} g @param {Look} k @param {number} open 0 folded, 1 spread @param {number} flap -1 to 1 */
function wing(g, k, open, flap) {
  g.save(); g.rotate((1 - open) * -0.5 - flap * 0.55 * open); g.scale(0.62 + open * 0.6, 0.86 + open * 0.24);
  const edge = () => { g.beginPath(); g.moveTo(-0.05, 0.1); g.quadraticCurveTo(0.12, -0.62, 0.52, -0.86); g.quadraticCurveTo(0.9, -0.84, 1.34, -0.56); g.quadraticCurveTo(1.1, -0.44, 1.12, -0.1); g.quadraticCurveTo(0.86, -0.22, 0.74, 0.14); g.quadraticCurveTo(0.48, -0.06, 0.3, 0.28); g.closePath(); };
  edge(); g.strokeStyle = k.dark; g.lineWidth = 0.07; g.lineJoin = "round"; g.stroke(); g.fillStyle = k.fin; g.fill();
  g.save(); g.clip(); g.fillStyle = k.dark; g.globalAlpha = 0.18; g.beginPath(); g.moveTo(0, 0.3); g.quadraticCurveTo(0.5, -0.1, 1.4, 0); g.lineTo(1.4, 0.5); g.lineTo(0, 0.5); g.fill(); g.restore();
  g.lineCap = "round"; g.strokeStyle = k.main;
  for (const [x, y] of [[1.12, -0.1], [0.74, 0.14]]) { g.lineWidth = 0.055; g.beginPath(); g.moveTo(0.52, -0.84); g.quadraticCurveTo(x * 0.86, -0.5, x, y); g.stroke(); }
  g.lineWidth = 0.13; g.beginPath(); g.moveTo(0, 0.05); g.quadraticCurveTo(0.14, -0.6, 0.52, -0.85); g.quadraticCurveTo(0.9, -0.83, 1.32, -0.57); g.stroke();
  g.fillStyle = "#fff3d6"; g.beginPath(); g.moveTo(0.45, -0.86); g.lineTo(0.5, -1.06); g.lineTo(0.6, -0.87); g.fill();
  g.restore();
}

/** @param {G} g @param {number} kind */
function horn(g, kind) { // it grows up and to the right from its foot
  const bone = "#fff1d0", edge = "#a67c52";
  if (kind === 1) { taper(g, [0, 0.06, 0.1, -0.28, 0.42, -0.3, 0.4, -0.02], 0.22, 0.07, bone, edge); return; }
  if (kind === 2) { taper(g, [0, 0.05, 0.02, -0.06, 0.05, -0.1, 0.07, -0.17], 0.24, 0.13, bone, edge); return; }
  if (kind === 3) { taper(g, [0.06, -0.14, 0.14, -0.2, 0.24, -0.22, 0.3, -0.3], 0.09, 0.05, bone, edge); taper(g, [0, 0.05, 0.02, -0.18, 0.04, -0.3, 0.12, -0.46], 0.17, 0.06, bone, edge); return; }
  taper(g, [0, 0.05, 0.02, -0.18, 0.1, -0.34, 0.26, -0.42], 0.23, 0.04, bone, edge);
  g.strokeStyle = "#d9b183"; g.lineWidth = 0.03; for (const t of [0.06, 0.15]) { g.beginPath(); g.moveTo(-0.07 + t * 0.4, -t * 1.1); g.lineTo(0.1 + t * 0.4, -t * 1.1 - 0.02); g.stroke(); }
}

/** @param {G} g @param {Look} k @param {Pose} p */
function head(g, k, p) {
  const t = p.turn, baby = p.baby ? 1 : 0;
  for (const s of [-1, 1]) { // ear fins
    g.save(); g.translate(s * (0.66 - s * t * 0.06), 0.02); g.scale(s * (1 - s * t * 0.25), 1); g.rotate(p.mood === "shock" ? -0.35 : p.sway * 0.06);
    g.beginPath(); g.moveTo(-0.06, -0.2); g.quadraticCurveTo(0.2, -0.42, 0.46, -0.34); g.quadraticCurveTo(0.34, -0.2, 0.44, -0.04); g.quadraticCurveTo(0.26, 0, 0.26, 0.16); g.quadraticCurveTo(0.1, 0.1, -0.06, 0.2); g.closePath();
    g.strokeStyle = k.dark; g.lineWidth = 0.07; g.lineJoin = "round"; g.stroke(); g.fillStyle = k.fin; g.fill();
    g.strokeStyle = k.main; g.lineWidth = 0.05; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -0.04); g.lineTo(0.3, -0.24); g.moveTo(0, 0.02); g.lineTo(0.28, -0.03); g.stroke(); g.restore();
  }
  for (const s of [-1, 1]) { g.save(); g.translate(s * 0.36 - t * 0.1, -0.5); g.scale(s, 1); if (!baby) horn(g, k.horn); g.restore(); }
  for (const [x, y, r] of [[-0.16, -0.58, 0.13], [0, -0.63, 0.18], [0.16, -0.58, 0.13]]) { const c = x - t * 0.13; g.beginPath(); g.moveTo(c - 0.1, y + 0.1); g.quadraticCurveTo(c - 0.04 - t * 0.05, y - r, c - t * 0.1, y - r); g.quadraticCurveTo(c + 0.06, y - r * 0.4, c + 0.1, y + 0.1); g.closePath(); g.strokeStyle = k.dark; g.lineWidth = 0.06; g.stroke(); g.fillStyle = k.fin; g.fill(); }
  const skull = () => { g.beginPath(); g.moveTo(0, -0.62); g.bezierCurveTo(0.46, -0.64, 0.74, -0.38, 0.74, 0); g.bezierCurveTo(0.76, 0.36, 0.44, 0.54, 0, 0.54); g.bezierCurveTo(-0.44, 0.54, -0.76, 0.36, -0.74, 0); g.bezierCurveTo(-0.74, -0.38, -0.46, -0.64, 0, -0.62); g.closePath(); };
  skull(); g.strokeStyle = k.dark; g.lineWidth = 0.08; g.stroke();
  const skin = g.createLinearGradient(0, -0.6, 0, 0.55); skin.addColorStop(0, k.main); skin.addColorStop(0.55, k.main); skin.addColorStop(1, mix(k.main, k.belly, 0.35)); g.fillStyle = skin; g.fill();
  g.save(); skull(); g.clip();
  g.fillStyle = k.dark; g.globalAlpha = 0.3;
  if (k.marks === 1) for (const s of [-1, 1]) for (const i of [0, 1]) { g.beginPath(); g.ellipse(s * (0.6 - i * 0.03) - t * 0.06, -0.26 + i * 0.16, 0.16, 0.04, s * 0.35, 0, TAU); g.fill(); }
  if (k.marks === 2) for (const [x, y, r] of [[-0.3, -0.45, 0.07], [-0.14, -0.38, 0.045], [0.32, -0.42, 0.06], [0.46, -0.3, 0.04], [0.1, -0.48, 0.05]]) { g.beginPath(); g.arc(x - t * 0.08, y, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  const sx = t * 0.26; // the muzzle
  oval(g, sx, 0.34, 0.43, 0.29, k.belly);
  for (const s of [-1, 1]) oval(g, sx * 1.1 + s * 0.14, 0.17, 0.035, 0.045, k.dark, s * 0.4);
  for (const s of [-1, 1]) { g.globalAlpha = 0.5; oval(g, t * 0.16 + s * 0.52, 0.2, 0.13, 0.085, "#ff7f6b"); g.globalAlpha = 1; }
  g.restore();
  g.strokeStyle = k.dark; g.lineCap = "round"; g.lineWidth = 0.055;
  if (p.mood === "shock") oval(g, sx * 1.1, 0.36, 0.085, 0.1, k.dark);
  else if (p.mood === "happy") { g.beginPath(); g.moveTo(sx * 1.1 - 0.19, 0.28); g.quadraticCurveTo(sx * 1.1, 0.35, sx * 1.1 + 0.19, 0.28); g.quadraticCurveTo(sx * 1.1 + 0.14, 0.5, sx * 1.1, 0.5); g.quadraticCurveTo(sx * 1.1 - 0.14, 0.5, sx * 1.1 - 0.19, 0.28); g.fillStyle = "#8c3a33"; g.fill(); oval(g, sx * 1.1, 0.455, 0.09, 0.04, "#ff9a8b"); }
  else { g.beginPath(); g.moveTo(sx * 1.1 - 0.17, 0.31); g.quadraticCurveTo(sx * 1.1 - 0.09, 0.41, sx * 1.1, 0.33); g.quadraticCurveTo(sx * 1.1 + 0.09, 0.41, sx * 1.1 + 0.17, 0.31); g.stroke(); g.beginPath(); g.moveTo(sx * 1.1 + 0.1, 0.375); g.lineTo(sx * 1.1 + 0.125, 0.44); g.lineTo(sx * 1.1 + 0.155, 0.35); g.fillStyle = "#fff"; g.fill(); }
  for (const s of [-1, 1]) { // the eyes
    const x = t * 0.19 + s * 0.345 * (1 - 0.1 * Math.abs(t)), far = 1 - Math.max(0, -s * t) * 0.14, r = 0.185 * (p.mood === "shock" ? 1.12 : 1);
    if (p.mood === "happy" || p.blink > 0.92) { g.strokeStyle = "#2b2130"; g.lineWidth = 0.065; g.beginPath(); if (p.mood === "happy") g.arc(x, 0.03, 0.14, Math.PI * 1.1, Math.PI * 1.9); else g.arc(x, -0.06, 0.14, Math.PI * 0.12, Math.PI * 0.88); g.stroke(); continue; }
    g.save(); g.translate(x, -0.04); g.scale(far, 1 - p.blink);
    oval(g, 0, 0, r, r * 1.18, "#fffaf0"); oval(g, t * 0.05, 0.015, r * (p.mood === "shock" ? 0.55 : 0.8), r * (p.mood === "shock" ? 0.65 : 0.98), "#2b2130");
    oval(g, t * 0.05, 0.1, r * 0.46, r * 0.3, mix(k.dark, "#ffffff", 0.25)); oval(g, t * 0.05 + 0.05, -0.075, 0.056, 0.064, "#fff"); oval(g, t * 0.05 - 0.055, 0.045, 0.026, 0.028, "#fff");
    g.restore();
  }
}

/**
 * One little dragon. (x, y) is the ground under it. `hold` draws what it holds, between its body and its arms.
 * @param {G} g @param {number} x @param {number} y @param {number} u @param {Look} k @param {Pose} p @param {(() => void) | null} [hold]
 */
export function dragon(g, x, y, u, k, p, hold) {
  g.save(); g.translate(x, y); g.scale(u, u); g.translate(0, -0.9); g.rotate(p.tilt); g.translate(0, 0.9); g.scale(1 + p.squash * 0.12, 1 - p.squash * 0.14);
  const t = p.turn, air = p.arms === "reach" || p.arms === "up", back = t > 0 ? -1 : 1, by = Math.sin(p.sway) * 0.02;
  for (const s of [-1, 1]) { g.save(); g.translate(s * 0.36 - t * 0.08, -0.98); g.scale(s * (1 - s * t * 0.16), 1); wing(g, k, p.wing, p.flap); g.restore(); }
  const wag = Math.sin(p.sway * 0.8) * 0.08; // the tail, away from where it looks
  const tip = air ? [back * 1.12, 0.2 + wag] : [back * 1.3, -0.5 + wag];
  g.save(); g.translate(tip[0], tip[1]); g.rotate(back * (air ? 1.9 : 0.25)); g.beginPath(); g.moveTo(0, 0.1); g.quadraticCurveTo(-0.24, 0.02, -0.2, -0.16); g.quadraticCurveTo(-0.06, -0.14, 0, -0.38); g.quadraticCurveTo(0.06, -0.14, 0.2, -0.16); g.quadraticCurveTo(0.24, 0.02, 0, 0.1); g.closePath(); g.strokeStyle = k.dark; g.lineWidth = 0.07; g.lineJoin = "round"; g.stroke(); g.fillStyle = k.fin; g.fill(); g.restore();
  taper(g, air ? [back * 0.2, -0.3, back * 0.5, 0.05, back * 0.8, 0.3, tip[0], tip[1]] : [back * 0.25, -0.22, back * 0.9, 0.1, back * 1.35, -0.1, tip[0], tip[1]], 0.46, 0.12, k.main, k.dark);
  if (air) for (const s of [-1, 1]) { taper(g, [s * 0.3, -0.3, s * 0.38, -0.12, s * 0.36 + back * 0.1, 0.02, s * 0.3 + back * 0.16, 0.1 + by], 0.34, 0.22, k.main, k.dark); oval(g, s * 0.3 + back * 0.16, 0.13 + by, 0.17, 0.1, k.main); }
  const body = () => { g.beginPath(); g.moveTo(0, -1.34); g.bezierCurveTo(0.42, -1.34, 0.48, -1, 0.6, -0.66); g.bezierCurveTo(0.76, -0.2, 0.5, 0, 0, 0); g.bezierCurveTo(-0.5, 0, -0.76, -0.2, -0.6, -0.66); g.bezierCurveTo(-0.48, -1, -0.42, -1.34, 0, -1.34); g.closePath(); };
  body(); g.strokeStyle = k.dark; g.lineWidth = 0.08; g.stroke(); g.fillStyle = k.main; g.fill();
  g.save(); body(); g.clip(); oval(g, t * 0.12, -0.5, 0.43, 0.62, k.belly);
  g.strokeStyle = mix(k.belly, k.dark, 0.3); g.lineWidth = 0.04; for (const yy of [-0.72, -0.5, -0.28]) { g.beginPath(); g.ellipse(t * 0.12, yy - 0.1, 0.4, 0.12, 0, 0.25, Math.PI - 0.25); g.stroke(); }
  g.globalAlpha = 0.25; oval(g, t * 0.06, -1.12, 0.6, 0.2, k.dark); g.restore();
  const ny = -1.66 + by; // head first, so hands can hold the egg in front of the chin
  g.save(); g.translate(t * 0.1, ny); g.rotate(t * 0.05 + Math.sin(p.sway * 0.7) * 0.025 + (p.arms === "hug" ? t * 0.06 : 0)); head(g, k, p); g.restore();
  hold?.();
  const claws = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r) => { for (const i of [-1, 0, 1]) oval(g, cx + i * r * 0.62, cy + r * 0.34, r * 0.2, r * 0.26, "#fff1d0"); };
  if (!air) for (const s of [-1, 1]) { const fx = s * 0.46 + t * 0.05; oval(g, fx, -0.08, 0.3, 0.19, k.dark); oval(g, fx, -0.085, 0.26, 0.15, k.main); claws(fx, -0.02, 0.2); }
  for (const s of [-1, 1]) {
    const hand = p.arms === "hug" ? [s * 0.34, -0.56] : p.arms === "reach" ? [t * 0.62 + s * 0.2, -0.72 - Math.abs(t) * 0.1] : p.arms === "up" ? [s * 0.84, -1.5 + by * 3] : [s * 0.3, -0.52];
    const bend = p.arms === "hug" ? [s * 0.78, -0.86, s * 0.72, -0.56] : p.arms === "up" ? [s * 0.7, -0.86, s * 0.86, -1.1] : [s * 0.62, -0.78, s * 0.52, -0.6];
    taper(g, [s * 0.42, -0.96, ...bend, hand[0], hand[1]], 0.24, 0.19, k.main, k.dark); oval(g, hand[0], hand[1], 0.12, 0.11, k.main);
    for (const i of [-1, 0, 1]) oval(g, hand[0] - s * 0.1, hand[1] + i * 0.065, 0.05, 0.028, "#fff1d0");
  }
  g.restore();
}

/** @param {G} g */
function shellPath(g) { g.beginPath(); g.moveTo(0, -1.18); g.bezierCurveTo(0.3, -1.18, 0.5, -0.74, 0.5, -0.45); g.bezierCurveTo(0.5, -0.14, 0.28, 0, 0, 0); g.bezierCurveTo(-0.28, 0, -0.5, -0.14, -0.5, -0.45); g.bezierCurveTo(-0.5, -0.74, -0.3, -1.18, 0, -1.18); g.closePath(); }
const RIFT = [[-0.56, -0.62], [-0.36, -0.5], [-0.24, -0.68], [-0.06, -0.52], [0.1, -0.7], [0.24, -0.52], [0.38, -0.66], [0.56, -0.54]];
const CRACKS = [ // each one: when it opens (0 to 1 of the warmth), then its points
  [0.3, [[0.02, -1.0], [0.1, -0.88], [0.02, -0.78], [0.1, -0.7]]], [0.45, [[-0.44, -0.56], [-0.36, -0.5], [-0.24, -0.68], [-0.06, -0.52]]], [0.58, [[0.1, -0.7], [0.24, -0.52], [0.38, -0.66], [0.47, -0.58]]],
  [0.7, [[-0.06, -0.52], [0.1, -0.7]]], [0.72, [[-0.24, -0.68], [-0.28, -0.84], [-0.2, -0.95]]], [0.82, [[0.24, -0.52], [0.2, -0.34], [0.3, -0.22]]], [0.9, [[-0.06, -0.52], [-0.12, -0.34], [-0.02, -0.2]]],
];

/** @param {G} g @param {typeof EGGS[number]} e @param {number} warm */
function shell(g, e, warm) {
  shellPath(g); const lit = g.createRadialGradient(-0.06, -0.5, 0.05, 0, -0.5, 0.85);
  lit.addColorStop(0, mix(e.shell, "#fffbe6", 0.4 + warm * 0.6)); lit.addColorStop(0.55, mix(e.shell, "#ffd58a", warm * 0.7)); lit.addColorStop(1, mix(mix(e.shell, e.mark, 0.42), "#ff9a3d", warm * 0.6));
  g.strokeStyle = mix(e.mark, "#5a2b20", 0.45); g.lineWidth = 0.05; g.stroke(); g.fillStyle = lit; g.fill();
  g.save(); shellPath(g); g.clip(); g.fillStyle = e.mark; g.strokeStyle = e.mark; g.globalAlpha = 0.72;
  if (e.kind === 0) for (const [x, y, r] of [[-0.24, -0.84, 0.07], [0.16, -0.96, 0.05], [0.3, -0.62, 0.085], [-0.02, -0.66, 0.045], [-0.36, -0.42, 0.09], [0.06, -0.34, 0.07], [0.36, -0.26, 0.06], [-0.14, -0.14, 0.07], [0.2, -0.1, 0.045]]) { g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0.3, 0, TAU); g.fill(); }
  if (e.kind === 1) { g.lineWidth = 0.085; g.lineJoin = "round"; for (const y of [-0.9, -0.56, -0.22]) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-0.56 + i * 0.14, y + (i % 2 ? 0.07 : -0.05)); g.stroke(); } }
  if (e.kind === 2) for (const [x, y, r] of [[0, -0.9, 0.1], [-0.28, -0.6, 0.12], [0.28, -0.56, 0.12], [0, -0.3, 0.13], [-0.38, -0.2, 0.08], [0.36, -0.18, 0.08]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.5 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  g.globalAlpha = 0.55; oval(g, -0.2, -0.86, 0.085, 0.16, "#ffffff", 0.45); g.restore();
}

/** The egg. `warm` goes from 0 (just stolen) to 1 (it hatches). @param {G} g @param {number} x @param {number} y @param {number} u @param {number} round @param {number} warm @param {number} tilt */
export function egg(g, x, y, u, round, warm, tilt) {
  g.save(); g.translate(x, y); g.scale(u, u); g.rotate(tilt);
  shell(g, EGGS[round % EGGS.length], warm);
  g.lineCap = "round"; g.lineJoin = "round";
  for (const [at, points] of /** @type {[number, number[][]][]} */ (CRACKS)) {
    const open = Math.min(1, (warm - at + 0.1) / 0.1); if (open <= 0) continue;
    g.globalAlpha = open;
    for (const [w, c] of /** @type {[number, string][]} */ ([[0.085, "#a3431f"], [0.045, "#fff6c9"]])) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); points.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
  }
  g.restore();
}

/** Half a shell. @param {G} g @param {number} round @param {boolean} top */
export function half(g, round, top) {
  g.save(); g.beginPath(); g.moveTo(-0.7, top ? -1.4 : 0.2); for (const [x, y] of RIFT) g.lineTo(x, y); g.lineTo(0.7, top ? -1.4 : 0.2); g.closePath(); g.clip(); shell(g, EGGS[round % EGGS.length], 0.35); g.restore();
  g.save(); shellPath(g); g.clip(); g.strokeStyle = "#fffdf2"; g.lineWidth = 0.06; g.beginPath(); for (const [x, y] of RIFT) g.lineTo(x, y); g.stroke(); g.restore();
}

/** @param {G} g @param {number} x @param {number} y @param {number} r @param {string} fill */
export function heart(g, x, y, r, fill) { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.1, x, y - r * 0.35); g.bezierCurveTo(x + r * 0.8, y - r * 1.1, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); g.fillStyle = fill; g.fill(); }

/** Two #rrggbb colours, `t` of the way from a to b. @param {string} a @param {string} b @param {number} t */
export function mix(a, b, t) {
  const p = (/** @type {string} */ c, /** @type {number} */ i) => c.length < 7 ? parseInt(c[1 + i] + c[1 + i], 16) : parseInt(c.slice(1 + i * 2, 3 + i * 2), 16), q = Math.max(0, Math.min(1, t));
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * q).toString(16).padStart(2, "0")).join("");
}
