// Resumo estatístico das partidas simuladas.
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');

export function report(results, horizon = 5) {
  const goals = results.reduce((s, r) => s + r.score[0] + r.score[1], 0);
  const kicks = results.reduce((s, r) => s + r.log.length, 0);
  const ctx = {};
  for (const { log } of results) {
    log.forEach((e, i) => {
      const c = (ctx[e.ctx] ||= { n: 0, plan: {}, out: {}, gf: 0, ga: 0, direct: 0 });
      c.n++;
      c.plan[e.kind] = (c.plan[e.kind] || 0) + 1;
      let o = e.ev === 'goal' ? (e.scorer === e.team ? 'gol a favor' : 'gol contra') : e.ev === 'stop' ? 'parou' : `${e.restart} ${e.restartTeam === e.team ? 'nosso' : 'deles'}`;
      c.out[o] = (c.out[o] || 0) + 1;
      if (e.ev === 'goal' && e.scorer === e.team) c.direct++;
      for (let j = i; j < Math.min(log.length, i + horizon); j++) {
        if (log[j].ev === 'goal') { if (log[j].scorer === e.team) c.gf++; else c.ga++; break; }
      }
    });
  }
  const lines = [];
  lines.push(`${results.length} partidas • ${(goals / results.length).toFixed(2)} gols/jogo • ${(kicks / results.length).toFixed(1)} chutes/jogo`);
  lines.push(`placar médio por time: ${(results.reduce((s, r) => s + r.score[0], 0) / results.length).toFixed(2)} x ${(results.reduce((s, r) => s + r.score[1], 0) / results.length).toFixed(2)}`);
  for (const [k, c] of Object.entries(ctx).sort((a, b) => b[1].n - a[1].n)) {
    lines.push(`\n[${k}] ${c.n} lances (${(c.n / results.length).toFixed(1)}/jogo) • gol direto ${pct(c.direct, c.n)} • em ${horizon} chutes: a favor ${pct(c.gf, c.n)}, contra ${pct(c.ga, c.n)} • saldo ${(100 * (c.gf - c.ga) / c.n).toFixed(1)}`);
    lines.push('  plano: ' + Object.entries(c.plan).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${pct(b, c.n)}`).join(', '));
    lines.push('  resultado: ' + Object.entries(c.out).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${pct(b, c.n)}`).join(', '));
  }
  return lines.join('\n');
}
