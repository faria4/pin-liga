// Mede quantos chutes o planejador simula e quanto tempo leva por decisão.
// Uso: node --import ./tools/register.mjs tools/tempo.mjs
import { engine } from '../js/game.js';
import { playMatch } from './sim.mjs';
const orig = engine.planner;
let n = 0, ms = 0, steps = 0;
// mede uma partida inteira cronometrando cada decisão
const { performance } = globalThis;
const sim = await import('./sim.mjs');
const t0 = performance.now();
const r = playMatch([{ team: 70, gk: 70 }, { team: 70, gk: 70 }], ['4-3-3', '4-4-2']);
console.log(`chutes: ${r.log.length}, tempo total ${(performance.now() - t0).toFixed(0)}ms, por decisão ${((performance.now() - t0) / r.log.length).toFixed(0)}ms`);
