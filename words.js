// @ts-check
// The words on the page, and which moves in the feed are new. No drawing and no sound, so a test can read it.

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").Move} Move */

export const ME = "You";

/** The moves that came since the last state, oldest first. @param {State | null} was @param {State} now @returns {Move[]} */
export function news(was, now) {
  if (!was) return [];
  const key = (/** @type {Move} */ f) => `${f.who}|${f.side}|${f.real}`, old = was.feed.map(key), next = now.feed.map(key);
  let n = 0;
  while (n < next.length && !(old.length && next.slice(n).join() === old.slice(0, next.length - n).join())) n++;
  // When all eight moves in the feed are equal, one more looks like no move at all. This player's own number still tells, and so does a clock that starts or goes up.
  if (n === 0 && next.length >= 8 && now.phase === "running") {
    const mine = now.feed[0].who === ME && now.round === was.round && now.yourMoves > was.yourMoves;
    const clock = now.feed[0].who === now.holder && (now.round !== was.round || was.phase !== "running" || (now.seconds ?? 0) > (was.seconds ?? 99));
    if (mine || clock) n = 1;
  }
  return now.feed.slice(0, n).reverse();
}

/**
 * What the page says for one state. `big` is the headline after a round, and null while the clock runs. `seconds` is always there.
 * @param {State} s @param {number} clock the seconds on a full clock, from the rules
 */
export function words(s, clock) {
  const mine = s.holder === ME, name = s.holder ?? "Nobody";
  const count = s.players === 1 ? "1 player" : `${s.players} players`, people = s.arcade ? count : `Practice · ${count}`; // the others are computer players then
  if (s.phase === "over") {
    const next = "The next egg comes in a moment.", seconds = s.seconds ?? 0;
    if (s.youWon) return { people, seconds, big: "You won!", stand: "You have a new friend.", todo: next };
    if (s.players === 1) return { people, seconds, big: "It hatched!", stand: "A win needs two players.", todo: next }; // the same end for the lone player and everybody who looks on
    if (mine) return { people, seconds, big: "It hatched!", stand: "The round is over.", todo: next };
    return { people, seconds, big: s.holder ? `${name} won` : "It hatched!", stand: s.holder ? `${name} has a new friend.` : "The round is over.", todo: next };
  }
  if (s.phase === "waiting") return { people, seconds: clock, big: null, stand: "Nobody has the egg yet", todo: s.ready ? "Steal it first. Your move starts the round." : "Your wings rest for a moment." };
  if (mine) return { people, seconds: s.seconds ?? 0, big: null, stand: "You have the egg", todo: "Hold on. Another move restarts the clock." };
  return { people, seconds: s.seconds ?? 0, big: null, stand: `${name} has the egg`, todo: s.ready ? "Steal it before it hatches." : "Your wings rest for a moment." };
}
