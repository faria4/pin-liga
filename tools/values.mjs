// Estima, a partir dos lances simulados, o valor de cada situação:
// 100 x (P(próximo gol é nosso) - P(é deles)) dentro dos próximos K chutes.
import { readFileSync } from 'node:fs';
const files = process.argv.slice(2).filter(f => !f.startsWith('--'));
const K = 10, HALF_L = 35, L = 70;
const res = files.flatMap(f => JSON.parse(readFileSync(f)));
const prog = (team, x) => Math.min(1, Math.max(0, ((team === 0 ? 1 : -1) * x + HALF_L) / L));
const B = {}; const fit = [];
const add = (key, v) => { const b = (B[key] ||= { n: 0, s: 0, s2: 0 }); b.n++; b.s += v; b.s2 += v * v; };
for (const { log } of res) {
  log.forEach((e, i) => {
    let v = 0;
    for (let j = i; j < Math.min(log.length, i + K); j++) if (log[j].ev === 'goal') { v = log[j].scorer === e.team ? 100 : -100; break; }
    const u = prog(e.team, e.from.x);
    const ub = Math.min(4, Math.floor(u * 5));
    const zb = Math.abs(e.from.z) > 15 ? 'aberto' : Math.abs(e.from.z) > 7 ? 'meio' : 'centro';
    if (e.ctx === 'JOGO') { add(`JOGO u${ub}`, v); add(`JOGO u${ub} ${zb}`, v); }
    else if (e.ctx === 'LATERAL') add(`LATERAL u${ub}`, v);
    else if (e.ctx === 'JOGO2') { add(`JOGO2 q${Math.min(3, Math.floor((e.q ?? 0) / 0.1))}`, v); add(`JOGO2 u${ub}`, v); fit.push([e.q ?? 0, u, v]); }
    else add(e.ctx, v);
  });
}
for (const [k, b] of Object.entries(B).sort()) {
  const m = b.s / b.n, se = Math.sqrt(Math.max(0, b.s2 / b.n - m * m) / b.n);
  console.log(k.padEnd(24), String(b.n).padStart(5), m.toFixed(1).padStart(7), '±', se.toFixed(1));
}

// regressão linear do valor do 2º toque: v = a*q + b + c*u
if (fit.length > 20) {
  const X = fit.map(([q, u]) => [q, 1, u]), y = fit.map(f => f[2]);
  const XtX = [[0,0,0],[0,0,0],[0,0,0]], Xty = [0,0,0];
  X.forEach((r, i) => { for (let a = 0; a < 3; a++) { Xty[a] += r[a] * y[i]; for (let b = 0; b < 3; b++) XtX[a][b] += r[a] * r[b]; } });
  const M = XtX.map((r, i) => [...r, Xty[i]]);
  for (let i = 0; i < 3; i++) { let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < 3; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; } }
  console.log('2º toque: v = %s*q + %s + %s*u', ...M.map((r, i) => (r[3] / r[i]).toFixed(1)));
}
