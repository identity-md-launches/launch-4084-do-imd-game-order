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
const open = async (w, h, { arcade = false, ...more } = {}) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...more }), log = { errors: [], outside: [] };
  page.on("pageerror", (e) => log.errors.push(e.message)); page.on("console", (m) => m.type() === "error" && log.errors.push(m.text())); page.on("response", (r) => r.status() >= 400 && log.errors.push(`${r.status()} ${r.url()}`)); page.on("request", (r) => !r.url().startsWith(origin) && log.outside.push(r.url()));
  await page.addInitScript((fake) => {
    window.audio = { made: 0, notes: 0 }; window.heard = []; addEventListener("DOMContentLoaded", () => new MutationObserver(() => window.heard.push(document.getElementById("stand").textContent)).observe(document.getElementById("stand"), { childList: true, subtree: true, characterData: true })); const A = window.AudioContext; window.AudioContext = class extends A { constructor() { super(); window.audio.made++; } createOscillator() { window.audio.notes++; return super.createOscillator(); } };
    if (fake) window.GameSwap = { watch(f) { window.push = f; }, move(s) { (window.sent ??= []).push(s); }, open() { window.opened = (window.opened ?? 0) + 1; } };
  }, arcade);
  await page.goto(home); await page.waitForFunction(() => window.push || document.querySelector("#left").ariaDisabled === "false"); return { page, log };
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
await check("the words for a player who was alone", () => assert.match(words({ ...base, phase: "over", holder: "You", players: 1, won: "last" }, 10).stand, /only player/));
}

// Practice rounds, played to the end. One player waits for the last seconds, one only looks.
if (group("rounds")) {
const rounds = { won: 0, lost: 0 };
await Promise.all([[390, 844, true], [1280, 800, true], [360, 640, false], [1440, 900, true]].map(async ([w, h, tries], n) => check(`practice at ${w}x${h}`, async () => {
  const { page, log } = await open(w, h, n === 0 ? { hasTouch: true, isMobile: true } : {});
  assert.equal(await page.locator("#shop").isVisible(), false, "Swap is hidden in practice"); assert.match((await said(page)).todo, /starts the round/);
  assert.equal((await page.evaluate(() => window.audio)).made, 0, "no sound machine before the first click");
  const press = (side) => n === 0 ? page.locator(`#${side}`).tap() : n === 1 ? page.keyboard.press(side === "left" ? "ArrowLeft" : "ArrowRight") : page.locator(`#${side}`).click();
  await press("left"); assert.match(await page.evaluate(() => window.heard[0]), /has the egg|have the egg/); let now = await said(page); // the computer players may be as fast assert.deepEqual(await resting(page), [true, true]); assert.ok((await page.evaluate(() => window.audio)).notes > 0, "the move is heard");
  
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
  await send({ phase: "over", ready: false, seconds: null, won: "last", holder: "Ari" }); now = await said(page); assert.equal(now.big, "Ari won"); assert.match(now.say, /Ari won/);
  await send({ phase: "waiting", round: 5, players: 0, seconds: null, holder: null }); assert.equal((await said(page)).stand, "Nobody has the egg yet");
  await send({ phase: "over", round: 5, ready: false, seconds: null, won: "last", holder: "You", youWon: true }); assert.equal((await said(page)).big, "You won!");
  await page.click("#sound"); assert.equal(await page.getAttribute("#sound", "aria-pressed"), "false"); const quiet = await page.evaluate(() => window.audio.notes); await send({ round: 6, holder: "Ari" }); await send({ round: 6, holder: "Bo", feed: [{ who: "Bo", side: "left", real: true }, ...base.feed] }); assert.equal(await page.evaluate(() => window.audio.notes), quiet, "mute is silent");
  assert.ok(!/win|earn|pay/i.test(await page.locator("#shop").innerText())); assert.deepEqual(log, { errors: [], outside: [] }); await page.close();
});

if (group("layout")) await Promise.all([[320, 568], [360, 640], [390, 844], [600, 700], [740, 360], [844, 390], [768, 1024], [1280, 800], [1440, 900], [2560, 1440]].map(([w, h]) => check(`layout at ${w}x${h}`, async () => {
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
    assert.ok(r.wide <= w, `scrolls sideways: ${r.wide}`); if (h >= 560 || w >= 600) assert.ok(r.tall <= h, `scrolls down: ${r.tall}`), assert.deepEqual(r.out, [], "outside the window"); assert.deepEqual(r.hits, [], "text over text"); assert.deepEqual(r.small, [], "small targets"); tops.add(r.top);
    for (const [id, v] of r.ratios) if (v < worst) { worst = v; where = id; }
  }
  assert.equal(tops.size, 1, `the scene moves: ${[...tops]}`); assert.ok(worst >= 4.5, `contrast ${worst.toFixed(2)} at ${where}`); assert.deepEqual(log.errors, []); await page.close(); return `lowest text contrast ${worst.toFixed(1)} (${where})`;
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
