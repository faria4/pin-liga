// Simulador de partidas CPU x CPU sem gráficos, usando exatamente a física, as regras e a IA do jogo.
// Uso:  node --import ./tools/register.mjs tools/sim.mjs [partidas] [nívelA] [nívelB] [--regra-antiga] [--json]
import { engine } from '../js/game.js';
import { FORMATIONS, ROLE_SIZE } from '../js/data.js';

const { L, HALF_L, HALF_W, BALL_R, ZSCALE, worldStep, restartFor, planner, aimError, kickVelocity, gauss, clamp, shotQuality } = engine;
const H = 1 / 240;

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--')));
const nums = args.filter(a => !a.startsWith('--')).map(Number);
const N = nums[0] || 10, LV0 = nums[1] ?? 70, LV1 = nums[2] ?? 70;
const OLD_RULE = flags.has('--regra-antiga');
const forms = Object.keys(FORMATIONS);
// --contra=arquivo.js: o time 0 joga com a IA de outra versão do game.js (para comparar estratégias)
const vsArg = args.find(a => a.startsWith('--contra='));
const planners = [planner, planner];
// --tune=arquivo.json: muda parâmetros do motor (engine.TUNE) antes de jogar
const tuneArg = args.find(a => a.startsWith('--tune='));
if (tuneArg) { const { readFileSync } = await import('node:fs'); const t = JSON.parse(readFileSync(tuneArg.slice(7), 'utf8')); for (const k in t) engine.TUNE[k] = typeof t[k] === 'object' && !Array.isArray(t[k]) ? { ...engine.TUNE[k], ...t[k] } : t[k]; }
if (vsArg) planners[0] = (await import(vsArg.slice(9))).engine.planner;

function makePins(formations) {
  const pins = [];
  for (let t = 0; t < 2; t++) {
    const d = t === 0 ? 1 : -1;
    for (const f of [{ role: 'GK', x: 0, z: 0, gk: true }, ...FORMATIONS[formations[t]]]) {
      const { h, r } = ROLE_SIZE[f.role];
      const hx = f.gk ? d * (-HALF_L + 0.9) : d * (-HALF_L + f.x * L), hz = d * f.z * ZSCALE;
      pins.push({ t, gk: !!f.gk, h, r, hx, hz, x: hx, z: hz, vx: 0, vz: 0 });
    }
  }
  return pins;
}

function resolveOverlaps(m) {
  const b = m.ball.p;
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const p of m.pins) {
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), md = p.r + BALL_R + 0.03;
      if (d < md) { const nx = d > 1e-4 ? dx / d : (p.t === 0 ? 1 : -1), nz = d > 1e-4 ? dz / d : 0; b.x = p.x + nx * md; b.z = p.z + nz * md; moved = true; }
    }
    if (!moved) break;
  }
  b.x = clamp(b.x, -HALF_L + BALL_R, HALF_L - BALL_R); b.z = clamp(b.z, -HALF_W + BALL_R, HALF_W - BALL_R); b.y = BALL_R;
}

function plan(m, errOverride) {
  const g = planners[m.possession](m, m.possession, m.touches + 1 >= m.maxTouches, errOverride);
  let r; do { r = g.next(); } while (!r.done);
  return r.value;
}

// Uma partida completa. Devolve placar e a lista de lances.
// opts.err[t]: erro de execução {yaw, power} do time t (null = o do nível). Serve para imitar um jogador humano.
export function playMatch(levels, formations, duration = 90, opts = {}) {
  const errs = opts.err || [null, null];
  const m = {
    ball: { p: { x: 0, y: BALL_R, z: 0 }, v: { x: 0, y: 0, z: 0 } }, pins: makePins(formations),
    mouth: 0, lastTouch: 0, kicker: 0, t: 0, levels, onHit: null,
    possession: Math.random() < 0.5 ? 0 : 1, touches: 0, maxTouches: 1, ctx: 'SAÍDA',
  };
  const score = [0, 0], log = [];
  let timeLeft = duration;
  m.score = score; m.timeLeft = timeLeft;
  const reset = (spot) => { for (const p of m.pins) { p.x = p.hx; p.z = p.hz; p.vx = p.vz = 0; } if (spot) { m.ball.p.x = spot.x; m.ball.p.z = spot.z; } m.ball.p.y = BALL_R; m.ball.v.x = m.ball.v.y = m.ball.v.z = 0; resolveOverlaps(m); };
  reset({ x: 0, z: 0 });
  for (let guard = 0; guard < 400; guard++) {
    if (timeLeft <= 0) break;
    const team = m.possession, from = { x: m.ball.p.x, z: m.ball.p.z };
    const q = shotQuality(m, team);
    m.timeLeft = timeLeft;
    const pl = plan(m, errs[team] || undefined);
    const err = errs[team] || aimError(levels[team].team, pl.power);
    const power = clamp(pl.power + gauss() * err.power, 0.02, 1), yaw = pl.yaw + gauss() * err.yaw;
    const v = kickVelocity(power, yaw);
    Object.assign(m.ball.v, v); m.ball.p.y = BALL_R + 0.001;
    m.lastTouch = team; m.kicker = team; m.touches++; m.mouth = 0; m.t = 0;
    for (const p of m.pins) { p.vx = p.vz = 0; }
    let ev = null, still = 0;
    while (true) {
      ev = worldStep(m, H, true); timeLeft -= H;
      if (ev) break;
      const bv = m.ball.v;
      if (Math.hypot(bv.x, bv.y, bv.z) < 0.05 && m.ball.p.y <= BALL_R + 0.002) { if (++still > 24) break; } else still = 0;
      if (m.t > 30) break;
    }
    const entry = { team, q, ctx: m.ctx, touch: m.touches, max: m.maxTouches, from, kind: pl.kind, score: pl.score, ev: ev ? ev.type : 'stop', to: { x: m.ball.p.x, z: m.ball.p.z } };
    log.push(entry);
    if (ev && ev.type === 'goal') {
      const scorer = ev.side > 0 ? 0 : 1; score[scorer]++; entry.scorer = scorer;
      m.possession = 1 - scorer; m.touches = 0; m.maxTouches = 1; m.ctx = 'SAÍDA'; reset({ x: 0, z: 0 });
    } else if (ev) {
      const r = restartFor(m, ev); entry.restart = r.label; entry.restartTeam = r.team;
      m.possession = r.team; m.touches = 0; m.maxTouches = OLD_RULE ? 2 : 1; m.ctx = r.label; reset(r.spot);
    } else if (m.touches < m.maxTouches) {
      m.ctx = m.ctx === 'JOGO' || m.ctx === 'JOGO2' ? 'JOGO2' : m.ctx + '2';
    } else {
      m.possession = 1 - m.possession; m.touches = 0; m.maxTouches = 2; m.ctx = 'JOGO'; reset(null);
    }
  }
  return { score, log };
}

// ---------------- execução direta ----------------
import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const t0 = Date.now();
  const res = [];
  for (let i = 0; i < N; i++) {
    const formations = [forms[Math.floor(Math.random() * forms.length)], forms[Math.floor(Math.random() * forms.length)]];
    // nível 0 = sorteia um nível entre 45 e 95 a cada partida
    const lv = x => x || Math.round(45 + Math.random() * 50);
    const a = lv(LV0), b = lv(LV1);
    const r = playMatch([{ team: a, gk: lv(LV0 ? a : 0) }, { team: b, gk: lv(LV1 ? b : 0) }], formations);
    r.levels = [a, b];
    res.push(r);
    if (!flags.has('--json')) process.stderr.write(`partida ${i + 1}/${N}: ${r.score.join(' x ')} (${r.log.length} chutes)\n`);
  }
  if (flags.has('--json')) { process.stdout.write(JSON.stringify(res)); }
  else {
    const { report } = await import('./report.mjs');
    console.log(report(res));
    console.log(`tempo: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
