// @ts-check
// The page: the state from arcade.js goes to the words, the sounds and the world. The player's moves go back to arcade.js.
import { move, settings, subscribe, swap } from "./arcade.js";
import { PLAYS } from "./engine.js";
import { ME, news, words } from "./words.js";
import { hatch, knock, rest, setSound, settle, swoop, wake } from "./sound.js";
import { World } from "./world.js";

/** @typedef {import("./types").State} State */
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const world = new World(/** @type {HTMLCanvasElement} */ ($("view")), calm.matches);
calm.addEventListener("change", () => { world.calm = calm.matches; });
const clock = PLAYS.last.sizes[settings.size] ?? PLAYS.last.sizes[0];

/** @type {State | null} */ let state = null;
/** @param {string} id @param {string} text */
const put = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };

/** @param {State} s */
function show(s) {
  const was = state, moves = news(was, s); state = s;
  for (const m of moves) { world.steal(m.who, m.side); swoop(m.side, m.who === ME); }
  world.see(s);
  const w = words(s, clock);
  put("people", w.people); put("stand", w.stand); put("todo", w.todo);
  put("seconds", String(w.seconds)); put("unit", w.seconds === 1 ? "second left" : "seconds left");
  $("clock").classList.toggle("done", w.big !== null); $("big").hidden = w.big === null; put("big", w.big ?? "");
  $("game").classList.toggle("won", s.phase === "over" && s.youWon);
  put("say", w.big ? `${w.big} ${w.stand} ${w.todo}` : w.stand);
  for (const side of ["left", "right"]) $(side).setAttribute("aria-disabled", String(!s.ready));
  $("shop").hidden = !s.arcade;
  if (!was) return;
  if (s.phase === "over" && was.phase !== "over") hatch(s.youWon);
  else if (s.phase === "waiting" && was.phase === "over") settle();
  else if (s.phase === "running" && !moves.length && s.seconds !== was.seconds && s.seconds !== null && s.seconds > 0 && s.seconds <= 3) knock(s.seconds);
}

/** @param {"left" | "right"} side */
function press(side) {
  const b = $(side); b.classList.add("down"); setTimeout(() => b.classList.remove("down"), 120);
  if (!state?.ready) { rest(); return; }
  world.crouch(); move(side);
}
// Nothing plays before the first real click or tap. It comes here before the button's own work, so that move is heard too. Arrow keys play on without sound.
addEventListener("click", (e) => { if (e.isTrusted) wake(); }, true);
$("left").addEventListener("click", () => press("left"));
$("right").addEventListener("click", () => press("right"));
addEventListener("keydown", (e) => {
  const side = e.key === "ArrowLeft" ? "left" : e.key === "ArrowRight" ? "right" : null;
  if (!side || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); if (!e.repeat) press(side);
});
$("swap").addEventListener("click", () => swap());
$("sound").addEventListener("click", () => {
  const on = $("sound").getAttribute("aria-pressed") !== "true";
  $("sound").setAttribute("aria-pressed", String(on)); setSound(on);
});

// The world fills the window. The nest stands in the free part between the words and the buttons.
const measure = () => { const r = $("stage").getBoundingClientRect(); world.size(innerWidth, innerHeight, { x: r.left, y: r.top, w: r.width, h: r.height }); };
new ResizeObserver(measure).observe($("stage")); addEventListener("resize", measure); addEventListener("scroll", measure, { passive: true });
void document.fonts?.ready.then(measure); measure();
subscribe(show);
/** @param {number} t */
const frame = (t) => { world.draw(t / 1000); requestAnimationFrame(frame); };
requestAnimationFrame(frame);
