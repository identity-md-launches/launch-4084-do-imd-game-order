// Plays the built game in a real browser. README.md says how to run it. It writes nothing into the repository.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { news, words } from "../words.js";

const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(process.env.PLAYWRIGHT).href : "playwright");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const server = createServer(async (q, a) => { try { const p = new URL(q.url, "http://x").pathname.replace(/^\/preview\//, "").replace(/^$/, "index.html"); const b = await readFile(join("dist", p)); a.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); a.end(b); } catch { a.writeHead(404); a.end(); } });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`, home = `${origin}/preview/`, browser = await chromium.launch();
const only = process.argv[2] ?? "all", group = (name) => only === "all" || only === name; // rounds, arcade or layout
let bad = 0; const lines = [];
const check = async (name, fn) => { try { const note = await fn(); lines.push(`ok    ${name}${note ? `: ${note}` : ""}`); } catch (e) { bad++; lines.push(`FAIL  ${name}: ${e.message.split("\n").slice(0, 6).join(" ")}`); } };
/** A page that remembers errors, requests and every sound machine it makes. */
const open = async (w, h, { arcade = false, query = "", ...more } = {}) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...more }), log = { errors: [], outside: [] };
  page.on("pageerror", (e) => log.errors.push(e.message)); page.on("console", (m) => m.type() === "error" && log.errors.push(m.text())); page.on("response", (r) => r.status() >= 400 && log.errors.push(`${r.status()} ${r.url()}`)); page.on("request", (r) => !r.url().startsWith(origin) && log.outside.push(r.url()));
  await page.addInitScript((fake) => {
    window.audio = { made: 0, notes: 0 }; window.heard = []; addEventListener("DOMContentLoaded", () => new MutationObserver(() => window.heard.push(document.getElementById("stand").textContent)).observe(document.getElementById("stand"), { childList: true, subtree: true, characterData: true })); const A = window.AudioContext; window.AudioContext = class extends A { constructor() { super(); window.audio.made++; } createOscillator() { window.audio.notes++; return super.createOscillator(); } };
    const P = CanvasRenderingContext2D.prototype, fill = P.fillText, round = P.roundRect; let pill = null; window.tags = []; window.frame = []; // the name tags of the last whole frame
    P.roundRect = function (...a) { pill = a; return round.apply(this, a); }; P.fillText = function (text, ...a) { window.frame.push({ text, x: pill[0], y: pill[1], w: pill[2], h: pill[3] }); return fill.call(this, text, ...a); };
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { window.frame = []; f(t); if (window.frame.length) { window.tags = window.frame; window.seenTags?.push(window.frame); } });
    if (fake) window.GameSwap = { watch(f) { window.push = f; }, move(s) { (window.sent ??= []).push(s); }, open() { window.opened = (window.opened ?? 0) + 1; } };
  }, arcade);
  await page.goto(home + query); await page.waitForFunction(() => window.push || document.querySelector("#left").ariaDisabled === "false"); return { page, log };
};
const said = (page) => page.evaluate(() => Object.fromEntries(["people", "seconds", "unit", "big", "stand", "todo", "say"].map((id) => [id, document.getElementById(id).textContent])));
const resting = (page) => page.evaluate(() => ["left", "right"].map((id) => document.getElementById(id).ariaDisabled === "true"));
const base = { kind: "last", phase: "running", round: 4, players: 3, ready: true, left: 0, right: 0, aim: null, seconds: 8, moves: null, holder: "Ari", won: null, youWon: false, yourSide: null, yourMoves: 0, score: {}, pot: 900, arcade: true, feed: [{ who: "Ari", side: "left", real: true }, { who: "Bo", side: "right", real: false }] };

if (group("arcade")) {
await check("new moves in the feed are found, also a repeated one", () => {
  const m = (who, side = "left") => ({ who, side, real: false }), s = (feed, yourMoves = 0) => ({ ...base, feed, yourMoves });
  assert.deepEqual(news(null, s([m("A")])), []); assert.deepEqual(news(s([]), s([m("A")])).map((f) => f.who), ["A"]); assert.deepEqual(news(s([m("A")]), s([m("A")])), []);
  assert.deepEqual(news(s([m("A"), m("B")]), s([m("D"), m("C"), m("A"), m("B")])).map((f) => f.who), ["C", "D"]);
  const full = Array(8).fill(m("You")); assert.equal(news(s(full, 8), s(full, 9)).length, 1);
});
await check("a lone player does not win, for that player and for everybody else", () => { for (const holder of ["Ari", "You"]) { const w = words({ ...base, phase: "over", holder, players: 1, won: "last" }, 10); assert.equal(w.big, "It hatched!"); assert.equal(`${w.stand} ${w.todo}`, "A win needs two players. The next egg comes in a moment."); } });
await check("a repeated move in a full feed of equal moves", () => {
  const m = (who) => ({ who, side: "left", real: false }), full = Array(8).fill(m("Ari")), s = (o) => ({ ...base, feed: full, ...o });
  assert.deepEqual(news(s({ seconds: 5 }), s({ seconds: 8 })).map((f) => f.who), ["Ari"]); assert.equal(news(s({ seconds: 8 }), s({ seconds: 7 })).length, 0);
  assert.equal(news(s({ phase: "waiting", holder: null, seconds: null }), s({ seconds: 10 })).length, 1, "the first move of a round"); assert.equal(news(s({}), s({ phase: "over", seconds: null })).length, 0); assert.equal(news(s({ phase: "over", seconds: null }), s({ round: 5, phase: "waiting", holder: null, seconds: null })).length, 0);
});
}

// Practice rounds, played to the end. One player waits for the last seconds, one only looks.
if (group("rounds")) {
const rounds = { won: 0, lost: 0 };
await Promise.all([[390, 844, true], [1280, 800, true], [360, 640, false], [1440, 900, true]].map(async ([w, h, tries], n) => check(`practice at ${w}x${h}`, async () => {
  const { page, log } = await open(w, h, n === 0 ? { hasTouch: true, isMobile: true } : {});
  assert.equal(await page.locator("#shop").isVisible(), false, "Swap is hidden in practice"); assert.match((await said(page)).todo, /starts the round/);
  assert.equal((await page.evaluate(() => window.audio)).made, 0, "no sound machine before the first click");
  const press = (side) => n === 0 ? page.locator(`#${side}`).tap() : n === 1 ? page.keyboard.press(side === "left" ? "ArrowLeft" : "ArrowRight") : page.locator(`#${side}`).click();
  await press("left"); assert.match(await page.evaluate(() => window.heard[0]), /has the egg|have the egg/); let now = await said(page); // the computer players may be as fast
  assert.deepEqual(await resting(page), [true, true]); assert.match(now.people, /^Practice · \d players?$/);
  if (n === 1) { assert.equal((await page.evaluate(() => window.audio)).made, 0, "a key does not start the sound"); await page.mouse.click(w / 2, h / 2); await page.waitForFunction(() => window.audio.notes > 0, null, { timeout: 9000 }); } // after a click the next move is heard
  else assert.ok((await page.evaluate(() => window.audio)).notes > 0, "the move is heard");
  const seen = new Set(), until = Date.now() + 75000; let ends = 0, side = "right";
  while (ends < 1 && Date.now() < until) {
    now = await said(page); seen.add(now.stand);
    if (now.big) { ends++; const mine = await page.evaluate(() => document.querySelector("#game").className.includes("won")); assert.equal(mine, now.big === "You won!"); rounds[mine ? "won" : "lost"]++; assert.match(now.todo, /next egg/i); await page.waitForFunction(() => document.querySelector("#big").hidden, null, { timeout: 9000 }); assert.match((await said(page)).stand, /Nobody has/); continue; }
    if (tries && Number(now.seconds) <= 3 && now.stand !== "You have the egg" && !(await resting(page))[0]) { await press(side); side = side === "left" ? "right" : "left"; }
    await page.waitForTimeout(120);
  }
  assert.equal(ends, 1, "the round ends"); assert.deepEqual(log, { errors: [], outside: [] }); await page.close(); return `seen: ${[...seen].join(", ")}`;
})));
await check("practice had both endings", () => { assert.ok(rounds.won && rounds.lost, JSON.stringify(rounds)); return JSON.stringify(rounds); });
}

if (group("arcade")) await check("inside the arcade", async () => {
  const { page, log } = await open(390, 844, { arcade: true }), send = (s) => page.evaluate((x) => window.push(x), { ...base, ...s });
  await send({}); let now = await said(page); assert.equal(now.stand, "Ari has the egg"); assert.equal(now.seconds, "8"); assert.equal(now.people, "3 players"); assert.equal(await page.locator("#shop").isVisible(), true); assert.match(await page.locator("#shop").innerText(), /0\.75% of each swap goes into the prize pot\./);
  await page.click("#swap"); assert.equal(await page.evaluate(() => window.opened), 1);
  await page.click("#right"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("Alt+ArrowLeft").catch(() => {}); assert.deepEqual(await page.evaluate(() => window.sent), ["right", "left"]);
  await send({ ready: false }); await page.click("#left", { force: true }); assert.equal(await page.evaluate(() => window.sent.length), 2, "a resting button sends nothing"); assert.match((await said(page)).todo, /rest/);
  const before = await page.evaluate(() => window.audio.notes); await send({ holder: "Bo", feed: [{ who: "Bo", side: "right", real: true }, ...base.feed], seconds: 10 }); assert.ok(await page.evaluate(() => window.audio.notes) > before, "others are heard");
  await send({ seconds: 1 }); assert.equal((await said(page)).unit, "second left");
  await send({ phase: "over", ready: false, seconds: null, won: "last", holder: "Ari" }); now = await said(page); assert.equal(now.big, "Ari won"); assert.equal(`${now.seconds} ${now.unit}`, "0 seconds left"); assert.equal(await page.locator("#clock").isVisible(), true, "the seconds stay after a round"); assert.match(now.say, /Ari won/);
  await send({ phase: "waiting", round: 5, players: 0, seconds: null, holder: null }); assert.equal((await said(page)).stand, "Nobody has the egg yet");
  await send({ phase: "over", round: 5, ready: false, seconds: null, won: "last", holder: "You", youWon: true }); assert.equal((await said(page)).big, "You won!");
  await page.click("#sound"); assert.equal(await page.getAttribute("#sound", "aria-pressed"), "false"); const quiet = await page.evaluate(() => window.audio.notes); await send({ round: 6, holder: "Ari" }); await send({ round: 6, holder: "Bo", feed: [{ who: "Bo", side: "left", real: true }, ...base.feed] }); assert.equal(await page.evaluate(() => window.audio.notes), quiet, "mute is silent");
  assert.ok(!/win|earn|pay/i.test(await page.locator("#shop").innerText())); assert.deepEqual(log, { errors: [], outside: [] }); await page.close();
});

if (group("arcade")) {
await check("the address cannot change the rules", async () => {
  for (const [query, after] of [["?kind=last&size=2", ""], ["?kind=toy&size=0", ""], ["?a=1&kind=boss&b=2#x", "?a=1&b=2#x"]]) {
    const { page, log } = await open(390, 844, { query }); assert.equal((await said(page)).seconds, "10"); assert.equal(await page.evaluate(() => location.search + location.hash), after);
    await page.click("#left"); const now = await said(page); assert.match(now.stand, /(has|have) the egg/); assert.ok(Number(now.seconds) >= 9, now.seconds); assert.deepEqual(log.errors, []); await page.close();
  }
});
await check("before the first state the page waits", async () => {
  const { page } = await open(390, 844, { arcade: true }); let now = await said(page); assert.equal(now.stand, "Waiting for the round"); assert.match(now.todo, /^Moves open when/); assert.ok(!/\d/.test(now.people + now.seconds), "no numbers yet"); assert.deepEqual(await resting(page), [true, true]);
  await page.waitForTimeout(300); assert.ok(await page.evaluate(() => { const v = document.getElementById("view"); return v.getContext("2d").getImageData(v.width / 2, v.height * 0.6, 1, 1).data[1] > 40; }), "the night is there");
  await page.keyboard.press("ArrowLeft"); assert.equal(await page.evaluate(() => window.sent), undefined);
  await page.evaluate((s) => window.push(s), { ...base, phase: "waiting", players: 0, holder: null, seconds: null, feed: [] }); now = await said(page); assert.deepEqual([now.people, now.seconds, now.stand], ["0 players", "10", "Nobody has the egg yet"]); assert.deepEqual(await resting(page), [false, false]); await page.close();
});
await check("keys are silent before the first click, and a repeated steal is seen and heard", async () => {
  const { page } = await open(390, 844, { arcade: true }), send = (s) => page.evaluate((x) => window.push(x), { ...base, ...s }), feed = Array(8).fill({ who: "Ari", side: "left", real: false });
  await send({ feed, seconds: 6 }); await page.keyboard.press("ArrowLeft"); assert.deepEqual(await page.evaluate(() => window.audio), { made: 0, notes: 0 }); assert.deepEqual(await page.evaluate(() => window.sent), ["left"], "the key still moves");
  await page.click("#right"); await send({ feed, seconds: 5 }); const before = await page.evaluate(() => window.audio.notes); await page.evaluate(() => { window.seenTags = []; }); await send({ feed, seconds: 8 }); assert.ok(await page.evaluate(() => window.audio.notes) > before, "heard");
  await page.waitForTimeout(500); const xs = await page.evaluate(() => window.seenTags.map((f) => f.find((g) => g.text === "Ari").x)); assert.ok(Math.max(...xs) - Math.min(...xs) > 20, "seen"); await page.close();
});
for (const [w, h] of [[390, 844], [360, 640], [580, 360], [1280, 800]]) await check(`name tags apart at ${w}x${h}`, async () => {
  const { page } = await open(w, h, { arcade: true }), send = (s) => page.evaluate((x) => window.push(x), { ...base, ...s }), m = (who, side = "left") => ({ who, side, real: false }); let most = 0, frames = 0;
  await send({ holder: "Pip", feed: [m("Pip")] }); await page.waitForTimeout(700); await page.evaluate(() => { window.seenTags = []; });
  await send({ holder: "Mint", feed: [m("Mint"), m("Moss"), m("Ari"), m("Pip")] }); await page.waitForTimeout(1600);
  await send({ holder: "Long_dragon_name", feed: [m("Long_dragon_name", "right"), m("Another_long_one", "right"), m("Bo", "right"), m("Mint"), m("Moss"), m("Ari"), m("Pip")] }); await page.waitForTimeout(1600);
  const all = await page.evaluate(() => ({ f: window.seenTags, top: document.getElementById("stage").getBoundingClientRect().top, low: document.getElementById("stage").getBoundingClientRect().bottom }));
  for (const f of all.f) { frames++; most = Math.max(most, f.length); for (const a of f) { assert.ok(a.y >= all.top - 1 && a.y + a.h <= all.low + 1 && a.x >= 0 && a.x + a.w <= w, `${a.text} leaves the stage`); for (const b of f) if (a !== b) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, `${a.text} over ${b.text}`); } }
  await page.close(); return `${frames} frames, up to ${most} tags`;
});
await check("forced colours", async () => {
  const { page } = await open(390, 844, { arcade: true, forcedColors: "active", colorScheme: "light" }); await page.evaluate((s) => window.push(s), base);
  const c = await page.evaluate(() => { const s = getComputedStyle(document.getElementById("sound")), probe = document.createElement("i"); probe.style.cssText = "color:ButtonText;background:ButtonFace;forced-color-adjust:none"; document.body.append(probe); const q = getComputedStyle(probe); return [s.color, s.backgroundColor, s.borderTopWidth, document.getElementById("sound").offsetWidth, q.color, q.backgroundColor]; });
  assert.deepEqual(c.slice(0, 2), c.slice(4)); assert.equal(c[2], "2px"); assert.ok(c[3] >= 44);
  const ink = () => page.evaluate(() => getComputedStyle(document.getElementById("left")).color), awake = await ink(); await page.evaluate((s) => window.push(s), { ...base, ready: false }); await page.waitForTimeout(300); assert.notEqual(await ink(), awake, "a resting move looks different"); await page.close(); return `icon ${c[0]} on ${c[1]}`;
});
}

if (group("layout")) await Promise.all([[320, 568], [360, 640], [390, 844], [600, 700], [568, 320], [580, 360], [599, 360], [640, 360], [740, 360], [844, 390], [768, 1024], [1280, 800], [1440, 900], [2560, 1440]].map(([w, h]) => check(`layout at ${w}x${h}`, async () => {
  const { page, log } = await open(w, h, { arcade: true }), send = (s) => page.evaluate((x) => window.push(x), { ...base, ...s }), tops = new Set(); let worst = 99, where = "";
  for (const s of [{}, { holder: "You", ready: false }, { holder: null, phase: "waiting", seconds: null }, { holder: "0x12…9fa", phase: "over", seconds: null, won: "last", ready: false }, { holder: "You", youWon: true, phase: "over", seconds: null, won: "last", ready: false }, { holder: "You", players: 1, phase: "over", seconds: null, won: "last", ready: false }]) {
    await send(s); await page.waitForTimeout(650);
    const r = await page.evaluate(() => {
      const box = (id) => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetWidth) return null; const r = document.createRange(); r.selectNodeContents(e); const q = ["left", "right", "swap", "sound", "stage"].includes(id) ? e.getBoundingClientRect() : r.getBoundingClientRect(); return { id, l: q.left, t: q.top, r: q.right, b: q.bottom }; };
      const ids = ["people", "seconds", "unit", "big", "stand", "todo", "left", "right", "swap", "sound"].map(box).filter(Boolean), stage = box("stage"), hits = [];
      for (const a of ids) for (const b of ids) if (a.id < b.id && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1 && !(a.id === "unit" || b.id === "unit")) hits.push(`${a.id}/${b.id}`);
      const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
      const view = document.getElementById("view"), g = view.getContext("2d"), k = view.width / innerWidth, ratios = ids.filter((i) => ["people", "seconds", "unit", "big", "stand", "todo"].includes(i.id)).map((i) => { const d = g.getImageData(i.l * k, i.t * k, Math.max(1, (i.r - i.l) * k), Math.max(1, (i.b - i.t) * k)).data, L = []; for (let p = 0; p < d.length; p += 16) L.push(lum([d[p], d[p + 1], d[p + 2]])); L.sort((a, b) => a - b); const back = L[Math.floor(L.length * 0.98)], c = getComputedStyle(document.getElementById(i.id)).color.match(/\d+/g).slice(0, 3).map(Number); return [i.id, (lum(c) + 0.05) / (back + 0.05)]; });
      return { wide: document.documentElement.scrollWidth, tall: document.documentElement.scrollHeight, out: ids.filter((i) => i.l < -0.5 || i.r > innerWidth + 0.5 || i.b > innerHeight + 0.5 || i.t < -0.5).map((i) => i.id), hits, top: Math.round(stage.t), small: ids.filter((i) => ["left", "right", "swap", "sound"].includes(i.id) && (i.r - i.l < 44 || i.b - i.t < 44)).map((i) => i.id), ratios };
    });
    assert.ok(r.wide <= w, `scrolls sideways: ${r.wide}`); if (h >= 560 || w >= 560) assert.ok(r.tall <= h, `scrolls down: ${r.tall} in ${JSON.stringify(s)}`), assert.deepEqual(r.out, [], "outside the window"); assert.deepEqual(r.hits, [], "text over text"); assert.deepEqual(r.small, [], "small targets"); tops.add(r.top);
    for (const [id, v] of r.ratios) { assert.ok(v >= (id === "big" || id === "seconds" ? 3 : 4.5), `contrast ${v.toFixed(2)} at ${id}`); if (v < worst) { worst = v; where = id; } } // 3:1 for the two large ones
  }
  assert.equal(tops.size, 1, `the scene moves: ${[...tops]}`); assert.deepEqual(log.errors, []); await page.close(); return `lowest text contrast ${worst.toFixed(1)} (${where})`;
})));

if (group("arcade")) {
await check("keyboard order, focus and less motion", async () => {
  const { page, log } = await open(1280, 800, { arcade: true, reducedMotion: "reduce" }); await page.evaluate((s) => window.push(s), base); const order = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return `${e.id}${c.outlineStyle === "solid" && parseFloat(c.outlineWidth) >= 3 ? "" : " without a ring"}`; })); }
  assert.deepEqual(order, ["sound", "left", "right", "swap"]); await page.locator("#left").focus(); await page.keyboard.press("Enter"); await page.evaluate((s) => window.push(s), { ...base, ready: false, holder: "You" }); assert.equal(await page.evaluate(() => document.activeElement.id), "left", "a resting button keeps the focus"); assert.deepEqual(await page.evaluate(() => window.sent), ["left"]);
  await page.waitForTimeout(600); const still = () => page.evaluate(() => { const v = document.getElementById("view"), d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) n = (n * 31 + d[i]) >>> 0; return n; });
  await page.waitForTimeout(2500); const a = await still(); await page.waitForTimeout(500); assert.equal(await still(), a, "the picture stands still"); assert.deepEqual(log.errors, []); await page.close();
});
await check("frame time", async () => { const { page } = await open(1280, 800); await page.keyboard.press("ArrowLeft"); const ms = await page.evaluate(() => new Promise((ok) => { const t = []; let was = performance.now(); const f = (n) => { t.push(n - was); was = n; if (t.length < 180) requestAnimationFrame(f); else ok(t.sort((a, b) => a - b)[90]); }; requestAnimationFrame(f); })); await page.close(); return `median ${ms.toFixed(1)} ms, software drawing`; });
}

console.log(lines.join("\n")); console.log(bad ? `${bad} failed` : "all passed");
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
