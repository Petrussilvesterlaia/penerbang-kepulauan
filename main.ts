// Penerbang Kepulauan — main.ts (Node 22, standard library only).
//
// Program penyerahan entri: menyalin game/ dan screenshots/ dari samping
// berkas ini ke /output (atau MAKEFUN_OUTPUT_DIR di luar grader), lalu
// menulis /output/dossier.json memakai buildDossier dari vendor/makefun-game.ts.
// Deterministik: dua kali jalan menulis byte yang sama — tidak ada waktu,
// tidak ada acak, hanya salinan berkas dan dossier yang dihitung dari isinya.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps milik scorer (reference/gate.json): hanya text_max_bytes yang membentuk
// byte dossier; caps lain menolak entri yang scorer pun akan menolak
// (lebih dari 4 screenshot atau satu di atas 256 KiB; lebih dari 993 entri
// game/ atau 48 MiB berkas game, atau path game/ di atas 1000 byte).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
