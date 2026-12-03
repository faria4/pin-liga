// Roda o simulador em paralelo (um processo por núcleo) e imprime o resumo.
// Uso: node tools/batch.mjs <partidas> <nívelA> <nívelB> [--regra-antiga] [--out arquivo.json]
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { report } from './report.mjs';
const a = process.argv.slice(2);
const outIdx = a.indexOf('--out'); const out = outIdx >= 0 ? a.splice(outIdx, 2)[1] : null;
const [n = 20, l0 = 70, l1 = 70] = a.filter(x => !x.startsWith('--')).map(Number);
const extra = a.filter(x => x.startsWith('--'));
const P = cpus().length, per = Math.ceil(n / P);
const runs = Array.from({ length: P }, () => new Promise((res, rej) => {
  let buf = '';
  const c = spawn(process.execPath, ['--import', new URL('./register.mjs', import.meta.url).pathname, new URL('./sim.mjs', import.meta.url).pathname, String(per), String(l0), String(l1), '--json', ...extra]);
  c.stdout.on('data', d => buf += d); c.stderr.pipe(process.stderr);
  c.on('close', code => code ? rej(new Error('falhou')) : res(JSON.parse(buf)));
}));
const all = (await Promise.all(runs)).flat();
if (out) writeFileSync(out, JSON.stringify(all));
console.log(report(all));
