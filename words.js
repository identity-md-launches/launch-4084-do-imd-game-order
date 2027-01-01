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
  // Eight equal moves in a row look like no move at all. This player's own number still tells.
  if (n === 0 && now.feed[0]?.who === ME && now.round === was.round && now.yourMoves > was.yourMoves) n = 1;
  return now.feed.slice(0, n).reverse();
}

/**
 * What the page says for one state. `big` is the headline after a round, and null while the clock is there.
 * @param {State} s @param {number} clock the seconds on a full clock, from the rules
 */
export function words(s, clock) {
  const mine = s.holder === ME, name = s.holder ?? "Nobody";
  const people = s.players === 1 ? "1 player" : `${s.players} players`;
  if (s.phase === "over") {
    const next = "The next egg comes in a moment.";
    if (s.youWon) return { people, seconds: null, big: "You won!", stand: "You have a new friend.", todo: next };
    if (mine) return { people, seconds: null, big: "It hatched!", stand: s.players > 1 ? "The round is over." : "You were the only player.", todo: s.players > 1 ? next : "A win needs two. The next egg comes in a moment." };
    return { people, seconds: null, big: s.holder ? `${name} won` : "It hatched!", stand: s.holder ? `${name} has a new friend.` : "The round is over.", todo: next };
  }
  if (s.phase === "waiting") return { people, seconds: clock, big: null, stand: "Nobody has the egg yet", todo: s.ready ? "Steal it first. Your move starts the round." : "Your wings rest for a moment." };
  if (mine) return { people, seconds: s.seconds, big: null, stand: "You have the egg", todo: "Hold on. Another move restarts the clock." };
  return { people, seconds: s.seconds, big: null, stand: `${name} has the egg`, todo: s.ready ? "Steal it before it hatches." : "Your wings rest for a moment." };
}
