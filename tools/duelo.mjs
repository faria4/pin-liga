// "Humano" (time 0: mira perfeita, como com a guia, e um pequeno erro de força) contra a CPU (time 1).
// Uso: node --import ./tools/register.mjs tools/duelo.mjs <partidas> <nívelHumano> <nívelCPU> [tune.json] [--json]
import { readFileSync } from 'node:fs';
import { engine } from '../js/game.js';
import { FORMATIONS } from '../js/data.js';
import { playMatch } from './sim.mjs';
const a = process.argv.slice(2).filter(x => !x.startsWith('--'));
const N = +a[0] || 10, LH = +(a[1] ?? 70), LC = +(a[2] ?? 70);
if (a[3]) Object.assign(engine.TUNE, JSON.parse(readFileSync(a[3], 'utf8')));
const HUMAN = { yaw: 0.002, power: 0.04 };
const forms = Object.keys(FORMATIONS);
const out = [];
for (let i = 0; i < N; i++) {
  const f = [forms[i % forms.length], forms[(i * 7 + 3) % forms.length]];
  const r = playMatch([{ team: LH, gk: LH }, { team: LC, gk: LC }], f, 90, { err: [HUMAN, null] });
  out.push(r.score);
}
process.stdout.write(JSON.stringify(out));
