import { TEAMS, DIV_A, DIV_B } from './data.js';
import { newLeague, leagueTable, simulateWholeLeague, formationsFor, playLeagueRound } from './league.js';
import { cupField, createCup, simulateRest, userResult, CUPS } from './cups.js';

// Modo carreira: Brasileirão (Série A ou B, 38 rodadas) -> copas -> acesso/rebaixamento -> próxima temporada.
const KEY = 'pinliga-careers-v1';

export function loadCareers() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
function saveAll(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
  catch (e) { return false; }
}
export function saveCareer(c) {
  const list = loadCareers();
  const i = list.findIndex(x => x.id === c.id);
  if (i >= 0) list[i] = c; else list.push(c);
  return saveAll(list);
}
export function deleteCareer(id) { saveAll(loadCareers().filter(c => c.id !== id)); }
export function getCareer(id) { return loadCareers().find(c => c.id === id) || null; }

export function newCareer(name, team, formation) {
  const A = DIV_A.slice(), B = DIV_B.slice();
  const div = A.includes(team) ? 'A' : 'B';
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name, team, formation,
    year: 2026, season: 1,
    divs: { A, B }, div,
    phase: 'league',                 // league -> cups -> summary -> (próxima temporada)
    league: newLeague(div === 'A' ? A : B),
    cpuForm: formationsFor(TEAMS.map(t => t.code)),
    cups: [], cupIdx: 0,
    seasonEnd: null,
    history: [],
    trophies: [],
  };
}

// Transferência: o treinador assume outro clube no meio do Brasileirão (não durante as copas).
// Títulos e histórico continuam. Se o novo clube está na outra divisão, a carreira passa a seguir
// aquela liga, que é simulada até a mesma rodada; a liga antiga continua sendo simulada em paralelo.
export function canTransfer(c) { return c.phase === 'league'; }
export function transferCareer(c, team, levels) {
  if (!canTransfer(c) || team === c.team) return false;
  const div = c.divs.A.includes(team) ? 'A' : c.divs.B.includes(team) ? 'B' : null;
  if (!div) return false;
  (c.transfers ||= []).push({ year: c.year, round: c.league.round + 1, from: c.team, to: team });
  if (div !== c.div) {
    let lg = c.otherLeague;
    if (!lg) lg = newLeague(c.divs[div]);
    while (lg.round < c.league.round) playLeagueRound(lg, levels, null, 0, 0);
    c.otherLeague = c.league;
    c.league = lg;
    c.div = div;
  }
  c.team = team;
  return true;
}
// Mantém a outra liga (se existir) na mesma rodada da liga do usuário.
export function syncOtherLeague(c, levels) {
  const o = c.otherLeague;
  if (!o) return;
  while (o.round < c.league.round && o.round < o.schedule.length) playLeagueRound(o, levels, null, 0, 0);
}

// Brasileirão terminou: monta as tabelas finais, a classificação para as copas e cria as copas do usuário.
export function endLeagueSeason(c, levels) {
  const other = c.div === 'A' ? 'B' : 'A';
  const otherLeague = c.otherLeague || newLeague(c.divs[other]);
  simulateWholeLeague(otherLeague, levels);
  c.otherLeague = null;
  const tables = { [c.div]: leagueTable(c.league).map(r => r.code), [other]: leagueTable(otherLeague).map(r => r.code) };
  const A = tables.A, B = tables.B;
  const libBR = A.slice(0, 4), sulBR = A.slice(4, 10);
  const cdb = [...A, ...B.slice(0, 12)];
  const libField = cupField('LIB', levels, null, { libBR });
  const sulField = cupField('SUL', levels, null, { sulBR, exclude: libField });

  const cups = [{ type: 'CDB', cup: createCup('CDB', cupField('CDB', levels, c.team, { cdb }), c.team, c.formation) }];
  if (libBR.includes(c.team)) cups.push({ type: 'LIB', cup: createCup('LIB', libField, c.team, c.formation) });
  else if (sulBR.includes(c.team)) cups.push({ type: 'SUL', cup: createCup('SUL', sulField, c.team, c.formation) });

  // copas que o usuário não joga são simuladas só para o histórico
  const others = {};
  for (const [type, field] of [['LIB', libField], ['SUL', sulField]]) {
    if (cups.some(x => x.type === type)) continue;
    const cup = createCup(type, field, null, c.formation);
    simulateRest(cup, levels);
    others[type] = cup.champion;
  }

  const pos = tables[c.div].indexOf(c.team) + 1;
  c.seasonEnd = { tables, pos, div: c.div, libBR, sulBR, champA: A[0], champB: B[0], otherCupChamps: others };
  c.phase = 'cups';
  c.cups = cups;
  c.cupIdx = 0;
  if (c.div === 'A' && pos === 1) c.trophies.push({ year: c.year, title: 'Brasileirão Série A', team: c.team });
  if (c.div === 'B' && pos === 1) c.trophies.push({ year: c.year, title: 'Brasileirão Série B', team: c.team });
  return c.seasonEnd;
}

// Avança para a próxima copa ou para o resumo da temporada.
export function nextCup(c) {
  const cur = c.cups[c.cupIdx];
  if (cur && cur.cup.champion === c.team) c.trophies.push({ year: c.year, title: CUPS[cur.type].name, team: c.team });
  c.cupIdx++;
  if (c.cupIdx >= c.cups.length) finishSeason(c);
}

function finishSeason(c) {
  const se = c.seasonEnd;
  const { tables } = se;
  let move = null;
  if (se.div === 'A' && tables.A.indexOf(c.team) >= 16) move = 'Rebaixado para a Série B';
  if (se.div === 'B' && tables.B.indexOf(c.team) < 4) move = 'Acesso à Série A';
  const champs = { CDB: null, LIB: se.otherCupChamps.LIB || null, SUL: se.otherCupChamps.SUL || null };
  for (const x of c.cups) champs[x.type] = x.cup.champion;
  c.history.push({
    year: c.year, team: c.team, div: se.div, pos: se.pos, move,
    cups: c.cups.map(x => ({ type: x.type, result: userResult(x.cup, c.team) })),
    champs: { A: se.champA, B: se.champB, ...champs },
  });
  c.phase = 'summary';
}

export function startNextSeason(c) {
  const { tables } = c.seasonEnd;
  const relegated = tables.A.slice(16), promoted = tables.B.slice(0, 4);
  c.divs.A = [...tables.A.slice(0, 16), ...promoted];
  c.divs.B = [...tables.B.slice(4), ...relegated];
  c.div = c.divs.A.includes(c.team) ? 'A' : 'B';
  c.year++; c.season++;
  c.league = newLeague(c.divs[c.div]);
  c.cpuForm = formationsFor(TEAMS.map(t => t.code));
  c.phase = 'league';
  c.cups = []; c.cupIdx = 0; c.seasonEnd = null; c.otherLeague = null;
}
