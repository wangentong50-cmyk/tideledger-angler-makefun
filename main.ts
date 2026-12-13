// Tideledger Angler entry program (Node 22+, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html, style.css and ES modules under game/src/, no
// library and no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, using the vendored make.fun library.
//
// Tideledger Angler is a fishing game with a content system at its core: six
// unlockable waters from Willow Pond to the Midnight Abyss Pier, 36 species with
// rarity/weight/value/fight patterns, a day-season-weather simulation that shifts
// what bites, rod/reel/line/lure/bait tackle and a coin economy, charge-and-release
// casting, bite-timing hooksets, a tension-zone reeling fight, harbourmaster
// contracts, a species codex, achievements, a daily seeded tournament against
// named rivals, synthesized WebAudio and a localStorage save.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a dossier text budget the entry must fit inside.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Tideledger Angler dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
