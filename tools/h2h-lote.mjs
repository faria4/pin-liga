// Estratégia de outra versão do game.js (time 0) x a atual (time 1), mesma precisão de execução.
// Uso: node tools/h2h-lote.mjs <partidas> <caminho do game.js antigo> [tune.json]
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [n = 64, old, tune] = process.argv.slice(2);
const P = Math.min(cpus().length, +n), per = Math.ceil(n / P);
const reg = pathToFileURL(fileURLToPath(new URL('./register.mjs', import.meta.url))).href, sim = fileURLToPath(new URL('./sim.mjs', import.meta.url));
const extra = ['--json', '--contra=' + pathToFileURL(resolve(old)).href, ...(tune ? ['--tune=' + tune] : [])];
const all = (await Promise.all(Array.from({ length: P }, () => new Promise((res, rej) => {
  let buf = ''; const c = spawn(process.execPath, ['--import', reg, sim, String(per), '70', '70', ...extra]);
  c.stdout.on('data', d => buf += d); c.on('close', code => code ? rej(new Error('falhou')) : res(JSON.parse(buf)));
})))).flat();
const g = [0, 0], w = [0, 0, 0];
for (const r of all) { g[0] += r.score[0]; g[1] += r.score[1]; w[r.score[0] > r.score[1] ? 0 : r.score[0] === r.score[1] ? 1 : 2]++; }
console.log(`${all.length} jogos${tune ? ' [' + tune.split(/[\/]/).pop() + ']' : ''}: antiga ${(g[0] / all.length).toFixed(2)} x ${(g[1] / all.length).toFixed(2)} nova | V/E/D antiga ${w.join('/')}`);
