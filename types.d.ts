// The types for `tsc`. Nothing here reaches the browser.
export interface Move { who: string; side: "left" | "right"; real: boolean }
/** What arcade.js sends. README.md explains each field. */
export interface State {
  kind: string; phase: "waiting" | "running" | "over"; round: number; players: number; ready: boolean; seconds: number | null;
  holder: string | null; won: string | null; youWon: boolean; yourMoves: number; feed: Move[]; arcade: boolean;
}
/** The free part of the window between the words and the buttons, in CSS pixels. */
export interface Stage { x: number; y: number; w: number; h: number }
declare global { interface Window { SETTINGS: { kind: string; size: number }; GameSwap?: unknown } }
