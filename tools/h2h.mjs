// Compara os dois times de um confronto (time 0 = IA antiga, time 1 = IA nova).
import { readFileSync } from 'node:fs';
const res = JSON.parse(readFileSync(process.argv[2]));
let w = [0, 0, 0]; const g = [0, 0];
const ctx = [{}, {}];
for (const r of res) {
  g[0] += r.score[0]; g[1] += r.score[1];
  w[r.score[0] > r.score[1] ? 0 : r.score[0] === r.score[1] ? 1 : 2]++;
  r.log.forEach((e, i) => {
    const c = (ctx[e.team][e.ctx] ||= { n: 0, gf: 0, ga: 0, direct: 0 });
    c.n++; if (e.ev === 'goal' && e.scorer === e.team) c.direct++;
    for (let j = i; j < Math.min(r.log.length, i + 5); j++) if (r.log[j].ev === 'goal') { if (r.log[j].scorer === e.team) c.gf++; else c.ga++; break; }
  });
}
const n = res.length;
console.log(`${n} jogos • IA antiga ${(g[0] / n).toFixed(2)} x ${(g[1] / n).toFixed(2)} IA nova • vitórias antiga ${w[0]}, empates ${w[1]}, vitórias nova ${w[2]}`);
for (const k of ['SAÍDA', 'LATERAL', 'ESCANTEIO', 'TIRO DE META', 'JOGO', 'JOGO2']) {
  const f = t => { const c = ctx[t][k]; return c ? `${(c.n / n).toFixed(1)}/jogo, gol direto ${(100 * c.direct / c.n).toFixed(0)}%, saldo 5 chutes ${(100 * (c.gf - c.ga) / c.n).toFixed(0)}` : '-'; };
  console.log(k.padEnd(13), '| antiga:', f(0).padEnd(42), '| nova:', f(1));
}
