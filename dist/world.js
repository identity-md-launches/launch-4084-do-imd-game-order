// @ts-check
// The night on the mountain: a nest on a spire, the dragons around it, and an egg that is the only light.
// It draws what the state says. Places are in units from the nest: 1 is `u` CSS pixels.
import { EGGS, LOOKS, YOU, dice, dragon, egg, half, heart, mix, oval, taper } from "./art.js";
import { ME } from "./words.js";

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").Stage} Stage */
/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ path: number[], from: number, long: number, size0: number, size1: number, then: "nest" | "bump" | "perch" | "gone" }} Flight */
/** @typedef {{ name: string, look: import("./art.js").Look, x: number, y: number, size: number, slot: number, at: "nest" | "perch" | "air", flight: Flight | null, turn: number, shock: number, land: number, seed: number, friend: number | null, born: number, moved: number }} Actor */
/** @typedef {{ x: number, y: number, vx: number, vy: number, age: number, life: number, kind: "spark" | "dust" | "heart" | "petal", r: number, color: string, spin: number }} Bit */

const PERCHED = 0.64, TAU = Math.PI * 2;
const ease = (/** @type {number} */ t) => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const clamp = (/** @type {number} */ v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const now = () => performance.now() / 1000;

export class World {
  /** @param {HTMLCanvasElement} canvas @param {boolean} calm */
  constructor(canvas, calm) {
    this.canvas = canvas; this.g = /** @type {G} */ (canvas.getContext("2d", { alpha: false })); this.calm = calm;
    this.back = document.createElement("canvas"); this.front = document.createElement("canvas");
    this.w = 0; this.h = 0; this.u = 60; this.cx = 0; this.cy = 0; this.quiet = 0; this.beside = 0; this.top = 0; this.low = 0; this.moves = 0; this.dpr = 1; this.key = "";
    /** @type {number[][]} */ this.slots = [[-2, 0], [2, 0]];
    /** @type {Map<string, Actor>} */ this.cast = new Map();
    /** @type {Bit[]} */ this.bits = [];
    /** @type {State | null} */ this.state = null;
    /** @type {string | null} */ this.hold = null;
    this.warm = 0; this.hop = -9; this.hopSide = 1; this.hatch = -1; this.fresh = -9; this.last = 0; this.round = 1; this.glow = 0; this.mother = 0;
  }

  /** @param {number} w @param {number} h @param {Stage} s */
  size(w, h, s) {
    const dpr = Math.min(2, devicePixelRatio || 1), key = [w, h, dpr, s.x, s.y, s.w, s.h].map(Math.round).join();
    if (key === this.key || s.h < 20) return;
    this.key = key; this.w = w; this.h = h; this.dpr = dpr;
    let u = Math.min(s.h / 3.75, 150); const wide = s.w / 2 / u >= 4.1;
    if (!wide) u = Math.min(s.h / 4.5, s.w / 5.25, 150);
    u = Math.max(24, u); const reach = s.w / 2 / u, spare = Math.max(0, s.h - u * (wide ? 3.75 : 4.5));
    this.u = u; this.beside = s.w < w * 0.7 ? s.x : 0; this.top = s.y; this.low = s.y + s.h; this.quiet = s.w < w * 0.7 ? 0 : s.y; this.cx = s.x + s.w / 2; this.cy = s.y + s.h - u * 0.82 - spare * 0.42;
    const b = Math.min(4.3, reach - 1), a = wide ? Math.min(2.5, b - 1.15) : Math.min(reach - 0.72, 2.5);
    this.slots = wide ? [[-a, 0.18], [a, 0.18], [-b, -0.85], [b, -0.85]] : [[-a, 0.18], [a, 0.18], [-a - 0.06, -1.98], [a + 0.06, -1.98]];
    if (reach > 6.7) this.slots.push([-6, 0.1], [6, 0.1]);
    for (const c of [this.canvas, this.back, this.front]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    for (const c of this.cast.values()) if (c.slot >= this.slots.length) { c.slot = this.free(c.name); if (c.slot < 0) this.cast.delete(c.name); }
    this.paintBack(); this.paintFront();
  }

  /** @param {string} name */
  free(name) {
    if (name === ME) return 0;
    for (let i = 1; i < this.slots.length; i++) if (![...this.cast.values()].some((c) => c.slot === i)) return i;
    return -1;
  }
  /** @param {string} name @param {number} side @returns {Actor} */
  actor(name, side) {
    const had = this.cast.get(name); if (had) return had;
    let n = 7; for (const ch of name) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
    const used = new Set([...this.cast.values()].map((c) => c.look)); let i = n % LOOKS.length;
    for (let k = 0; k < LOOKS.length && used.has(LOOKS[i]); k++) i = (i + 1) % LOOKS.length;
    const c = /** @type {Actor} */ ({ name, look: name === ME ? YOU : LOOKS[i], x: side * (this.w / 2 / this.u + 1.4), y: -2.2, size: PERCHED, slot: -1, at: "air", flight: null, turn: -side, shock: -9, land: -9, seed: n % 97, friend: null, born: now(), moved: 0 });
    this.cast.set(name, c); return c;
  }
  /** @param {Actor} c @param {number[]} to @param {number[]} bend two points between @param {number} long @param {Flight["then"]} then */
  fly(c, to, bend, long, then) {
    c.at = "air"; c.flight = { path: [c.x, c.y, ...bend, to[0], to[1]], from: now(), long: this.calm ? 0.001 : long, size0: c.size, size1: then === "nest" ? 1 : PERCHED, then };
  }
  /** Back to a rock of its own. When all are taken, the one who has been quiet longest leaves. @param {Actor} c @param {number} side */
  home(c, side) {
    let slot = this.free(c.name);
    if (slot < 0) {
      const order = (this.state?.feed ?? []).map((f) => f.who), quiet = (/** @type {Actor} */ a) => { const i = order.indexOf(a.name); return i < 0 ? 99 : i; };
      const out = [...this.cast.values()].filter((a) => a.slot > 0 && a !== c).sort((a, b) => quiet(b) - quiet(a))[0];
      if (!out) { this.leave(c); return; }
      slot = out.slot; this.leave(out);
    }
    c.slot = slot; const [x, y] = this.slots[slot];
    this.fly(c, [x, y], [c.x + side * 1.9, c.y - 1.1, x - side * 0.1, y - 1.2], 0.8, "perch");
  }
  /** @param {Actor} c */
  leave(c) { const s = c.x < 0 ? -1 : 1, edge = s * (this.w / 2 / this.u + 1.6); c.slot = -1; this.fly(c, [edge, c.y - 1.5], [c.x + s * 0.4, c.y - 1, edge - s * 0.5, c.y - 1.6], 0.8, "gone"); }

  /** A move: this dragon comes from its side and takes the egg. @param {string} who @param {"left" | "right"} side */
  steal(who, side) {
    const t = now(), s = side === "left" ? -1 : 1, c = this.actor(who, s), had = this.hold !== null && this.hold !== who ? this.cast.get(this.hold) : null;
    c.slot = -1; c.turn = -s; c.friend = null; c.moved = ++this.moves; this.hold = who;
    if (had?.flight?.then === "nest") had.flight.then = "bump"; else if (had) { had.shock = t; this.home(had, -s); } // moves can come at the same moment: each one is still seen
    const reach = Math.min(this.w / 2 / this.u - 0.2, 3.4);
    this.fly(c, [0, 0], [c.x + s * 0.5, c.y - 1.1, s * reach, -1.9], 0.44, "nest");
    this.hop = t; this.hopSide = s;
    if (!this.calm) for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 2.5; this.bits.push({ x: 0, y: -0.7, vx: Math.cos(a) * v - s * 1.2, vy: Math.sin(a) * v - 1, age: 0, life: 0.5 + Math.random() * 0.4, kind: "spark", r: 0.03 + Math.random() * 0.04, color: "#ffd58a", spin: 0 }); }
  }
  /** This player pressed. The arcade may need a moment, so the dragon already opens its wings. */
  crouch() { const c = this.cast.get(ME); if (c && !this.calm) c.land = now(); }

  /** @param {State} s */
  see(s) {
    const was = this.state, t = now(); this.state = s;
    /** @param {Actor} c */
    const sit = (c) => { const i = this.free(c.name); if (i < 0) { this.cast.delete(c.name); return; } c.slot = i; [c.x, c.y] = this.slots[i]; c.at = "perch"; };
    if (!this.cast.has(ME)) sit(this.actor(ME, -1));
    if (!was) for (const f of s.feed) if (!this.cast.has(f.who)) sit(this.actor(f.who, 1));
    if (s.holder && this.hold !== s.holder) {
      if (!was) { const c = this.actor(s.holder, 1); c.slot = -1; c.x = c.y = 0; c.size = 1; c.at = "nest"; this.hold = s.holder; } else this.steal(s.holder, "right");
    }
    if (s.phase === "over") { if (this.hatch < 0) { this.hatch = was ? t : t - 4; if (was && !this.calm) this.party(s.youWon); } }
    else if (this.hatch >= 0 || (!s.holder && this.hold)) { // the next egg
      const c = this.hold ? this.cast.get(this.hold) : null;
      if (c) { if (this.hatch >= 0) c.friend = this.round; this.home(c, c.name === ME ? -1 : 1); }
      this.hold = null; this.hatch = -1; this.fresh = t;
      const here = new Set(s.feed.map((f) => f.who)); for (const a of this.cast.values()) if (a.name !== ME && a !== c && !here.has(a.name) && a.slot >= 0) this.leave(a);
      if (s.holder) this.steal(s.holder, "right");
    }
    this.round = s.round;
  }
  /** @param {boolean} mine */
  party(mine) {
    const e = EGGS[this.round % EGGS.length], colors = mine ? ["#ff8f63", "#ffd58a", "#fff6e0", e.look.main] : ["#ffd58a", "#fff6e0", e.look.main];
    for (let i = 0; i < (mine ? 110 : 40); i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 2 + Math.random() * (mine ? 6.5 : 4); this.bits.push({ x: 0, y: -0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 1.6 + Math.random() * 2, kind: i % 3 ? "petal" : "spark", r: 0.05 + Math.random() * 0.06, color: colors[i % colors.length], spin: Math.random() * 6 }); }
    for (let i = 0; i < (mine ? 9 : 4); i++) this.bits.push({ x: (Math.random() - 0.5) * 1.6, y: -1.4, vx: (Math.random() - 0.5) * 0.5, vy: -0.8 - Math.random() * 0.5, age: -i * 0.3, life: 2, kind: "heart", r: 0.11 + Math.random() * 0.07, color: "#ff8fa0", spin: 0 });
  }

  // ── the parts that stand still, painted once for each window size ──

  /** @param {HTMLCanvasElement} c */
  sheet(c) { const g = /** @type {G} */ (c.getContext("2d")); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h); return g; }
  /** A spire of rock with moss on top. @param {G} g @param {number} x @param {number} y @param {number} r @param {number} seed @param {string[]} tone light, middle, dark */
  spire(g, x, y, r, seed, tone) {
    const d = dice(seed), h = Math.max(this.h - y + 20, r * 2), steps = 7;
    const L = /** @type {number[][]} */ ([]), R = /** @type {number[][]} */ ([]);
    for (let i = 0; i <= steps; i++) { const t = i / steps, half = r * (0.9 + t * 0.55 + (i % 2 ? 0.1 : -0.04)) + (d() - 0.5) * r * 0.12; L.push([x - half, y + r * 0.16 + t * h]); R.push([x + half * (0.95 + d() * 0.1), y + r * 0.16 + t * h]); }
    const shape = () => { g.beginPath(); g.moveTo(x - r * 0.84, y - r * 0.02); for (const p of L) g.lineTo(p[0], p[1]); for (const p of [...R].reverse()) g.lineTo(p[0], p[1]); g.lineTo(x + r * 0.84, y - r * 0.02); g.closePath(); };
    shape(); const f = g.createLinearGradient(x - r, 0, x + r, 0); const inner = x < this.cx - 1 ? [tone[2], tone[1], tone[0]] : x > this.cx + 1 ? [tone[0], tone[1], tone[2]] : [tone[1], tone[0], tone[1]]; inner.forEach((c, i) => f.addColorStop(i / 2, c)); g.fillStyle = f; g.fill();
    g.save(); shape(); g.clip();
    for (let i = 0; i < 9; i++) { const yy = y + r * 0.35 + (i + d() * 0.5) * r * 0.55, xx = x + (d() - 0.5) * r * 1.5, s = r * (0.3 + d() * 0.4); g.beginPath(); g.moveTo(xx - s, yy); g.lineTo(xx + s * 0.3, yy - s * 0.35); g.lineTo(xx + s, yy + s * 0.15); g.lineTo(xx + s * 0.35, yy + s * 0.9); g.lineTo(xx - s * 0.6, yy + s * 0.6); g.closePath(); g.fillStyle = i % 2 ? tone[2] : tone[0]; g.globalAlpha = 0.28; g.fill(); }
    g.globalAlpha = 0.45; g.strokeStyle = tone[2]; g.lineWidth = Math.max(1, r * 0.035); g.lineJoin = "round"; for (let i = 0; i < 5; i++) { const xx = x + (d() - 0.5) * r * 1.5, yy = y + r * (0.4 + i * 0.7); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + r * 0.1, yy + r * 0.3); g.lineTo(xx - r * 0.06, yy + r * 0.62); g.stroke(); }
    g.restore();
    oval(g, x, y + r * 0.02, r * 0.94, r * 0.2, "#4f7a52"); // moss, and tufts over the edge
    for (let i = 0; i < 15; i++) { const t = i / 14 * 2 - 1, px = x + t * r * 0.9, py = y + r * 0.02 + Math.sqrt(1 - t * t * 0.96) * r * 0.16; oval(g, px, py, r * (0.09 + d() * 0.07), r * (0.07 + d() * 0.1), i % 3 ? "#4f7a52" : "#3d6547"); }
    oval(g, x, y - r * 0.02, r * 0.82, r * 0.12, "#74a065");
    for (let i = 0; i < 7; i++) { const px = x + (d() - 0.5) * r * 1.7, lean = (d() - 0.5) * r * 0.16; g.strokeStyle = i % 2 ? "#8fb873" : "#5f8d58"; g.lineWidth = Math.max(1, r * 0.035); g.lineCap = "round"; g.beginPath(); g.moveTo(px, y + r * 0.02); g.quadraticCurveTo(px, y - r * 0.1, px + lean, y - r * (0.14 + d() * 0.14)); g.stroke(); }
  }
  /** The ridge behind is their mother. She sleeps. @returns {{ x: number, y: number, m: number }} */
  ridge() { const tall = this.slots[2][1] < -1.5, m = tall ? this.w * 0.135 : Math.min(this.w * 0.105, this.u * 1.25); return { x: this.w / 2 + m * 0.25, y: Math.max(this.cy - this.u * (tall ? 4.1 : 3.05), m * 1.7), m }; }
  paintBack() {
    const g = this.sheet(this.back), { w, h, u, cx, cy } = this, d = dice(11);
    const sky = g.createLinearGradient(0, 0, 0, cy + u); sky.addColorStop(0, "#1d4355"); sky.addColorStop(0.45, "#3f8189"); sky.addColorStop(0.8, "#7fb5a8"); sky.addColorStop(1, "#a9c9ac"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const r = 0.5 + d() * d() * 1.6; g.globalAlpha = 0.35 + d() * 0.65; oval(g, d() * w, d() * (cy - u), r, r, "#fffbe8"); } g.globalAlpha = 1;
    const far = (/** @type {number} */ base, /** @type {number} */ up, /** @type {string} */ color, /** @type {number} */ seed) => { const q = dice(seed); g.fillStyle = color; g.beginPath(); g.moveTo(0, h); let x = -20; g.lineTo(x, base); while (x < w + 40) { const s = u * (0.7 + q() * 1.1), y = up * (0.45 + q() * 0.55); g.lineTo(x + s * 0.45, base - y); g.lineTo(x + s * 0.62, base - y * 0.72); g.lineTo(x + s, base - y * 0.15); x += s; } g.lineTo(w, h); g.closePath(); g.fill(); };
    const { x, y, m } = this.ridge();
    far(y + m * 0.5, m * 2.1, "#5d979a", 5);
    g.save(); g.translate(x, y); g.scale(m, m); // her back, neck and head
    const coat = g.createLinearGradient(0, -2, 0, 2.2); coat.addColorStop(0, "#2f6670"); coat.addColorStop(1, "#3f7a7b"); g.fillStyle = coat;
    const spikes = [[-4.5, -0.15, 0.3], [-4, -0.62, 0.36], [-3.42, -1.02, 0.42], [-2.75, -1.3, 0.46], [-2.05, -1.4, 0.46], [-1.35, -1.28, 0.42], [-0.72, -0.98, 0.38], [-0.15, -0.62, 0.34], [0.38, -0.3, 0.3], [0.92, -0.14, 0.26]];
    for (const [sx, sy, s] of spikes) { g.beginPath(); g.moveTo(sx - s * 0.75, sy + 0.25); g.quadraticCurveTo(sx - s * 0.2, sy - s * 0.3, sx + s * 0.1, sy - s); g.quadraticCurveTo(sx + s * 0.4, sy - s * 0.2, sx + s * 0.75, sy + 0.3); g.closePath(); g.fill(); }
    g.beginPath(); g.moveTo(-6, 1.2); g.bezierCurveTo(-4.9, -0.2, -3.5, -1.35, -2.1, -1.35); g.bezierCurveTo(-0.7, -1.35, 0, -0.1, 1.3, 0.1); g.bezierCurveTo(2.6, 0.5, 4.2, 0.95, 8, 1.15); g.lineTo(8, 6); g.lineTo(-6, 6); g.lineTo(-6, 1.2); g.closePath(); g.fill();
    taper(g, [1.55, -0.1, 1.5, -0.55, 1.28, -0.82, 0.92, -0.95], 0.34, 0.06, "#86b0a2"); taper(g, [1.98, -0.16, 2.04, -0.6, 1.86, -0.92, 1.56, -1.12], 0.32, 0.06, "#9cc2b0"); // horns
    g.fillStyle = coat; g.beginPath(); g.moveTo(0.9, -0.1); g.bezierCurveTo(1.3, -0.5, 2.1, -0.52, 2.5, -0.2); g.bezierCurveTo(2.95, -0.1, 3.5, 0, 3.72, 0.2); g.bezierCurveTo(4.02, 0.44, 3.9, 0.86, 3.4, 0.9); g.bezierCurveTo(2.4, 1.0, 1.4, 1.1, 0.8, 0.9); g.closePath(); g.fill();
    g.strokeStyle = "#2c5d63"; g.lineWidth = 0.05; g.lineCap = "round"; g.beginPath(); g.moveTo(3.84, 0.56); g.bezierCurveTo(3.3, 0.74, 2.8, 0.52, 2.35, 0.6); g.stroke(); oval(g, 3.52, 0.22, 0.07, 0.045, "#2c5d63", 0.5);
    g.restore();
    const haze = (/** @type {number} */ yy, /** @type {number} */ hh, /** @type {string} */ c, /** @type {number} */ a) => { const f = g.createLinearGradient(0, yy - hh, 0, yy + hh); f.addColorStop(0, c + "00"); f.addColorStop(0.5, c + Math.round(a * 255).toString(16).padStart(2, "0")); f.addColorStop(1, c + "00"); g.fillStyle = f; g.fillRect(0, yy - hh, w, hh * 2); };
    haze(y + m * 1.5, m * 1.5, "#a9cdb9", 0.75);
    far(cy + u * 0.6, u * 1.1, "#44777a", 23); haze(cy + u * 0.7, u * 0.9, "#9cc4b4", 0.55);
    const order = this.slots.map((s, i) => ({ s, i })).sort((a, b) => a.s[1] - b.s[1]);
    for (const { s, i } of order) { this.spire(g, cx + s[0] * u, cy + s[1] * u, u * 0.62, 40 + i, s[1] < -0.5 ? ["#6d9491", "#4f7a7c", "#3b6268"] : ["#7a8f85", "#587671", "#3f5b5d"]); if (s[1] < -1.5) haze(cy - u * 0.2, u * 0.7, "#7fb0a5", 0.35); }
    haze(h, u * 1.2, "#5b8f8b", 0.8);
    this.spire(g, cx, cy + u * 0.3, u * 1.12, 3, ["#a08c72", "#7c6f60", "#57564f"]);
    this.twigs(g, true);
  }
  /** @param {G} g @param {boolean} behind */
  twigs(g, behind) {
    const d = dice(behind ? 71 : 72), wood = ["#8a5f3a", "#a67848", "#6b4629", "#c4955a", "#7a5233", "#dcb475"];
    g.save(); g.translate(this.cx, this.cy); g.scale(this.u, this.u); g.lineCap = "round";
    if (behind) { oval(g, 0, 0.04, 1.34, 0.34, "#5b3b24"); oval(g, 0, 0.08, 1.12, 0.24, "#e6c48b"); }
    else { g.beginPath(); g.moveTo(-1.38, 0); g.quadraticCurveTo(0, 0.44, 1.38, 0); g.bezierCurveTo(1.3, 0.42, 0.8, 0.68, 0, 0.68); g.bezierCurveTo(-0.8, 0.68, -1.3, 0.42, -1.38, 0); g.closePath(); g.fillStyle = "#5b3b24"; g.fill(); }
    for (let i = 0; i < (behind ? 46 : 96); i++) {
      const a = d() * Math.PI, span = 0.25 + d() * 0.5, deep = d(), rx = 1.4 - deep * 0.28, flat = behind ? -0.3 : 0.24 + deep * 0.44, lift = (d() - 0.5) * 0.09;
      const at = (/** @type {number} */ q) => [Math.cos(q) * rx, 0.02 + Math.sin(q) * flat + lift], p = at(a - span / 2), m = at(a), q = at(a + span / 2);
      g.strokeStyle = wood[Math.floor(d() * wood.length)]; g.lineWidth = 0.03 + d() * 0.04; g.beginPath(); g.moveTo(p[0], p[1] + (d() - 0.5) * 0.12); g.quadraticCurveTo(m[0], m[1] + (d() - 0.5) * 0.1, q[0], q[1] + (d() - 0.5) * 0.12); g.stroke();
    }
    if (!behind) {
      for (const [x, y, dx, dy] of [[-1.3, 0.08, -0.34, -0.2], [1.28, 0.1, 0.36, -0.14], [-1.1, 0.3, -0.34, 0.1], [1.12, 0.32, 0.3, 0.14], [-0.4, 0.3, 0.5, 0.24], [0.5, 0.26, -0.46, 0.3]]) { g.strokeStyle = "#a67848"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); }
      for (const [x, y, r, c] of /** @type {[number, number, number, string][]} */ ([[-0.95, 0.24, 0.5, "#fff1d0"], [0.98, 0.2, -0.6, "#bfe0d2"]])) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.moveTo(0, 0.2); g.quadraticCurveTo(-0.15, -0.05, 0.02, -0.32); g.quadraticCurveTo(0.14, -0.06, 0, 0.2); g.fillStyle = c; g.fill(); g.strokeStyle = "#8a7a5a"; g.lineWidth = 0.015; g.beginPath(); g.moveTo(0, 0.26); g.lineTo(0.02, -0.26); g.stroke(); g.restore(); }
      for (const [x, y] of [[-0.55, 0.5], [0.72, 0.44]]) { for (let k = 0; k < 5; k++) oval(g, x + Math.cos(k * TAU / 5) * 0.055, y + Math.sin(k * TAU / 5) * 0.05, 0.04, 0.04, "#fbe3dc"); oval(g, x, y, 0.03, 0.03, "#ffcf6b"); }
    }
    g.restore();
  }
  paintFront() { this.twigs(this.sheet(this.front), false); }

  // ── every frame ──

  /** @param {number} t */
  draw(t) {
    const g = this.g, { w, h, u, cx, cy, calm } = this, s = this.state; if (!w) return;
    if (!s) { // no round yet: the night and the empty nest
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.back, 0, 0); g.drawImage(this.front, 0, 0); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.light(g, t, 0); return;
    }
    const dt = Math.min(0.05, Math.max(0, t - this.last)); this.last = t;
    const over = this.hatch >= 0, since = over ? t - this.hatch : 0, mine = over && s.youWon;
    const want = over ? 1 : s.seconds === null ? 0 : clamp(1 - (s.seconds - 0.5) / 10); this.warm += (want - this.warm) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    this.glow += ((over ? (mine ? 2.1 : 1.45) : this.warm) - this.glow) * (calm ? 1 : 1 - Math.exp(-dt * 4)); this.mother += ((over ? 1 : 0) - this.mother) * (calm ? 1 : 1 - Math.exp(-dt * 3));
    for (const c of [...this.cast.values()]) this.step(c, t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.drawImage(this.back, 0, 0); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.sleeper(g, t);
    const all = [...this.cast.values()], holder = this.hold ? this.cast.get(this.hold) : undefined, nested = holder?.at === "nest" ? holder : undefined;
    for (const c of all) if (c.at === "perch") this.body(g, c, t);
    for (const c of all) if (c.at === "air" && c !== holder) this.body(g, c, t);
    const hop = calm ? 0 : Math.max(0, Math.sin(clamp((t - this.hop) / 0.46) * Math.PI)) * 0.75, rock = calm ? 0 : (t - this.hop < 0.46 ? Math.sin((t - this.hop) * 13) * 0.35 * this.hopSide : 0) + (this.warm > 0.68 && !over ? Math.sin(t * 34) * 0.05 * clamp((this.warm - 0.68) * 5) * (Math.sin(t * 5) > 0 ? 1 : 0.15) : 0);
    const pop = calm ? 1 : clamp((t - this.fresh) / 0.35), treasure = () => { // the egg or the friend: what the dragon holds
      if (!over) { const k = 0.9 * (pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.15 : 1) * (0.3 + 0.7 * pop); egg(g, 0, 0.06 - hop, k, this.round, this.warm, rock); return; }
      const up = calm ? 1 : clamp((since - 0.1) / 0.3), e = EGGS[this.round % EGGS.length];
      dragon(g, 0, -0.02 - Math.abs(Math.sin(t * 5)) * (calm ? 0 : 0.05), 0.44 * (0.4 + 0.6 * up), e.look, { turn: Math.sin(t * 1.3) * (calm ? 0 : 0.5), wing: 0.15, flap: 0, arms: "up", mood: "happy", blink: 0, tilt: 0, squash: 0, sway: calm ? 0 : t * 6, baby: true });
      g.save(); g.translate(0, 0.08); g.scale(0.9, 0.9); half(g, this.round, false); g.restore();
    };
    if (nested) this.body(g, nested, t, treasure);
    else { g.save(); g.translate(cx, cy); g.scale(u, u); treasure(); g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.front, 0, 0); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (holder?.at === "air") this.body(g, holder, t); // the thief is in front of the egg
    if (over && !calm && since < 1.1) { const q = since / 1.1; g.save(); g.translate(cx + q * u * 1.9, cy + (-0.35 - q * 3.2 + q * q * 3.6) * u); g.scale(u * 0.9, u * 0.9); g.translate(0, -0.7); g.rotate(q * 5); g.translate(0, 0.7); g.globalAlpha = clamp((1 - q) * 3); half(g, this.round, true); g.restore(); }
    this.light(g, t, hop);
    this.dust(g, dt, t);
    this.tags(g, all);
  }
  /** @param {Actor} c @param {number} t */
  step(c, t) {
    const f = c.flight;
    if (!f) { if (c.at === "perch" && c.slot >= 0) { [c.x, c.y] = this.slots[c.slot]; c.size = PERCHED; } return; }
    const q = clamp((t - f.from) / f.long), e = f.then === "nest" || f.then === "bump" ? q * (0.55 + 0.45 * q) : f.then === "perch" ? 1 - (1 - q) ** 2 : ease(q), i = 1 - e, p = f.path, x = c.x;
    c.x = i * i * i * p[0] + 3 * i * i * e * p[2] + 3 * i * e * e * p[4] + e * e * e * p[6]; c.y = i * i * i * p[1] + 3 * i * i * e * p[3] + 3 * i * e * e * p[5] + e * e * e * p[7];
    c.size = f.size0 + (f.size1 - f.size0) * e; if (Math.abs(c.x - x) > 0.002) c.turn += (Math.sign(c.x - x) - c.turn) * 0.25;
    if (q < 1) return;
    c.flight = null; if (f.then === "gone") { this.cast.delete(c.name); return; }
    if (f.then === "bump") { c.shock = t; this.home(c, Math.sign(c.seed % 2 - 0.5)); return; }
    c.at = f.then; c.land = t;
    if (!this.calm) for (let n = 0; n < 7; n++) this.bits.push({ x: c.x + (n / 6 - 0.5) * 1.3 * c.size, y: c.y + 0.05, vx: (n / 6 - 0.5) * 2.4, vy: -0.5 - Math.random() * 0.6, age: 0, life: 0.5, kind: "dust", r: 0.1 + Math.random() * 0.08, color: "#e6d6ad", spin: 0 });
  }
  /** @param {G} g @param {Actor} c @param {number} t @param {() => void} [hold] */
  body(g, c, t, hold) {
    const { u, cx, cy, calm } = this, s = /** @type {State} */ (this.state), over = this.hatch >= 0, x = cx + c.x * u, y = cy + c.y * u, T = calm ? c.seed : t + c.seed, landed = clamp((t - c.land) / 0.35);
    const blink = calm ? 0 : clamp(1 - Math.abs(((T * 0.31) % 1) - 0.5) * 60), shocked = t - c.shock < 0.95;
    /** @type {import("./art.js").Pose} */
    const p = { turn: c.turn, wing: 0.08, flap: 0, arms: "rest", mood: "calm", blink, tilt: 0, squash: calm ? 0 : Math.sin(landed * Math.PI) * 0.9, sway: T * 2.2 };
    if (c.at === "air") {
      const vx = c.flight ? c.flight.path[6] - c.flight.path[0] : 0, nest = c.flight?.then === "nest" || c.flight?.then === "bump";
      Object.assign(p, { wing: 1, flap: Math.sin(t * 26), arms: nest ? "reach" : "up", mood: shocked ? "shock" : nest ? "happy" : "calm", tilt: nest ? c.turn * 0.42 : Math.sign(vx || 1) * 0.16, squash: 0 });
    } else if (c.at === "nest") {
      const look = calm ? 0 : Math.sin(T * 0.9) * 0.55; c.turn += (look - c.turn) * (calm ? 1 : 0.08);
      Object.assign(p, { arms: "hug", mood: over || this.warm > 0.72 ? "happy" : "calm", turn: c.turn, wing: over ? 0.5 : 0.25, flap: over && !calm ? Math.sin(t * 9) * 0.5 : 0 });
    } else {
      const side = -Math.sign(c.x); c.turn += (side * 0.85 - c.turn) * (calm ? 1 : 0.1); p.turn = c.turn;
      const eager = !over && this.hold !== null && !calm ? this.warm : 0; // they lean to the egg when it is almost too late
      p.wing = 0.08 + eager * 0.5; p.flap = eager * Math.sin(t * 16 + c.seed) * 0.5; p.tilt = side * eager * 0.1; p.mood = shocked ? "shock" : over ? "happy" : "calm";
      if (c.name === ME && s.ready && s.phase !== "over" && !calm) p.squash += Math.max(0, Math.sin(t * 4)) * 0.25;
      g.save(); g.globalAlpha = 0.3; oval(g, x, y + u * 0.01, u * 0.5, u * 0.07, "#14302f"); g.restore();
      if (c.friend !== null) { const e = EGGS[c.friend % EGGS.length], side2 = c.x < 0 ? 1 : -1; dragon(g, x + side2 * u * 0.52, y + u * 0.05 - (calm ? 0 : Math.abs(Math.sin(t * 3.2 + c.seed)) * u * 0.05), u * 0.27, e.look, { ...p, turn: -side2 * 0.6, wing: 0.1, flap: 0, arms: "rest", mood: "happy", tilt: 0, squash: 0, baby: true }); }
    }
    const born = calm ? clamp((t - c.born) / 0.2) : 1; g.save(); g.globalAlpha = born;
    dragon(g, x, y + (c.at === "nest" ? u * 0.1 : 0), u * c.size, c.look, p, hold ?? null); g.restore();
  }
  /** Her breath, and the eye that opens when an egg hatches. @param {G} g @param {number} t */
  sleeper(g, t) {
    const { x, y, m } = this.ridge(); g.save(); g.translate(x + 2.35 * m, y + 0.12 * m); g.scale(m, m); const open = this.calm ? Math.round(this.mother) : this.mother;
    if (open > 0.1) { oval(g, 0, 0, 0.19, 0.16 * open, "#ffe3a1"); oval(g, 0.02, 0, 0.05, 0.14 * open, "#2c3a33"); }
    g.strokeStyle = "#24525a"; g.lineWidth = 0.06; g.lineCap = "round"; g.beginPath(); g.ellipse(0, -0.02, 0.21, Math.max(0.02, 0.17 * Math.abs(1 - open * 2)), 0, open > 0.5 ? Math.PI * 1.05 : 0.15, open > 0.5 ? Math.PI * 1.95 : Math.PI - 0.15); g.stroke(); g.restore();
    if (!this.calm) for (let i = 0; i < 3; i++) { const q = ((t * 0.16 + i / 3) % 1), px = x + (3.75 + q * 0.9) * m, py = y + (0.15 - q * 1.1) * m; g.globalAlpha = Math.sin(q * Math.PI) * 0.4; oval(g, px, py, m * (0.08 + q * 0.2), m * (0.06 + q * 0.14), "#d5ebdc"); }
    g.globalAlpha = 1;
  }
  /** Night over everything, and the egg's light in it. @param {G} g @param {number} t @param {number} hop */
  light(g, t, hop) {
    const { w, h, u, cx, cy } = this, warm = this.glow, ex = cx, ey = cy - (0.55 + hop) * u, flick = this.calm ? 0 : Math.sin(t * 7) * 0.03 * warm, r = u * (3.3 + warm * 2.9 + flick * 3);
    const shade = g.createRadialGradient(ex, ey, u * 0.3, ex, ey, r), night = mix("#5d7f95", "#7fa3b0", clamp(warm - 1));
    shade.addColorStop(0, "#fffaf0"); shade.addColorStop(0.28, mix("#e2d3c0", "#fff0d6", clamp(warm))); shade.addColorStop(0.62, mix("#93a4ab", "#dcb999", clamp(warm))); shade.addColorStop(1, night);
    g.globalCompositeOperation = "multiply"; g.fillStyle = shade; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "screen"; const a = 0.24 + clamp(warm, 0, 1.6) * 0.3, halo = g.createRadialGradient(ex, ey, 0, ex, ey, u * (1.7 + warm * 1.2));
    halo.addColorStop(0, `rgba(255,176,92,${a})`); halo.addColorStop(0.45, `rgba(255,140,70,${a * 0.42})`); halo.addColorStop(1, "rgba(255,120,60,0)"); g.fillStyle = halo; g.fillRect(0, 0, w, h);
    const flash = this.hatch >= 0 && !this.calm ? clamp(1 - (t - this.hatch) / 0.5) : 0; if (flash > 0) { const f = g.createRadialGradient(ex, ey, 0, ex, ey, u * 3); f.addColorStop(0, `rgba(255,246,214,${flash * 0.85})`); f.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = f; g.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = "source-over";
    const top = g.createLinearGradient(0, 0, 0, Math.max(120, cy - u * 2.4)); const deep = 0.34 + clamp(warm, 0, 2) * 0.17; top.addColorStop(0, `rgba(8,25,31,${deep + 0.2})`); top.addColorStop(0.72, `rgba(8,25,31,${deep})`); top.addColorStop(1, "rgba(8,25,31,0)"); g.fillStyle = top; g.fillRect(0, 0, w, h); // the words stay easy to read
    if (!this.quiet) { const left = g.createLinearGradient(0, 0, w * 0.42, 0); left.addColorStop(0, `rgba(8,25,31,${deep + 0.3})`); left.addColorStop(0.6, `rgba(8,25,31,${deep + 0.15})`); left.addColorStop(1, "rgba(8,25,31,0)"); g.fillStyle = left; g.fillRect(0, 0, w * 0.42, h); } // the words stand at the left here
    const low = g.createLinearGradient(0, cy + u * 0.7, 0, h); low.addColorStop(0, "rgba(8,25,31,0)"); low.addColorStop(1, "rgba(8,25,31,.85)"); g.fillStyle = low; g.fillRect(0, cy + u * 0.7, w, h);
  }
  /** @param {G} g @param {number} dt @param {number} t */
  dust(g, dt, t) {
    const { u, cx, cy } = this;
    if (!this.calm && Math.random() < dt * (2 + this.warm * 16)) { const a = Math.random() * TAU; this.bits.push({ x: Math.cos(a) * 0.55, y: -0.5 + Math.sin(a) * 0.5, vx: (Math.random() - 0.5) * 0.3, vy: -0.5 - Math.random() * 0.5, age: 0, life: 1.2 + Math.random(), kind: "spark", r: 0.018 + Math.random() * 0.025, color: "#ffcf87", spin: 0 }); }
    this.bits = this.bits.filter((b) => b.age < b.life).slice(-260);
    for (const b of this.bits) {
      b.age += dt; if (b.age < 0) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === "petal") { b.vy += 3.4 * dt; b.vx *= 1 - dt * 0.8; if (b.vy > 1.1) b.vy = 1.1; } else if (b.kind === "dust") b.vx *= 1 - dt * 3;
      const q = b.age / b.life, x = cx + b.x * u, y = cy + b.y * u, r = b.r * u; g.globalAlpha = clamp((1 - q) * 2.2) * (b.kind === "dust" ? 0.4 : 1) * clamp((y - this.quiet) / 50, 0.12) * (this.beside ? clamp((x - this.beside) / 30, 0.12) : 1); // nothing bright flies over the words
      if (b.kind === "heart") heart(g, x + Math.sin(b.age * 4) * u * 0.06, y, r, b.color);
      else if (b.kind === "petal") oval(g, x, y, r, r * (0.35 + 0.6 * Math.abs(Math.sin(t * 5 + b.spin))), b.color, b.spin + t * 2);
      else oval(g, x, y, r * (b.kind === "dust" ? 1 + q : 1 - q * 0.5), r * (b.kind === "dust" ? 0.7 + q * 0.5 : 1 - q * 0.5), b.color);
    }
    g.globalAlpha = 1;
  }
  /** The short names under the dragons. The newest thief's name has its usual place. Another name that would cover one moves up or down, inside the stage. @param {G} g @param {Actor[]} all */
  tags(g, all) {
    const { u, cx, cy, w } = this, top = this.top + 12, low = this.low - 12, taken = /** @type {number[][]} */ ([]); // middle x, middle y, width
    g.font = '800 14px "Nunito", "Trebuchet MS", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
    for (const c of all.filter((a) => a.at !== "air" || a.flight?.then !== "gone").sort((a, b) => b.moved - a.moved)) {
      const me = c.name === ME, name = c.name.length > 14 ? c.name.slice(0, 13) + "…" : c.name, tw = g.measureText(name).width + 18, fit = (/** @type {number} */ v) => clamp(v, tw / 2 + 4, w - tw / 2 - 4);
      const x0 = fit(cx + c.x * u), y0 = clamp(cy + c.y * u + (c.at === "nest" ? u * 0.5 : Math.max(16, u * 0.22)), top, low), inward = x0 < w / 2 ? 1 : -1;
      let x = x0, y = y0; const free = () => y >= top && y <= low && !taken.some((b) => Math.abs(b[0] - x) < (b[2] + tw) / 2 && Math.abs(b[1] - y) < 24);
      for (let k = 0; !free() && k < 400; k++) { const row = k % 20 + 1; y = y0 + (row % 2 ? 28 : -28) * Math.ceil(row / 2); x = fit(x0 + inward * 24 * Math.floor(k / 20)); } // a full edge goes on beside it
      taken.push([x, y, tw]);
      g.beginPath(); g.roundRect(x - tw / 2, y - 12, tw, 24, 12); g.fillStyle = me ? "#ff8f63" : "rgba(8,25,31,.82)"; g.fill(); g.fillStyle = me ? "#35110a" : "#fff6e0"; g.fillText(name, x, y + 1);
    }
  }
}
