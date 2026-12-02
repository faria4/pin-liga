import { TEAM, DIV_A, DIV_B, FOREIGN } from './data.js';
import { shuffle, simulateMatch, simulateGolden, standings, formationsFor } from './league.js';

// Copas com 32 times: 8 grupos de 4 (turno único), oitavas/quartas/semi em ida e volta
// (sem gol qualificado; empate no agregado = gol de ouro no jogo de volta) e final em jogo único
// (empate = gol de ouro).
export const CUPS = {
  CDB: { name: 'Copa do Brasil' },
  LIB: { name: 'Copa Libertadores' },
  SUL: { name: 'Copa Sul-Americana' },
};
export const STAGES = ['R16', 'QF', 'SF', 'F'];
export const STAGE_NAME = { G: 'Fase de grupos', R16: 'Oitavas de final', QF: 'Quartas de final', SF: 'Semifinal', F: 'Final' };
export const GROUP_LETTERS = 'ABCDEFGH';

const byLevel = levels => (a, b) => (levels[b].team + levels[b].gk * 0.3) - (levels[a].team + levels[a].gk * 0.3);

// ---------------- participantes ----------------
function foreignPick(n, firstPool, exclude = []) {
  const pool = FOREIGN.filter(c => !exclude.includes(c));
  const first = shuffle(pool.filter(c => TEAM[c].pool === firstPool));
  const rest = shuffle(pool.filter(c => TEAM[c].pool !== firstPool));
  return [...first, ...rest].slice(0, n);
}

// Monta os 32 participantes. opts.libBR / opts.sulBR / opts.cdb vêm da carreira (classificação real).
export function cupField(type, levels, user, opts = {}) {
  let field;
  const isBR = user && TEAM[user].country === 'BRA';
  if (type === 'CDB') {
    const base = opts.cdb || [...DIV_A, ...DIV_B.slice().sort(byLevel(levels)).slice(0, 12)];
    field = base.includes(user) || !user ? base.slice() : [...base.slice(0, 31), user];
  } else {
    const nBR = type === 'LIB' ? 4 : 6;
    let br = opts[type === 'LIB' ? 'libBR' : 'sulBR'];
    if (!br) {
      const ranked = DIV_A.slice().sort(byLevel(levels));
      br = type === 'LIB' ? ranked.slice(0, 4) : ranked.slice(4, 10);
    }
    br = br.slice(0, nBR);
    if (isBR && !br.includes(user)) br = [...br.slice(0, nBR - 1), user];
    let foreign = foreignPick(32 - nBR, type === 'LIB' ? 'L' : 'S', opts.exclude || []);
    if (user && !isBR && !foreign.includes(user)) foreign = [...foreign.slice(0, 32 - nBR - 1), user];
    field = [...br, ...foreign];
  }
  return field;
}

// ---------------- criação ----------------
export function createCup(type, codes, user, formation) {
  const t = shuffle(codes.slice());
  const groups = Array.from({ length: 8 }, (_, g) => t.slice(g * 4, g * 4 + 4));
  const pairs = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  const days = [0, 1, 2].map(r => ({
    stage: 'G', label: `Fase de grupos • ${r + 1}ª rodada`,
    matches: groups.flatMap((g, gi) => pairs[r].map(([i, j], k) => {
      const flip = (r + k) % 2 === 1;
      return { h: flip ? g[j] : g[i], a: flip ? g[i] : g[j], hg: null, ag: null, group: gi };
    })),
  }));
  return {
    type, name: CUPS[type].name, user, formation, teams: codes.slice(),
    cpuForm: formationsFor(codes), groups, days, day: 0, ties: {}, champion: null, runnerUp: null,
  };
}

export function groupTable(cup, gi) {
  const ms = cup.days.filter(d => d.stage === 'G').flatMap(d => d.matches).filter(m => m.group === gi);
  return standings(cup.groups[gi], ms);
}

function addStage(cup, stage, pairs) {
  cup.ties[stage] = pairs.map(([a, b]) => ({ a, b, winner: null }));
  if (stage === 'F') {
    const [a, b] = pairs[0];
    cup.days.push({ stage, label: 'Final • jogo único', matches: [{ h: a, a: b, hg: null, ag: null, stage, tie: 0, final: true }] });
  } else {
    cup.days.push({ stage, label: `${STAGE_NAME[stage]} • ida`, matches: pairs.map(([a, b], i) => ({ h: b, a, hg: null, ag: null, stage, tie: i, leg: 1 })) });
    cup.days.push({ stage, label: `${STAGE_NAME[stage]} • volta`, matches: pairs.map(([a, b], i) => ({ h: a, a: b, hg: null, ag: null, stage, tie: i, leg: 2 })) });
  }
}

function leg1Of(cup, m) {
  return cup.days.find(d => d.stage === m.stage && d.matches[0].leg === 1).matches[m.tie];
}

// Gols que cada time do jogo (h, a) já tem no confronto antes deste jogo.
export function priorAggregate(cup, m) {
  if (m.leg !== 2) return { h: 0, a: 0 };
  const l1 = leg1Of(cup, m); // no jogo de ida o mandante era m.a
  return { h: l1.ag, a: l1.hg };
}

// Esse jogo precisa de vencedor? (final, ou volta empatada no agregado)
export function needsWinner(cup, m, hg, ag) {
  if (m.final) return hg === ag;
  if (m.leg === 2) { const p = priorAggregate(cup, m); return p.h + hg === p.a + ag; }
  return false;
}

function simulateCupMatch(cup, m, levels) {
  const [hg, ag] = simulateMatch(levels, m.h, m.a, !!m.final);
  m.hg = hg; m.ag = ag;
  if (needsWinner(cup, m, hg, ag)) {
    if (simulateGolden(levels, m.h, m.a) === 'h') m.hg++; else m.ag++;
    m.golden = true;
  }
}

export const currentDay = cup => cup.days[cup.day] || null;
export const isUserMatch = (m, user) => m.h === user || m.a === user;
export function userMatchOf(cup) {
  const d = currentDay(cup);
  return d ? d.matches.find(m => isUserMatch(m, cup.user)) || null : null;
}

// Joga o dia atual. userRes = { hg, ag, golden } (já orientado como h/a) ou null para simular tudo.
export function playDay(cup, levels, userRes) {
  const d = currentDay(cup);
  if (!d) return null;
  for (const m of d.matches) {
    if (userRes && isUserMatch(m, cup.user)) { m.hg = userRes.hg; m.ag = userRes.ag; m.golden = !!userRes.golden; }
    else simulateCupMatch(cup, m, levels);
  }
  cup.day++;
  advance(cup, d);
  return d;
}

function advance(cup, d) {
  if (d.stage === 'G' && cup.day === 3) {
    const t = cup.groups.map((_, gi) => groupTable(cup, gi).map(r => r.code));
    const pairs = [];
    for (let g = 0; g < 8; g += 2) { pairs.push([t[g][0], t[g + 1][1]]); pairs.push([t[g + 1][0], t[g][1]]); }
    addStage(cup, 'R16', pairs);
    return;
  }
  if (d.stage === 'F') {
    const m = d.matches[0];
    cup.champion = m.hg > m.ag ? m.h : m.a;
    cup.runnerUp = m.hg > m.ag ? m.a : m.h;
    cup.ties.F[0].winner = cup.champion;
    return;
  }
  if (d.stage !== 'G' && d.matches[0].leg === 2) {
    const ties = cup.ties[d.stage];
    for (const m of d.matches) {
      const p = priorAggregate(cup, m);
      const gh = p.h + m.hg, ga = p.a + m.ag;
      ties[m.tie].winner = gh > ga ? m.h : m.a;
      ties[m.tie].agg = { [m.h]: gh, [m.a]: ga };
      ties[m.tie].golden = !!m.golden;
    }
    const next = STAGES[STAGES.indexOf(d.stage) + 1];
    const w = ties.map(t => t.winner);
    const pairs = [];
    for (let i = 0; i < w.length; i += 2) pairs.push([w[i], w[i + 1]]);
    addStage(cup, next, pairs);
  }
}

export function simulateRest(cup, levels) {
  while (!cup.champion) playDay(cup, levels, null);
}

export function userAlive(cup) {
  if (cup.champion) return false;
  const d = currentDay(cup);
  return !!d && d.matches.some(m => isUserMatch(m, cup.user));
}

// Resumo do desempenho do usuário na copa.
export function userResult(cup, user = cup.user) {
  if (cup.champion === user) return 'Campeão';
  if (cup.runnerUp === user) return 'Vice-campeão';
  for (const s of ['SF', 'QF', 'R16']) {
    if (cup.ties[s] && cup.ties[s].some(t => t.a === user || t.b === user)) return `Eliminado na${s === 'R16' ? 's' : s === 'QF' ? 's' : ''} ${STAGE_NAME[s].toLowerCase()}`;
  }
  return 'Eliminado na fase de grupos';
}
