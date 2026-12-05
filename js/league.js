import { TEAMS, randomFormation } from './data.js';

const LEVELS_KEY = 'pinliga-levels-v1';

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

// ---------------- Níveis ----------------
export function defaultLevels() { return Object.fromEntries(TEAMS.map(t => [t.code, { team: t.level, gk: t.gkLevel }])); }
export function loadLevels() {
  try {
    const s = JSON.parse(localStorage.getItem(LEVELS_KEY));
    if (s) return { ...defaultLevels(), ...s };
  } catch (e) { }
  return defaultLevels();
}
export function hasSavedLevels() { try { return !!localStorage.getItem(LEVELS_KEY); } catch (e) { return false; } }
export function saveLevels(lv) { try { localStorage.setItem(LEVELS_KEY, JSON.stringify(lv)); } catch (e) { } }

// ---------------- Tabela de jogos (turno e returno, sorteio aleatório) ----------------
export function makeSchedule(codes) {
  const n = codes.length;
  const arr = shuffle(codes.slice());
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      let h = arr[i], a = arr[n - 1 - i];
      if ((r + i) % 2 === 1) [h, a] = [a, h];
      round.push({ h, a });
    }
    rounds.push(round);
    arr.splice(1, 0, arr.pop()); // rotação (método do círculo)
  }
  const first = shuffle(rounds.map(r => r.map(m => ({ ...m }))));
  const second = shuffle(rounds.map(r => r.map(m => ({ h: m.a, a: m.h }))));
  return [...first, ...second].map(r => shuffle(r).map(m => ({ ...m, hg: null, ag: null })));
}

// ---------------- Simulação CPU x CPU ----------------
// Gols ~ Poisson. A média depende da diferença entre o ataque (nível do time) e a defesa
// (nível do time + goleiro) do adversário, com uma "forma do dia" aleatória para permitir zebras.
export function simulateMatch(levels, h, a, neutral = false) {
  const H = levels[h], A = levels[a];
  const formH = gauss() * 10, formA = gauss() * 10;
  const atkH = H.team + formH, atkA = A.team + formA;
  const defH = 0.65 * (H.team + formH) + 0.35 * H.gk;
  const defA = 0.65 * (A.team + formA) + 0.35 * A.gk;
  const home = neutral ? 1 : 1.08;
  const lh = Math.min(3.6, Math.max(0.2, 1.25 * Math.exp(0.017 * (atkH - defA)) * home));
  const la = Math.min(3.6, Math.max(0.2, 1.25 * Math.exp(0.017 * (atkA - defH)) / home));
  return [Math.min(9, poisson(lh)), Math.min(9, poisson(la))];
}

// Gol de ouro simulado: devolve 'h' ou 'a'.
export function simulateGolden(levels, h, a) {
  const s = c => levels[c].team * 0.7 + levels[c].gk * 0.3;
  const p = 1 / (1 + Math.exp(-(s(h) - s(a)) / 14));
  return Math.random() < p ? 'h' : 'a';
}

// ---------------- Liga ----------------
export function newLeague(codes) {
  return { codes: codes.slice(), schedule: makeSchedule(codes), round: 0 };
}

export function userMatchIn(round, user) {
  return round ? round.find(m => m.h === user || m.a === user) : null;
}

// Registra o placar do jogo do usuário e simula o restante da rodada.
export function playLeagueRound(lg, levels, user, ug, og) {
  const r = lg.schedule[lg.round];
  for (const m of r) {
    if (m.h === user) { m.hg = ug; m.ag = og; }
    else if (m.a === user) { m.hg = og; m.ag = ug; }
    else { const [x, y] = simulateMatch(levels, m.h, m.a); m.hg = x; m.ag = y; }
  }
  lg.round++;
  return r;
}

export function simulateWholeLeague(lg, levels) {
  while (lg.round < lg.schedule.length) playLeagueRound(lg, levels, null, 0, 0);
}

// Sorteio estável: o mesmo campeonato sempre dá o mesmo resultado (a tabela não "pula" ao ser redesenhada),
// mas cada campeonato tem o seu sorteio, porque a semente vem dos confrontos sorteados no calendário.
function lotKey(code, seed) {
  let h = 2166136261;
  const s = seed + '|' + code;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Classificação: pontos, saldo de gols, vitórias, gols marcados, gols sofridos (menos é melhor) e sorteio.
export function standings(codes, matches) {
  const t = Object.fromEntries(codes.map(c => [c, { code: c, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, SG: 0 }]));
  for (const m of matches) {
    if (m.hg === null || m.hg === undefined) continue;
    const H = t[m.h], A = t[m.a];
    if (!H || !A) continue;
    H.J++; A.J++; H.GP += m.hg; H.GC += m.ag; A.GP += m.ag; A.GC += m.hg;
    if (m.hg > m.ag) { H.V++; A.D++; H.P += 3; }
    else if (m.hg < m.ag) { A.V++; H.D++; A.P += 3; }
    else { H.E++; A.E++; H.P++; A.P++; }
  }
  const list = Object.values(t);
  for (const x of list) x.SG = x.GP - x.GC;
  const seed = matches.slice(0, 4).map(m => m.h + m.a).join('');
  for (const x of list) x.lot = lotKey(x.code, seed);
  list.sort((a, b) => b.P - a.P || b.SG - a.SG || b.V - a.V || b.GP - a.GP || a.GC - b.GC || a.lot - b.lot);
  return list;
}
export const leagueTable = lg => standings(lg.codes, lg.schedule.flat());

export function formationsFor(codes) { return Object.fromEntries(codes.map(c => [c, randomFormation()])); }
