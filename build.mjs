// The production build: `node build.mjs`. It needs Node only and installs nothing.
// It checks the source, then writes the finished static site to dist/.
import { cp, mkdir, readFile, rm, stat } from "node:fs/promises";

const FILES = ["index.html", "style.css", "game.js", "world.js", "art.js", "sound.js", "words.js", "arcade.js", "engine.js", "favicon.svg", "cover.webp", "fonts", "LICENSE"];
const wrong = [], text = Object.fromEntries(await Promise.all(FILES.filter((f) => /\.(html|css|js|svg)$/.test(f)).map(async (f) => [f, await readFile(f, "utf8")])));
if (!text["index.html"].includes('window.SETTINGS = { kind: "last", size: 0 };')) wrong.push("index.html: the settings must be kind last, size 0");
for (const [file, body] of Object.entries(text)) {
  for (const url of body.match(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z0-9./-]+/gi) ?? []) if (!url.startsWith("http://www.w3.org/")) wrong.push(`${file}: an address outside the site, ${url}`);
  for (const [, ref] of body.matchAll(/(?:(?:src|href|content)="|url\("|from ")(\.?\/[^"]+)"/g)) {
    if (ref.startsWith("/")) wrong.push(`${file}: ${ref} is not a relative path`);
    else if (!FILES.includes(ref.slice(2).split("/")[0])) wrong.push(`${file}: ${ref} is not in the build`);
    else await stat(ref).catch(() => wrong.push(`${file}: ${ref} does not exist`));
  }
}
if (wrong.length) { console.error(wrong.join("\n")); process.exit(1); }
await rm("dist", { recursive: true, force: true }); await mkdir("dist");
for (const f of FILES) await cp(f, `dist/${f}`, { recursive: true });
console.log(`dist/ is ready: ${FILES.length} entries`);
