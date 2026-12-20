// Sky Rings — submission entrypoint (Node 22, standard library only).
//
// What it does, in order:
//   1. copies game/ and screenshots/ into the output directory unchanged,
//      so what the judges open is exactly what runs offline in Chrome;
//   2. builds dossier.json with the vendored make.fun helper, capped the
//      same way the scorer caps it, and writes it beside the copies.
//
// Run it locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with:   node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Mirror the scorer: <=4 screenshots of <=256 KiB, game/ <=993 files and
// <=48 MiB, paths <=1000 bytes, dossier source text <=160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
for (const folder of ["game", "screenshots"]) {
  const source = join(here, folder);
  if (!existsSync(source)) throw new Error(`expected ${folder}/ next to main.ts`);
  cpSync(source, join(outDir, folder), { recursive: true });
}

const dossier = buildDossier(outDir, caps);
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`Sky Rings dossier ready: ${dossier.length} bytes in ${outDir}`);
