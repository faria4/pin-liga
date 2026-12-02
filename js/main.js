import { TEAMS, TEAM, FORMATIONS, FORMATION_NAMES, kitCss, resolveKits } from './data.js';
import { Match, unlockAudio } from './game.js';
import {
  defaultLevels, loadLevels, saveLevels, newLeague, loadLeague, saveLeague, clearLeague,
  userMatch, finishRound, standings, simulateMatch,
} from './league.js';

const $ = id => document.getElementById(id);
const MATCH_SECONDS = 90;

let levels = loadLevels();
let league = loadLeague();
let match = null;
let matchCtx = null;

// ---------------- utilidades ----------------
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
function swatch(code, kit) { return `<span class="swatch" style="background:${kitCss(kit || TEAM[code].kit)}"></span>`; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function modal(html, buttons) {
  const box = $('modalBox');
  box.innerHTML = html;
  for (const b of buttons) {
    const el = document.createElement('button');
    el.textContent = b.label; if (b.cls) el.className = b.cls;
    el.addEventListener('click', () => { $('modal').classList.remove('show'); b.fn && b.fn(); });
    box.appendChild(el);
  }
  $('modal').classList.add('show');
}

function goFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || document.fullscreenElement) return;
  try {
    const p = req.call(el);
    if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { });
  } catch (e) { }
}
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------------- menu ----------------
function refreshMenu() {
  $('btnContinue').disabled = !league;
}
$('btnContinue').onclick = () => { unlockAudio(); openHub(); };
$('btnNewLeague').onclick = () => {
  unlockAudio();
  if (league) {
    modal('<h2>Nova liga?</h2><p>A liga atual será apagada.</p>', [
      { label: 'Começar nova liga', cls: 'primary', fn: () => openPick('league') },
      { label: 'Cancelar' },
    ]);
  } else openPick('league');
};
$('btnFriendly').onclick = () => { unlockAudio(); openPick('friendly1'); };
$('btnSettings').onclick = () => openLevels({ saveLabel: 'Salvar', onDone: () => { show('scr-menu'); }, onBack: () => show('scr-menu') });
$('btnFullscreen').onclick = goFullscreen;

// ---------------- escolha de time / esquema ----------------
let pick = { mode: 'league', team: null, opp: null, formation: '4-3-3' };

function openPick(mode) {
  if (mode === 'league' || mode === 'friendly1') pick = { mode, team: null, opp: null, formation: pick.formation || '4-3-3' };
  pick.mode = mode;
  $('pickTitle').textContent = mode === 'friendly2' ? 'Escolha o adversário' : 'Escolha seu time';
  $('formWrap').querySelector('h3').style.display = mode === 'friendly2' ? 'none' : '';
  $('formGrid').style.display = mode === 'friendly2' ? 'none' : '';
  $('formPreview').style.display = mode === 'friendly2' ? 'none' : '';
  renderTeamGrid();
  renderFormGrid();
  updatePickNext();
  show('scr-pick');
}

function renderTeamGrid() {
  const g = $('teamGrid'); g.innerHTML = '';
  for (const t of TEAMS) {
    const b = document.createElement('button');
    b.className = 'team-btn';
    const selected = pick.mode === 'friendly2' ? pick.opp === t.code : pick.team === t.code;
    if (selected) b.classList.add('sel');
    if (pick.mode === 'friendly2' && t.code === pick.team) b.classList.add('disabled');
    b.innerHTML = `${swatch(t.code)}<b>${t.code}</b><small>${esc(t.name)}</small>`;
    b.onclick = () => {
      if (pick.mode === 'friendly2') pick.opp = t.code; else pick.team = t.code;
      renderTeamGrid(); updatePickNext();
    };
    g.appendChild(b);
  }
}

function renderFormGrid() {
  const g = $('formGrid'); g.innerHTML = '';
  for (const f of FORMATION_NAMES) {
    const b = document.createElement('button');
    b.textContent = f; if (f === pick.formation) b.className = 'sel';
    b.onclick = () => { pick.formation = f; renderFormGrid(); };
    g.appendChild(b);
  }
  drawFormation($('formPreview'), pick.formation, pick.team);
}

function drawFormation(cv, form, code) {
  const c = cv.getContext('2d'), w = cv.width, h = cv.height;
  c.fillStyle = '#2f7a36'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5;
  c.strokeRect(6, 6, w - 12, h - 12);
  c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w / 2, h - 6); c.stroke();
  c.beginPath(); c.arc(w / 2, h / 2, 16, 0, Math.PI * 2); c.stroke();
  const kit = code ? TEAM[code].kit : { c1: '#ffd23f' };
  const pts = [{ role: 'GK', x: 0.013, z: 0 }, ...FORMATIONS[form]];
  for (const p of pts) {
    const x = 6 + p.x * (w - 12), y = h / 2 + p.z * 0.8 * (h / 2 - 6);
    const r = p.role === 'DEF' || p.role === 'GK' ? 6 : p.role === 'MID' ? 5 : 4;
    c.fillStyle = p.role === 'GK' ? '#f5d000' : kit.c1; c.strokeStyle = '#fff';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  }
}

function updatePickNext() {
  const ok = pick.mode === 'friendly2' ? !!pick.opp : !!pick.team;
  $('pickNext').disabled = !ok;
  drawFormation($('formPreview'), pick.formation, pick.team);
}

document.querySelector('#scr-pick [data-back]').onclick = () => {
  if (pick.mode === 'friendly2') openPick('friendly1'); else show('scr-menu');
};
$('pickNext').onclick = () => {
  if (pick.mode === 'league') {
    // o jogo exige definir os níveis antes de começar o torneio
    openLevels({
      saveLabel: 'Começar liga',
      onBack: () => openPick('league'),
      onDone: () => {
        league = newLeague(pick.team, pick.formation);
        saveLeague(league);
        openHub();
      },
    });
  } else if (pick.mode === 'friendly1') {
    openPick('friendly2');
  } else {
    const lv = levels || defaultLevels();
    const cpuForm = FORMATION_NAMES[Math.floor(Math.random() * FORMATION_NAMES.length)];
    startMatch({ user: pick.team, opp: pick.opp, userForm: pick.formation, oppForm: cpuForm, levels: lv, league: false });
  }
};

// ---------------- níveis ----------------
let levelsCfg = null;
let draft = null;
function openLevels(cfg) {
  levelsCfg = cfg;
  draft = JSON.parse(JSON.stringify(levels || defaultLevels()));
  $('lvSave').textContent = cfg.saveLabel || 'Salvar';
  renderLevels();
  show('scr-levels');
}
function renderLevels() {
  const list = $('levelsList'); list.innerHTML = '';
  for (const t of TEAMS) {
    const row = document.createElement('div');
    row.className = 'lv-row';
    row.innerHTML = `${swatch(t.code)}<b title="${esc(t.name)}">${t.code}</b>
      <div class="lv-ctrls">
        <span>Time</span><input type="range" min="0" max="100" data-k="team"><input type="number" min="0" max="100" data-k="team">
        <span>Gol.</span><input type="range" min="0" max="100" data-k="gk"><input type="number" min="0" max="100" data-k="gk">
      </div>`;
    for (const inp of row.querySelectorAll('input')) {
      const k = inp.dataset.k;
      inp.value = draft[t.code][k];
      inp.addEventListener('input', () => {
        let v = Math.round(Number(inp.value)); if (!Number.isFinite(v)) v = 0; v = Math.max(0, Math.min(100, v));
        draft[t.code][k] = v;
        for (const o of row.querySelectorAll(`input[data-k="${k}"]`)) if (o !== inp) o.value = v;
      });
      inp.addEventListener('change', () => { inp.value = draft[t.code][k]; });
    }
    list.appendChild(row);
  }
}
$('lvRandom').onclick = () => { for (const t of TEAMS) draft[t.code] = { team: 20 + Math.floor(Math.random() * 80), gk: 20 + Math.floor(Math.random() * 80) }; renderLevels(); };
$('lvAll50').onclick = () => { draft = defaultLevels(); renderLevels(); };
$('lvSave').onclick = () => { levels = draft; saveLevels(levels); levelsCfg.onDone(); };
$('levelsBack').onclick = () => levelsCfg.onBack();

// ---------------- hub da liga ----------------
function openHub() {
  if (!league) { show('scr-menu'); return; }
  if (!levels) levels = defaultLevels();
  renderHub();
  show('scr-hub');
}

function resultsHtml(round, me) {
  return round.map(m => `<div class="res ${m.h === me || m.a === me ? 'me' : ''}"><span class="h">${m.h}</span><span class="s">${m.hg} x ${m.ag}</span><span>${m.a}</span></div>`).join('');
}

function renderHub() {
  const lg = league, total = lg.schedule.length;
  const done = lg.round >= total;
  $('hubTitle').textContent = done ? 'Liga encerrada' : `Rodada ${lg.round + 1} de ${total}`;
  const sel = $('hubForm');
  sel.innerHTML = FORMATION_NAMES.map(f => `<option ${f === lg.formation ? 'selected' : ''}>${f}</option>`).join('');
  sel.onchange = () => { lg.formation = sel.value; saveLeague(lg); };

  const table = standings(lg);
  if (done) {
    const champ = table[0];
    const pos = table.findIndex(r => r.code === lg.userTeam) + 1;
    $('nextCard').innerHTML = `<h3>Campeão</h3><div class="next-match">${swatch(champ.code)} ${champ.code}</div>
      <div class="next-sub">${esc(TEAM[champ.code].name)} • ${champ.P} pts<br>Seu time terminou em ${pos}º</div>`;
    $('hubPlay').textContent = 'Nova liga';
    $('hubPlay').onclick = () => openPick('league');
    $('hubSim').style.display = 'none';
  } else {
    const m = userMatch(lg);
    const opp = m.h === lg.userTeam ? m.a : m.h;
    const home = m.h === lg.userTeam;
    $('nextCard').innerHTML = `<h3>Próximo jogo</h3>
      <div class="next-match">${swatch(m.h)} ${m.h} <span style="color:var(--muted)">x</span> ${m.a} ${swatch(m.a)}</div>
      <div class="next-sub">${esc(TEAM[m.h].name)} x ${esc(TEAM[m.a].name)} • ${home ? 'em casa' : 'fora'}<br>
      Adversário: nível ${levels[opp].team} • goleiro ${levels[opp].gk} • ${lg.cpuForm[opp]}</div>`;
    $('hubPlay').textContent = 'Jogar';
    $('hubPlay').onclick = () => {
      if (isTouch) goFullscreen();
      startMatch({ user: lg.userTeam, opp, userForm: lg.formation, oppForm: lg.cpuForm[opp], levels, league: true });
    };
    $('hubSim').style.display = '';
    $('hubSim').onclick = () => {
      const [hg, ag] = simulateMatch(levels, m.h, m.a);
      const ug = home ? hg : ag, og = home ? ag : hg;
      afterLeagueMatch(ug, og, opp, true);
    };
  }

  const last = lg.round > 0 ? lg.schedule[lg.round - 1] : null;
  $('lastTitle').textContent = last ? `Rodada ${lg.round}` : 'Última rodada';
  $('lastResults').innerHTML = last ? resultsHtml(last, lg.userTeam) : '<span style="color:var(--muted)">Nenhum jogo ainda.</span>';

  $('table').innerHTML = `<thead><tr><th>#</th><th style="text-align:left">Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead><tbody>` +
    table.map((r, i) => `<tr class="${r.code === lg.userTeam ? 'me' : ''} ${i < 4 ? 'g4' : ''} ${i >= table.length - 4 ? 'z4' : ''}">
      <td>${i + 1}</td><td class="t">${swatch(r.code)}${r.code}</td><td><b>${r.P}</b></td><td>${r.J}</td><td>${r.V}</td><td>${r.E}</td><td>${r.D}</td><td>${r.GP}</td><td>${r.GC}</td><td>${r.SG > 0 ? '+' : ''}${r.SG}</td></tr>`).join('') + '</tbody>';
}

$('hubMenu').onclick = () => { refreshMenu(); show('scr-menu'); };
$('hubSettings').onclick = () => openLevels({ saveLabel: 'Salvar', onDone: openHub, onBack: openHub });

function afterLeagueMatch(ug, og, opp, simulated) {
  const roundNo = league.round + 1;
  const round = finishRound(league, levels, ug, og);
  saveLeague(league);
  const me = league.userTeam;
  const res = ug > og ? 'VITÓRIA' : ug < og ? 'DERROTA' : 'EMPATE';
  modal(`<h2>${simulated ? 'Partida simulada' : 'Fim de jogo'} • ${res}</h2>
    <div class="final">${swatch(me)} ${me} ${ug} x ${og} ${opp} ${swatch(opp)}</div>
    <h3>Rodada ${roundNo}</h3><div class="results">${resultsHtml(round, me)}</div>`,
    [{ label: 'Continuar', cls: 'primary', fn: openHub }]);
  renderHub();
}

// ---------------- partida ----------------
function startMatch(ctx) {
  matchCtx = ctx;
  const ut = TEAM[ctx.user], ot = TEAM[ctx.opp];
  const kits = resolveKits(ut, ot);
  show('scr-game');
  $('pauseMenu').classList.remove('show');
  match = new Match({
    canvas: $('gameCanvas'),
    codes: [ctx.user, ctx.opp],
    kits,
    formations: [ctx.userForm, ctx.oppForm],
    levels: [ctx.levels[ctx.user], ctx.levels[ctx.opp]],
    duration: MATCH_SECONDS,
    onEnd: score => endMatch(score),
  });
  setTimeout(() => { $('dragHint').style.opacity = 0; }, 6000);
  $('dragHint').style.opacity = 1;
}

function endMatch(score) {
  if (match) { match.destroy(); match = null; }
  const ctx = matchCtx;
  if (ctx.league) {
    show('scr-hub');
    afterLeagueMatch(score[0], score[1], ctx.opp, false);
  } else {
    show('scr-menu');
    const res = score[0] > score[1] ? 'VITÓRIA' : score[0] < score[1] ? 'DERROTA' : 'EMPATE';
    modal(`<h2>Amistoso • ${res}</h2><div class="final">${swatch(ctx.user)} ${ctx.user} ${score[0]} x ${score[1]} ${ctx.opp} ${swatch(ctx.opp)}</div>`,
      [{ label: 'Jogar de novo', cls: 'primary', fn: () => startMatch(ctx) }, { label: 'Menu' }]);
  }
}

$('pauseBtn').onclick = () => { if (!match) return; match.setPaused(true); $('pauseMenu').classList.add('show'); };
$('pResume').onclick = () => { $('pauseMenu').classList.remove('show'); match && match.setPaused(false); };
$('pQuit').onclick = () => {
  $('pauseMenu').classList.remove('show');
  if (match) { match.destroy(); match = null; }
  if (matchCtx && matchCtx.league) openHub(); else { refreshMenu(); show('scr-menu'); }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && match && !match.paused) { match.setPaused(true); $('pauseMenu').classList.add('show'); }
});

refreshMenu();

// expõe para depuração
window.__pin = { get match() { return match; } };
