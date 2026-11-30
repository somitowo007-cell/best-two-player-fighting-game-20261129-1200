// Neon Clash: Rooftop Rumble — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository to the output directory
// and writes dossier.json there with buildDossier from the vendored kit library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot: string = dirname(fileURLToPath(import.meta.url));
const requestedOut: string = process.env.MAKEFUN_OUTPUT_DIR?.trim() ?? '';
const outDir: string = resolve(requestedOut === '' ? '/output' : requestedOut);

function copyTree(name: string): void {
  const src: string = join(repoRoot, name);
  const dst: string = join(outDir, name);
  if (!existsSync(src)) {
    throw new Error(`main.ts: missing ${name}/ in repository at ${src}`);
  }
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier: Uint8Array = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json written (${dossier.length} bytes) to ${outDir}`);
