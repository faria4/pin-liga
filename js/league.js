import { TEAMS, FORMATION_NAMES } from './data.js';

const LEVELS_KEY = 'pinliga-levels-v1';
const LEAGUE_KEY = 'pinliga-league-v1';

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

// ---------------- Níveis ----------------
export function defaultLevels() { return Object.fromEntries(TEAMS.map(t => [t.code, { team: 50, gk: 50 }])); }
export function loadLevels() {
  try { const s = JSON.parse(localStorage.getItem(LEVELS_KEY)); if (s) return { ...defaultLevels(), ...s }; } catch (e) { }
  return null;
}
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
export function simulateMatch(levels, h, a) {
  const H = levels[h], A = levels[a];
  const formH = gauss() * 10, formA = gauss() * 10;
  const atkH = H.team + formH, atkA = A.team + formA;
  const defH = 0.65 * (H.team + formH) + 0.35 * H.gk;
  const defA = 0.65 * (A.team + formA) + 0.35 * A.gk;
  const lh = Math.min(3.6, Math.max(0.2, 1.25 * Math.exp(0.017 * (atkH - defA)) * 1.08));
  const la = Math.min(3.6, Math.max(0.2, 1.25 * Math.exp(0.017 * (atkA - defH)) / 1.08));
  return [Math.min(9, poisson(lh)), Math.min(9, poisson(la))];
}

// ---------------- Liga ----------------
export function newLeague(userTeam, formation) {
  const codes = TEAMS.map(t => t.code);
  const cpuForm = Object.fromEntries(codes.map(c => [c, FORMATION_NAMES[Math.floor(Math.random() * FORMATION_NAMES.length)]]));
  return { userTeam, formation, cpuForm, schedule: makeSchedule(codes), round: 0, created: Date.now() };
}
export function loadLeague() { try { return JSON.parse(localStorage.getItem(LEAGUE_KEY)); } catch (e) { return null; } }
export function saveLeague(lg) { try { localStorage.setItem(LEAGUE_KEY, JSON.stringify(lg)); } catch (e) { } }
export function clearLeague() { try { localStorage.removeItem(LEAGUE_KEY); } catch (e) { } }

export function userMatch(lg) {
  const r = lg.schedule[lg.round];
  if (!r) return null;
  return r.find(m => m.h === lg.userTeam || m.a === lg.userTeam);
}

// Registra o placar do jogo do usuário e simula o restante da rodada.
export function finishRound(lg, levels, userGoals, oppGoals) {
  const r = lg.schedule[lg.round];
  for (const m of r) {
    if (m.h === lg.userTeam) { m.hg = userGoals; m.ag = oppGoals; }
    else if (m.a === lg.userTeam) { m.hg = oppGoals; m.ag = userGoals; }
    else { const [x, y] = simulateMatch(levels, m.h, m.a); m.hg = x; m.ag = y; }
  }
  lg.round++;
  return r;
}

// Classificação: pontos, saldo de gols, gols marcados, gols sofridos (menos é melhor).
export function standings(lg) {
  const t = Object.fromEntries(TEAMS.map(x => [x.code, { code: x.code, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, SG: 0 }]));
  for (const r of lg.schedule) for (const m of r) {
    if (m.hg === null) continue;
    const H = t[m.h], A = t[m.a];
    H.J++; A.J++; H.GP += m.hg; H.GC += m.ag; A.GP += m.ag; A.GC += m.hg;
    if (m.hg > m.ag) { H.V++; A.D++; H.P += 3; }
    else if (m.hg < m.ag) { A.V++; H.D++; A.P += 3; }
    else { H.E++; A.E++; H.P++; A.P++; }
  }
  const list = Object.values(t);
  for (const x of list) x.SG = x.GP - x.GC;
  list.sort((a, b) => b.P - a.P || b.SG - a.SG || b.GP - a.GP || a.GC - b.GC || a.code.localeCompare(b.code));
  return list;
}
