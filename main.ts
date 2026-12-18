// Tidebound Duels hand-in program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit library, exactly as
// the bounty rules describe. Deterministic: same repo, same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });

// Caps from the kit starter main.ts: the scorer refuses more than
// 4 screenshots, one over 256 KiB, or an oversized game tree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const dossier = buildDossier(out, caps);
writeFileSync(join(out, "dossier.json"), dossier);

// A short receipt in the log: what was handed in, counted from disk.
const shotCount = existsSync(join(out, "screenshots"))
  ? readdirSync(join(out, "screenshots")).length
  : 0;
console.log("Tidebound Duels: game, screenshots and dossier written to", out);
console.log(`screenshots handed in: ${shotCount} (title, table, victory, defeat)`);
console.log("open game/index.html in a desktop browser to play the duel");
