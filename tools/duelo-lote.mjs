// Roda tools/duelo.mjs em paralelo e resume. Uso: node tools/duelo-lote.mjs <partidas> <nívelHumano> <nívelCPU> [tune.json]
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const [n = 32, lh = 70, lc = 70, tune = ''] = process.argv.slice(2);
const P = Math.min(cpus().length, +n), per = Math.ceil(n / P);
const reg = fileURLToPath(new URL('./register.mjs', import.meta.url)), duel = fileURLToPath(new URL('./duelo.mjs', import.meta.url));
const runs = Array.from({ length: P }, () => new Promise((res, rej) => {
  let buf = '';
  const c = spawn(process.execPath, ['--import', pathToFileURL(reg).href, duel, String(per), String(lh), String(lc), ...(tune ? [tune] : [])]);
  c.stdout.on('data', d => buf += d); c.stderr.pipe(process.stderr);
  c.on('close', code => code ? rej(new Error('falhou')) : res(JSON.parse(buf)));
}));
const all = (await Promise.all(runs)).flat();
const g = [0, 0], w = [0, 0, 0];
for (const [x, y] of all) { g[0] += x; g[1] += y; w[x > y ? 0 : x === y ? 1 : 2]++; }
console.log(`${all.length} jogos  humano ${lh} x CPU ${lc}${tune ? ' [' + tune + ']' : ''}: gols ${(g[0] / all.length).toFixed(2)} x ${(g[1] / all.length).toFixed(2)} | V/E/D humano ${w[0]}/${w[1]}/${w[2]}`);
