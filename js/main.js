import { TEAMS, TEAM, FORMATIONS, FORMATION_NAMES, COUNTRY_NAME, FINAL_STADIUM, kitCss, resolveKits, randomFormation } from './data.js';
import { Match, unlockAudio } from './game.js';
import { loadLevels, saveLevels, defaultLevels, simulateMatch, userMatchIn, playLeagueRound, leagueTable } from './league.js';
import { CUPS, STAGES, STAGE_NAME, GROUP_LETTERS, cupField, createCup, groupTable, currentDay, userMatchOf, playDay, needsWinner, priorAggregate, simulateRest, userAlive, userResult } from './cups.js';
import { loadCareers, saveCareer, deleteCareer, getCareer, newCareer, endLeagueSeason, nextCup, startNextSeason, canTransfer, transferCareer, syncOtherLeague } from './career.js';

const $ = id => document.getElementById(id);
const MATCH_SECONDS = 90;
const CUP_KEY = 'pinliga-cup-v1';
const DIV_LABEL = { A: 'Série A', B: 'Série B', X: 'Exterior' };

let levels = loadLevels();
let ctx = null;          // { kind: 'career', c } | { kind: 'cup', cup }
let match = null, matchCtx = null;
let hubTab = null;

// ---------------- utilidades ----------------
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
function swatch(code, kit) { return `<span class="swatch" style="background:${kitCss(kit || TEAM[code].kit)}"></span>`; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const tname = c => esc(TEAM[c].name);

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
function confirmModal(title, text, okLabel, fn) {
  modal(`<h2>${title}</h2><p>${text}</p>`, [{ label: okLabel, cls: 'primary danger', fn }, { label: 'Cancelar' }]);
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

function loadCup() { try { return JSON.parse(localStorage.getItem(CUP_KEY)); } catch (e) { return null; } }
function saveCup(cup) { try { localStorage.setItem(CUP_KEY, JSON.stringify(cup)); } catch (e) { } }

// ---------------- menu ----------------
$('btnCareer').onclick = () => { unlockAudio(); openCareers(); };
$('btnCups').onclick = () => { unlockAudio(); openCupMenu(); };
$('btnFriendly').onclick = () => { unlockAudio(); openPick({ mode: 'friendly1' }); };
$('btnSettings').onclick = () => openLevels({ codes: TEAMS.map(t => t.code), saveLabel: 'Salvar', onDone: () => show('scr-menu'), onBack: () => show('scr-menu') });
$('btnFullscreen').onclick = goFullscreen;

function openCupMenu() {
  const saved = loadCup();
  const btns = [];
  if (saved && !saved.champion) btns.push({ label: `Continuar: ${saved.name} com ${saved.user}`, cls: 'primary', fn: () => { ctx = { kind: 'cup', cup: saved }; openHub(); } });
  for (const type of Object.keys(CUPS)) btns.push({ label: `Nova ${CUPS[type].name}`, fn: () => newCupFlow(type, saved) });
  btns.push({ label: 'Voltar' });
  modal('<h2>Torneios</h2><p class="muted">32 times • fase de grupos • mata-mata em ida e volta • final em jogo único • empate decide no gol de ouro</p>', btns);
}
function newCupFlow(type, saved) {
  if (saved && !saved.champion) confirmModal('Começar outro torneio?', `O torneio salvo (${esc(saved.name)}) será apagado.`, 'Começar', () => openPick({ mode: 'cup', cupType: type }));
  else openPick({ mode: 'cup', cupType: type });
}

// ---------------- carreiras ----------------
function openCareers() {
  const list = loadCareers();
  const el = $('careerList');
  if (!list.length) {
    el.innerHTML = `<div class="empty">Nenhuma carreira ainda.<br>Escolha um time da Série A ou B, jogue o Brasileirão, suba, caia e dispute as copas.</div>`;
  } else {
    el.innerHTML = list.map(c => {
      const phase = c.phase === 'league' ? `Rodada ${Math.min(c.league.round + 1, 38)} de 38` : c.phase === 'cups' ? esc(c.cups[c.cupIdx].cup.name) : 'Fim de temporada';
      return `<div class="career-card">
        ${swatch(c.team)}
        <div class="cc-info"><b>${esc(c.name)}</b><span>${tname(c.team)} • ${c.year} • Série ${c.div} • ${phase}</span>
        <span class="muted">${c.trophies.length} título(s) • ${c.season} temporada(s)</span></div>
        <button class="primary" data-go="${c.id}">Continuar</button>
        <button class="ghost danger-text" data-del="${c.id}">Apagar</button>
      </div>`;
    }).join('');
  }
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { ctx = { kind: 'career', c: getCareer(b.dataset.go) }; hubTab = null; openHub(); });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const c = getCareer(b.dataset.del);
    confirmModal('Apagar carreira?', `"${esc(c.name)}" (${tname(c.team)}) será apagada. Não dá para desfazer.`, 'Apagar', () => { deleteCareer(c.id); openCareers(); });
  });
  show('scr-careers');
}
$('careersBack').onclick = () => show('scr-menu');
$('careerNew').onclick = () => openPick({ mode: 'career' });

// ---------------- escolha de time / esquema ----------------
let pick = { mode: 'career', team: null, opp: null, formation: '4-3-3', tab: 'A' };

function pickTabs() {
  if (pick.mode === 'career' || pick.mode === 'transfer' || (pick.mode === 'cup' && pick.cupType === 'CDB')) return ['A', 'B'];
  return ['A', 'B', 'X'];
}

function openPick(opts) {
  const keepForm = pick.formation || '4-3-3';
  if (opts.mode !== 'friendly2') pick = { ...opts, team: null, opp: null, formation: keepForm, tab: 'A' };
  else { pick.mode = 'friendly2'; pick.tab = TEAM[pick.team].div; }
  const titles = { career: 'Nova carreira • escolha seu time', transfer: 'Transferência • escolha o novo clube', friendly1: 'Amistoso • seu time', friendly2: 'Amistoso • adversário' };
  $('pickTitle').textContent = pick.mode === 'cup' ? `${CUPS[pick.cupType].name} • seu time` : titles[pick.mode];
  const opp = pick.mode === 'friendly2';
  $('formTitle').style.display = $('formGrid').style.display = $('formPreview').style.display = opp ? 'none' : '';
  $('careerNameWrap').style.display = pick.mode === 'career' ? '' : 'none';
  if (pick.mode === 'career') $('careerName').value = `Carreira ${loadCareers().length + 1}`;
  renderPick();
  show('scr-pick');
}

function renderPick() {
  const tabs = pickTabs();
  if (!tabs.includes(pick.tab)) pick.tab = tabs[0];
  $('pickTabs').innerHTML = tabs.map(t => `<button class="tab ${t === pick.tab ? 'sel' : ''}" data-t="${t}">${DIV_LABEL[t]}</button>`).join('');
  $('pickTabs').querySelectorAll('button').forEach(b => b.onclick = () => { pick.tab = b.dataset.t; renderPick(); });
  const g = $('teamGrid'); g.innerHTML = '';
  const sel = pick.mode === 'friendly2' ? pick.opp : pick.team;
  // na transferência as abas seguem as divisões atuais da carreira (com acessos e rebaixamentos)
  const inTab = pick.mode === 'transfer' ? TEAMS.filter(x => pick.divs[pick.tab].includes(x.code)) : TEAMS.filter(x => x.div === pick.tab);
  for (const t of inTab) {
    const b = document.createElement('button');
    const blocked = (pick.mode === 'friendly2' && t.code === pick.team) || (pick.mode === 'transfer' && t.code === pick.current);
    b.className = 'team-btn' + (sel === t.code ? ' sel' : '') + (blocked ? ' disabled' : '');
    const sub = t.div === 'X' ? `${esc(t.name)} • ${COUNTRY_NAME[t.country]}` : esc(t.name);
    b.innerHTML = `${swatch(t.code)}<b>${t.code}</b><small>${sub}</small>`;
    b.onclick = () => { if (blocked) return; if (pick.mode === 'friendly2') pick.opp = t.code; else pick.team = t.code; renderPick(); };
    g.appendChild(b);
  }
  const fg = $('formGrid'); fg.innerHTML = '';
  for (const f of FORMATION_NAMES) {
    const b = document.createElement('button');
    b.textContent = f; if (f === pick.formation) b.className = 'sel';
    b.onclick = () => { pick.formation = f; renderPick(); };
    fg.appendChild(b);
  }
  drawFormation($('formPreview'), pick.formation, pick.team);
  $('pickNext').disabled = !(pick.mode === 'friendly2' ? pick.opp : pick.team);
}

function drawFormation(cv, form, code) {
  const c = cv.getContext('2d'), w = cv.width, h = cv.height;
  c.fillStyle = '#2f7a36'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5;
  c.strokeRect(6, 6, w - 12, h - 12);
  c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w / 2, h - 6); c.stroke();
  c.beginPath(); c.arc(w / 2, h / 2, 16, 0, Math.PI * 2); c.stroke();
  const kit = code ? TEAM[code].kit : { c1: '#ffd23f' };
  for (const p of [{ role: 'GK', x: 0.013, z: 0 }, ...FORMATIONS[form]]) {
    const x = 6 + p.x * (w - 12), y = h / 2 + p.z * 0.8 * (h / 2 - 6);
    const r = p.role === 'DEF' || p.role === 'GK' ? 6 : p.role === 'MID' ? 5 : 4;
    c.fillStyle = p.role === 'GK' ? '#f5d000' : kit.c1; c.strokeStyle = '#fff';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  }
}

$('pickBack').onclick = () => {
  if (pick.mode === 'friendly2') openPick({ mode: 'friendly1' });
  else if (pick.mode === 'career') openCareers();
  else if (pick.mode === 'transfer') openHub();
  else show('scr-menu');
};
$('pickNext').onclick = () => {
  if (pick.mode === 'career') {
    const name = ($('careerName').value || '').trim() || `Carreira ${loadCareers().length + 1}`;
    const p = { ...pick };
    openLevels({
      codes: TEAMS.map(t => t.code), saveLabel: 'Começar carreira', title: 'Defina os níveis antes de começar',
      onBack: () => { pick = p; openPick({ mode: 'career', team: p.team }); pick.team = p.team; renderPick(); },
      onDone: () => {
        const c = newCareer(name, p.team, p.formation);
        if (!saveCareer(c)) modal('<h2>Sem espaço</h2><p>Não foi possível salvar. Apague uma carreira antiga.</p>', [{ label: 'OK' }]);
        ctx = { kind: 'career', c }; hubTab = null; openHub();
      },
    });
  } else if (pick.mode === 'cup') {
    const p = { ...pick };
    const field = cupField(p.cupType, levels, p.team);
    openLevels({
      codes: field, saveLabel: 'Começar torneio', title: `${CUPS[p.cupType].name}: níveis dos 32 times`,
      onBack: () => openPick({ mode: 'cup', cupType: p.cupType }),
      onDone: () => {
        const cup = createCup(p.cupType, field, p.team, p.formation);
        saveCup(cup);
        ctx = { kind: 'cup', cup }; hubTab = null; openHub();
      },
    });
  } else if (pick.mode === 'transfer') {
    const c = ctx.c, to = pick.team, form = pick.formation;
    const div = c.divs.A.includes(to) ? 'A' : 'B';
    const note = div !== c.div ? `<br>A carreira passa para a <b>Série ${div}</b>, na rodada ${c.league.round + 1}.` : `<br>Você continua na Série ${div}, na rodada ${c.league.round + 1}.`;
    modal(`<h2>Assumir o ${tname(to)}?</h2><p>Você deixa o ${tname(c.team)}. Títulos e histórico da carreira continuam com você.${note}</p>`, [
      { label: 'Assinar', cls: 'primary', fn: () => {
        transferCareer(c, to, levels); c.formation = form;
        if (!saveCareer(c)) modal('<h2>Sem espaço</h2><p>Não foi possível salvar. Apague uma carreira antiga.</p>', [{ label: 'OK' }]);
        hubTab = null; openHub();
      } },
      { label: 'Cancelar' },
    ]);
  } else if (pick.mode === 'friendly1') {
    openPick({ mode: 'friendly2' });
  } else {
    startMatch({
      user: pick.team, opp: pick.opp, userForm: pick.formation, oppForm: randomFormation(),
      stadium: TEAM[pick.team].stadium, stadiumKit: TEAM[pick.team].kit,
      onResult: (ug, og, golden) => {
        show('scr-menu');
        const res = ug > og ? 'VITÓRIA' : ug < og ? 'DERROTA' : 'EMPATE';
        const ctx2 = matchCtx;
        modal(`<h2>Amistoso • ${res}</h2><div class="final">${swatch(ctx2.user)} ${ctx2.user} ${ug} x ${og} ${ctx2.opp} ${swatch(ctx2.opp)}</div>`,
          [{ label: 'Jogar de novo', cls: 'primary', fn: () => startMatch(ctx2) }, { label: 'Menu' }]);
      },
      onQuit: () => show('scr-menu'),
    });
  }
};

// ---------------- níveis ----------------
let levelsCfg = null, draft = null, lvTab = 'A';
function openLevels(cfg) {
  levelsCfg = cfg;
  draft = JSON.parse(JSON.stringify(levels));
  $('lvSave').textContent = cfg.saveLabel || 'Salvar';
  $('levelsTitle').textContent = cfg.title || 'Níveis dos times (0–100)';
  const divs = ['A', 'B', 'X'].filter(d => cfg.codes.some(c => TEAM[c].div === d));
  lvTab = divs.includes(lvTab) ? lvTab : divs[0];
  renderLevels();
  show('scr-levels');
}
function renderLevels() {
  const divs = ['A', 'B', 'X'].filter(d => levelsCfg.codes.some(c => TEAM[c].div === d));
  $('levelsTabs').innerHTML = divs.map(d => `<button class="tab ${d === lvTab ? 'sel' : ''}" data-t="${d}">${DIV_LABEL[d]} (${levelsCfg.codes.filter(c => TEAM[c].div === d).length})</button>`).join('');
  $('levelsTabs').querySelectorAll('button').forEach(b => b.onclick = () => { lvTab = b.dataset.t; renderLevels(); });
  const list = $('levelsList'); list.innerHTML = '';
  for (const code of levelsCfg.codes.filter(c => TEAM[c].div === lvTab)) {
    const t = TEAM[code];
    const row = document.createElement('div');
    row.className = 'lv-row';
    row.innerHTML = `${swatch(code)}<b title="${esc(t.name)}">${code}</b>
      <div class="lv-ctrls">
        <span>Time</span><input type="range" min="0" max="100" data-k="team"><input type="number" min="0" max="100" data-k="team">
        <span>Gol.</span><input type="range" min="0" max="100" data-k="gk"><input type="number" min="0" max="100" data-k="gk">
      </div>`;
    for (const inp of row.querySelectorAll('input')) {
      const k = inp.dataset.k;
      inp.value = draft[code][k];
      inp.addEventListener('input', () => {
        let v = Math.round(Number(inp.value)); if (!Number.isFinite(v)) v = 0; v = Math.max(0, Math.min(100, v));
        draft[code][k] = v;
        for (const o of row.querySelectorAll(`input[data-k="${k}"]`)) if (o !== inp) o.value = v;
      });
      inp.addEventListener('change', () => { inp.value = draft[code][k]; });
    }
    list.appendChild(row);
  }
}
$('lvRandom').onclick = () => { for (const c of levelsCfg.codes) draft[c] = { team: 20 + Math.floor(Math.random() * 80), gk: 20 + Math.floor(Math.random() * 80) }; renderLevels(); };
$('lvAll50').onclick = () => { for (const c of levelsCfg.codes) draft[c] = { team: 50, gk: 50 }; renderLevels(); };
$('lvDefault').onclick = () => { const d = defaultLevels(); for (const c of levelsCfg.codes) draft[c] = { ...d[c] }; renderLevels(); };
$('lvSave').onclick = () => { levels = draft; saveLevels(levels); levelsCfg.onDone(); };
$('levelsBack').onclick = () => levelsCfg.onBack();

// ---------------- hub (carreira / torneio) ----------------
function comp() {
  if (ctx.kind === 'career') {
    const c = ctx.c;
    if (c.phase === 'league') return { type: 'league', lg: c.league };
    if (c.phase === 'cups') return { type: 'cup', cup: c.cups[c.cupIdx].cup };
    return { type: 'summary' };
  }
  return { type: 'cup', cup: ctx.cup };
}
const userTeam = () => (ctx.kind === 'career' ? ctx.c.team : ctx.cup.user);
const getForm = () => (ctx.kind === 'career' ? ctx.c.formation : ctx.cup.formation);
function setForm(f) { if (ctx.kind === 'career') ctx.c.formation = f; else ctx.cup.formation = f; persist(); }
function cpuForm(code) { return (ctx.kind === 'career' ? ctx.c.cpuForm[code] : ctx.cup.cpuForm[code]) || '4-4-2'; }
function persist() { if (ctx.kind === 'career') saveCareer(ctx.c); else saveCup(ctx.cup); }

function openHub() {
  renderHub();
  show('scr-hub');
}

function oppLine(opp) { return `Adversário: nível ${levels[opp].team} • goleiro ${levels[opp].gk} • ${cpuForm(opp)}`; }

function matchCard(label, m, extra = '') {
  const me = userTeam();
  const home = m.h === me;
  const opp = home ? m.a : m.h;
  return `<h3>${label}</h3>
    <div class="next-match">${swatch(m.h)} ${m.h} <span class="muted">x</span> ${m.a} ${swatch(m.a)}</div>
    <div class="next-sub">${tname(m.h)} x ${tname(m.a)} • ${m.final ? 'campo neutro' : home ? 'em casa' : 'fora'}${extra}<br>${oppLine(opp)}</div>`;
}

function setButtons(btns) {
  const box = $('hubBtns'); box.innerHTML = '';
  for (const b of btns) {
    const el = document.createElement('button');
    el.textContent = b.label; if (b.cls) el.className = b.cls;
    el.onclick = b.fn; box.appendChild(el);
  }
}

function resultsHtml(ms, me) {
  return ms.map(m => `<div class="res ${m.h === me || m.a === me ? 'me' : ''}"><span class="h">${m.h}</span><span class="s">${m.hg} x ${m.ag}${m.golden ? '<sup>GO</sup>' : ''}</span><span>${m.a}</span></div>`).join('');
}

function renderHub() {
  const c = ctx.kind === 'career' ? ctx.c : null;
  const k = comp();
  const me = userTeam();
  $('hubTitle').textContent = c ? `${c.name} • ${c.year}` : ctx.cup.name;
  $('hubBack').textContent = c ? '‹ Carreiras' : '‹ Menu';
  const sel = $('hubForm');
  sel.innerHTML = FORMATION_NAMES.map(f => `<option ${f === getForm() ? 'selected' : ''}>${f}</option>`).join('');
  sel.onchange = () => setForm(sel.value);
  $('formRow').style.display = k.type === 'summary' ? 'none' : '';

  let tabs = [];
  let last = null, lastTitle = 'Último resultado';
  if (k.type === 'league') {
    const lg = k.lg;
    const m = userMatchIn(lg.schedule[lg.round], me);
    $('nextCard').innerHTML = matchCard(`Brasileirão Série ${c.div} • rodada ${lg.round + 1} de ${lg.schedule.length}`, m);
    setButtons([
      { label: 'Jogar', cls: 'primary', fn: () => playUserMatch() },
      { label: 'Simular', fn: () => simulateUserMatch() },
      ...(canTransfer(c) ? [{ label: 'Trocar de time', cls: 'ghost', fn: () => openTransfer() }] : []),
    ]);
    if (lg.round > 0) { last = lg.schedule[lg.round - 1]; lastTitle = `Rodada ${lg.round}`; }
    tabs = ['Tabela'];
  } else if (k.type === 'cup') {
    const cup = k.cup;
    if (cup.champion) {
      $('nextCard').innerHTML = `<h3>${esc(cup.name)} • campeão</h3><div class="next-match">🏆 ${swatch(cup.champion)} ${cup.champion}</div>
        <div class="next-sub">${tname(cup.champion)}<br>Seu time: <b>${userResult(cup, me)}</b></div>`;
      if (c) setButtons([{ label: c.cupIdx + 1 < c.cups.length ? `Ir para ${c.cups[c.cupIdx + 1].cup.name}` : 'Encerrar temporada', cls: 'primary', fn: () => { nextCup(c); persist(); hubTab = null; renderHub(); } }]);
      else setButtons([{ label: 'Novo torneio', cls: 'primary', fn: () => openCupMenu() }, { label: 'Menu', fn: () => show('scr-menu') }]);
    } else if (userAlive(cup)) {
      const d = currentDay(cup), m = userMatchOf(cup);
      let extra = '';
      if (m.leg === 2) { const p = priorAggregate(cup, m); extra = ` • ida: ${m.a} ${p.a} x ${p.h} ${m.h}`; }
      $('nextCard').innerHTML = matchCard(`${esc(cup.name)} • ${d.label}`, m, extra);
      setButtons([
        { label: 'Jogar', cls: 'primary', fn: () => playUserMatch() },
        { label: 'Simular', fn: () => simulateUserMatch() },
      ]);
    } else {
      $('nextCard').innerHTML = `<h3>${esc(cup.name)}</h3><div class="next-match">${swatch(me)} ${me}</div><div class="next-sub">${userResult(cup, me)}.<br>O torneio continua sem você.</div>`;
      setButtons([{ label: 'Simular até o fim', cls: 'primary', fn: () => { simulateRest(cup, levels); persist(); renderHub(); } }]);
    }
    if (cup.day > 0) { const d = cup.days[cup.day - 1]; last = d.matches; lastTitle = d.label; }
    tabs = ['Grupos', 'Mata-mata'];
  } else {
    const se = c.seasonEnd, h = c.history[c.history.length - 1];
    $('nextCard').innerHTML = `<h3>Temporada ${c.year} encerrada</h3>
      <div class="next-match">${swatch(me)} ${se.pos}º na Série ${se.div}</div>
      <div class="next-sub">${h.move ? `<b class="${h.move.startsWith('Acesso') ? 'good' : 'bad'}">${h.move}</b><br>` : ''}
      ${h.cups.map(x => `${CUPS[x.type].name}: ${x.result}`).join('<br>')}<br>
      Campeões: Série A ${h.champs.A} • Série B ${h.champs.B} • CDB ${h.champs.CDB || '-'} • LIB ${h.champs.LIB || '-'} • SUL ${h.champs.SUL || '-'}</div>`;
    setButtons([{ label: `Iniciar temporada ${c.year + 1}`, cls: 'primary', fn: () => { startNextSeason(c); persist(); hubTab = null; renderHub(); } }]);
    tabs = ['Tabela final'];
  }
  if (c) tabs.push('Histórico');
  if (!tabs.includes(hubTab)) hubTab = tabs[0];
  $('hubTabs').innerHTML = tabs.map(t => `<button class="tab ${t === hubTab ? 'sel' : ''}">${t}</button>`).join('');
  $('hubTabs').querySelectorAll('button').forEach(b => b.onclick = () => { hubTab = b.textContent; renderHub(); });

  $('lastTitle').textContent = lastTitle;
  $('lastResults').innerHTML = last ? resultsHtml(last, me) : '<span class="muted">Nenhum jogo ainda.</span>';
  $('lastResults').parentElement.style.display = k.type === 'summary' ? 'none' : '';

  const P = $('hubPanel');
  if (hubTab === 'Tabela') P.innerHTML = tableHtml(leagueTable(k.lg), c.div, me);
  else if (hubTab === 'Tabela final') P.innerHTML = tableHtml(leagueTable(c.league), c.seasonEnd.div, me);
  else if (hubTab === 'Grupos') P.innerHTML = groupsHtml(k.cup, me);
  else if (hubTab === 'Mata-mata') P.innerHTML = koHtml(k.cup, me);
  else if (hubTab === 'Histórico') P.innerHTML = historyHtml(c);
}

function tableHtml(rows, div, me) {
  const zone = i => div === 'A' ? (i < 4 ? 'lib' : i < 10 ? 'sul' : i >= rows.length - 4 ? 'z4' : '') : (i < 4 ? 'up' : '');
  const legend = div === 'A'
    ? '<span class="lg lib"></span>Libertadores <span class="lg sul"></span>Sul-Americana <span class="lg z4"></span>Rebaixamento'
    : '<span class="lg up"></span>Acesso à Série A';
  return `<table class="table"><thead><tr><th>#</th><th style="text-align:left">Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead><tbody>` +
    rows.map((r, i) => `<tr class="${r.code === me ? 'me' : ''} ${zone(i)}">
      <td>${i + 1}</td><td class="t">${swatch(r.code)}${r.code}</td><td><b>${r.P}</b></td><td>${r.J}</td><td>${r.V}</td><td>${r.E}</td><td>${r.D}</td><td>${r.GP}</td><td>${r.GC}</td><td>${r.SG > 0 ? '+' : ''}${r.SG}</td></tr>`).join('') +
    `</tbody></table><div class="legend">${legend}</div>`;
}

function groupsHtml(cup, me) {
  return `<div class="groups">` + cup.groups.map((g, gi) => {
    const t = groupTable(cup, gi);
    return `<div class="group"><h4>Grupo ${GROUP_LETTERS[gi]}</h4><table class="table mini"><tbody>` +
      t.map((r, i) => `<tr class="${r.code === me ? 'me' : ''} ${i < 2 ? 'up' : ''}"><td class="t">${swatch(r.code)}${r.code}</td><td><b>${r.P}</b></td><td>${r.J}</td><td>${r.SG > 0 ? '+' : ''}${r.SG}</td><td>${r.GP}</td></tr>`).join('') +
      `</tbody></table></div>`;
  }).join('') + `</div><div class="legend"><span class="lg up"></span>Classificam os 2 primeiros • colunas: P, J, SG, GP</div>`;
}

function koHtml(cup, me) {
  const stages = STAGES.filter(s => cup.ties[s]);
  if (!stages.length) return '<div class="empty">O mata-mata começa depois da fase de grupos.<br>Oitavas, quartas e semi em ida e volta; final em jogo único. Empate decide no gol de ouro.</div>';
  return stages.map(s => {
    const days = cup.days.filter(d => d.stage === s);
    return `<div class="ko-stage"><h4>${STAGE_NAME[s]}</h4>` + cup.ties[s].map((t, i) => {
      const legs = days.map(d => d.matches[i]).filter(m => m.hg !== null);
      const legTxt = legs.map(m => `${m.h} ${m.hg}x${m.ag} ${m.a}${m.golden ? ' (GO)' : ''}`).join(' • ');
      const mine = t.a === me || t.b === me;
      const w = t.winner;
      return `<div class="tie ${mine ? 'me' : ''}">
        <span class="${w === t.a ? 'win' : w ? 'lose' : ''}">${swatch(t.a)}${t.a}</span>
        <span class="muted">x</span>
        <span class="${w === t.b ? 'win' : w ? 'lose' : ''}">${t.b}${swatch(t.b)}</span>
        <small>${legTxt || (s === 'F' ? 'jogo único' : 'a jogar')}${t.agg && s !== 'F' ? ` • agregado ${t.agg[t.a]}x${t.agg[t.b]}` : ''}</small>
      </div>`;
    }).join('') + '</div>';
  }).join('') + (cup.champion ? `<div class="champion">🏆 Campeão: ${swatch(cup.champion)} ${tname(cup.champion)}</div>` : '');
}

function openTransfer() {
  const c = ctx.c;
  openPick({ mode: 'transfer', current: c.team, divs: c.divs });
  pick.tab = c.div; pick.formation = c.formation;
  renderPick();
}

function historyHtml(c) {
  const trophies = c.trophies.length
    ? c.trophies.map(t => `<div class="trophy">🏆 ${t.title} <span class="muted">${t.year}${t.team ? ' • ' + t.team : ''}</span></div>`).join('')
    : '<span class="muted">Nenhum título ainda.</span>';
  const seasons = c.history.length
    ? `<table class="table"><thead><tr><th>Ano</th><th>Time</th><th>Série</th><th>Pos.</th><th style="text-align:left">Copas</th></tr></thead><tbody>` +
      c.history.slice().reverse().map(h => `<tr><td>${h.year}</td><td>${h.team ? swatch(h.team) + h.team : '-'}</td><td>${h.div}</td><td>${h.pos}º${h.move ? `<br><small class="${h.move.startsWith('Acesso') ? 'good' : 'bad'}">${h.move.startsWith('Acesso') ? 'subiu' : 'caiu'}</small>` : ''}</td>
        <td style="text-align:left">${h.cups.map(x => `${x.type}: ${x.result}`).join('<br>')}</td></tr>`).join('') + '</tbody></table>'
    : '<span class="muted">A primeira temporada ainda está em andamento.</span>';
  const tr = (c.transfers || []).slice().reverse().map(t => `<div class="trophy">${t.year} • rodada ${t.round}: ${swatch(t.from)}${t.from} → ${swatch(t.to)}${t.to}</div>`).join('');
  return `<div class="history"><h4>Títulos</h4>${trophies}<h4>Temporadas</h4>${seasons}${tr ? `<h4>Transferências</h4>${tr}` : ''}</div>`;
}

$('hubBack').onclick = () => { if (ctx.kind === 'career') openCareers(); else show('scr-menu'); };
$('hubSettings').onclick = () => {
  const codes = ctx.kind === 'career' ? TEAMS.map(t => t.code) : ctx.cup.teams;
  openLevels({ codes, saveLabel: 'Salvar', onDone: openHub, onBack: openHub });
};

// ---------------- jogar / simular ----------------
function currentFixture() {
  const k = comp();
  if (k.type === 'league') return { k, m: userMatchIn(k.lg.schedule[k.lg.round], userTeam()) };
  return { k, m: userMatchOf(k.cup) };
}

function playUserMatch() {
  const { k, m } = currentFixture();
  const me = userTeam(), home = m.h === me, opp = home ? m.a : m.h;
  const toHA = (ug, og) => (home ? [ug, og] : [og, ug]);
  let needWinner = null, aggText = '';
  if (k.type === 'cup' && (m.final || m.leg === 2)) {
    needWinner = s => { const [hg, ag] = toHA(s[0], s[1]); return needsWinner(k.cup, m, hg, ag); };
    if (m.leg === 2) { const p = priorAggregate(k.cup, m); aggText = `Ida: ${me} ${home ? p.h : p.a} x ${home ? p.a : p.h} ${opp}`; }
    else aggText = 'Final • empate = gol de ouro';
  }
  const stadium = m.final ? FINAL_STADIUM : TEAM[m.h].stadium;
  const stadiumKit = m.final ? { c1: TEAM[me].kit.c1, c2: TEAM[opp].kit.c1, c3: '#ffffff' } : TEAM[m.h].kit;
  if (isTouch) goFullscreen();
  startMatch({
    user: me, opp, userForm: getForm(), oppForm: cpuForm(opp), stadium, stadiumKit, needWinner, aggText,
    onResult: (ug, og, golden) => { openHub(); applyResult(ug, og, golden, false); },
    onQuit: () => openHub(),
  });
}

function simulateUserMatch() {
  const { k, m } = currentFixture();
  const me = userTeam(), home = m.h === me;
  if (k.type === 'league') {
    const [hg, ag] = simulateMatch(levels, m.h, m.a);
    applyResult(home ? hg : ag, home ? ag : hg, false, true);
  } else {
    const d = playDay(k.cup, levels, null);
    const mm = d.matches.find(x => x.h === me || x.a === me);
    afterCupDay(d, mm, true);
  }
}

function applyResult(ug, og, golden, simulated) {
  const k = comp();
  const me = userTeam();
  if (k.type === 'league') {
    const c = ctx.c;
    const roundNo = k.lg.round + 1;
    const round = playLeagueRound(k.lg, levels, me, ug, og);
    syncOtherLeague(c, levels);
    const m = round.find(x => x.h === me || x.a === me);
    let extra = '';
    if (k.lg.round >= k.lg.schedule.length) {
      const se = endLeagueSeason(c, levels);
      const z = se.div === 'A' ? (se.pos <= 4 ? ' • vaga na Libertadores!' : se.pos <= 10 ? ' • vaga na Sul-Americana!' : se.pos > 16 ? ' • rebaixado…' : '') : (se.pos <= 4 ? ' • acesso à Série A!' : '');
      extra = `<div class="season-end">Fim do Brasileirão: <b>${se.pos}º lugar</b>${z}<br>Agora: ${c.cups.map(x => x.cup.name).join(' e ')}.</div>`;
      hubTab = null;
    }
    persist();
    resultModal(m, me, simulated, `Rodada ${roundNo}`, round, extra);
  } else {
    const m = userMatchOf(k.cup);
    const home = m.h === me;
    const d = playDay(k.cup, levels, { hg: home ? ug : og, ag: home ? og : ug, golden });
    afterCupDay(d, m, simulated);
  }
  renderHub();
}

function afterCupDay(d, m, simulated) {
  const k = comp();
  const cup = k.cup, me = userTeam();
  let extra = '';
  if (m.leg === 2 || m.final) {
    const tie = cup.ties[m.stage][m.tie];
    extra = tie.winner === me
      ? `<div class="season-end good">${m.final ? 'CAMPEÃO!' : 'Classificado!'}${tie.agg && !m.final ? ` Agregado ${tie.agg[me]} x ${tie.agg[tie.a === me ? tie.b : tie.a]}` : ''}</div>`
      : `<div class="season-end bad">${m.final ? 'Vice-campeão' : 'Eliminado'}${tie.agg && !m.final ? ` • agregado ${tie.agg[me]} x ${tie.agg[tie.a === me ? tie.b : tie.a]}` : ''}</div>`;
  } else if (d.stage === 'G' && cup.day === 3) {
    extra = userAlive(cup) ? '<div class="season-end good">Classificado para as oitavas!</div>' : '<div class="season-end bad">Eliminado na fase de grupos</div>';
  }
  if (cup.champion && cup.champion !== me && !(m.final)) extra += `<div class="season-end">Campeão: ${tname(cup.champion)}</div>`;
  persist();
  resultModal(m, me, simulated, d.label, d.matches, extra);
  renderHub();
}

function resultModal(m, me, simulated, label, list, extra) {
  const ug = m.h === me ? m.hg : m.ag, og = m.h === me ? m.ag : m.hg;
  const opp = m.h === me ? m.a : m.h;
  const res = ug > og ? 'VITÓRIA' : ug < og ? 'DERROTA' : 'EMPATE';
  modal(`<h2>${simulated ? 'Simulado' : 'Fim de jogo'} • ${res}</h2>
    <div class="final">${swatch(me)} ${me} ${ug} x ${og} ${opp} ${swatch(opp)}</div>
    ${m.golden ? '<div class="muted">decidido no gol de ouro</div>' : ''}${extra}
    <h3>${esc(label)}</h3><div class="results">${resultsHtml(list, me)}</div>`,
    [{ label: 'Continuar', cls: 'primary' }]);
}

// ---------------- partida ----------------
function startMatch(mc) {
  matchCtx = mc;
  const ut = TEAM[mc.user], ot = TEAM[mc.opp];
  const kits = resolveKits(ut, ot);
  show('scr-game');
  $('pauseMenu').classList.remove('show');
  $('hAgg').textContent = mc.aggText || '';
  match = new Match({
    canvas: $('gameCanvas'),
    codes: [mc.user, mc.opp],
    kits,
    formations: [mc.userForm, mc.oppForm],
    levels: [levels[mc.user], levels[mc.opp]],
    duration: MATCH_SECONDS,
    stadium: mc.stadium, stadiumKit: mc.stadiumKit,
    needWinner: mc.needWinner,
    onEnd: (score, golden) => {
      if (match) { match.destroy(); match = null; }
      mc.onResult(score[0], score[1], golden);
    },
  });
  $('dragHint').style.opacity = 1;
  setTimeout(() => { $('dragHint').style.opacity = 0; }, 6000);
}

$('pauseBtn').onclick = () => { if (!match) return; match.setPaused(true); $('pauseMenu').classList.add('show'); };
$('pResume').onclick = () => { $('pauseMenu').classList.remove('show'); match && match.setPaused(false); };
$('pQuit').onclick = () => {
  $('pauseMenu').classList.remove('show');
  if (match) { match.destroy(); match = null; }
  matchCtx && matchCtx.onQuit ? matchCtx.onQuit() : show('scr-menu');
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && match && !match.paused) { match.setPaused(true); $('pauseMenu').classList.add('show'); }
});

// limpa o save da versão antiga (modo liga único)
try { localStorage.removeItem('pinliga-league-v1'); } catch (e) { }

// expõe para depuração/testes
window.__pin = { get match() { return match; }, get ctx() { return ctx; }, get levels() { return levels; } };
