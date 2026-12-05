import * as THREE from 'three';
import { FORMATIONS, ROLE_SIZE, keeperColor } from './data.js';
import { buildStadium } from './stadium.js';

// ---------------- Constantes do campo e da física ----------------
export const L = 70, W = 46;            // comprimento (x) e largura (z) do campo
const HALF_L = L / 2, HALF_W = W / 2;
const GW = 8, GH = 3.0, GD = 2.2;       // largura, altura e profundidade do gol
const POST_R = 0.12;
export const BALL_R = 0.32;
const GRAV = 14;
const ROLL_A = 3.0, ROLL_K = 0.4;       // atrito de rolamento (constante + proporcional)
const AIR_K = 0.03;                     // arrasto do ar
const REACH = 6;                        // quanto um pino pode se afastar da posição de origem
const PHYS_DT = 1 / 240;
const POWER_PERIOD = 1.1;               // segundos para a barra subir e descer
const ZSCALE = HALF_W * 0.8;
// Velocidade e tempo de reação dos pinos/goleiro em função do nível (0..100)
// (TUNE fica exportado para o simulador em tools/ testar variações)
export const TUNE = {
  pinSp: [1.6, 5.4], gkSp: [1.4, 3.6], pinRe: [0.5, 0.3], gkRe: [0.55, 0.3],
  aimYaw: [0.0012, 0.012], aimPow: [0.003, 0.012],
  riskK: 0.9,                       // quanto o erro cresce com a força do chute
  plan: { zStep: 0.25, pStep: 0.035, aStep: 4, pwStep: 0.06, refine: 6, top: 12, K: 8, floorYaw: 0.004, floorPow: 0.008, wMean: 1.0, fineDt: PHYS_DT },
};
const pinSpeed = lv => TUNE.pinSp[0] + TUNE.pinSp[1] * lv / 100;
const gkSpeed = lv => TUNE.gkSp[0] + TUNE.gkSp[1] * lv / 100;
const pinReact = lv => TUNE.pinRe[0] - TUNE.pinRe[1] * lv / 100;
const gkReact = lv => TUNE.gkRe[0] - TUNE.gkRe[1] * lv / 100;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

// Força 0..1 -> velocidade. Mais força = mais alcance e mais altura.
export function kickVelocity(power, yaw) {
  const vh = 6 + 22 * power, vy = 0.6 + 9 * power * power;
  return { x: Math.cos(yaw) * vh, y: vy, z: Math.sin(yaw) * vh };
}

// Integração livre da bola (gravidade, quique, rolamento). Usada no jogo e na "previsão" da CPU.
function integrateFree(p, v, dt) {
  const onGround = p.y <= BALL_R + 1e-3 && Math.abs(v.y) < 1e-3;
  if (onGround) {
    v.y = 0;
    const s = Math.hypot(v.x, v.z);
    if (s > 0) {
      const dec = (ROLL_A + ROLL_K * s) * dt;
      if (s <= dec) { v.x = 0; v.z = 0; } else { const f = (s - dec) / s; v.x *= f; v.z *= f; }
    }
  } else {
    v.y -= GRAV * dt;
    const f = 1 - AIR_K * dt; v.x *= f; v.z *= f;
  }
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  if (p.y < BALL_R) {
    p.y = BALL_R;
    if (v.y < -1.5) { v.y = -v.y * 0.5; v.x *= 0.85; v.z *= 0.85; }
    else v.y = 0;
  }
}

// ---------------- Áudio simples ----------------
let actx = null;
function ac() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } } return actx; }
export function unlockAudio() { const c = ac(); if (c && c.state === 'suspended') c.resume(); }
function tone(type, f0, f1, dur, vol, wave = 'sine') {
  const c = ac(); if (!c) return;
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.min(1, i / (c.sampleRate * 0.15)) * (1 - i / len);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.6;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start();
}
const sfx = {
  kick: p => tone('k', 160, 55, 0.14, 0.35 + 0.4 * p),
  hit: v => tone('h', 320, 120, 0.09, Math.min(0.35, 0.04 + v * 0.02), 'triangle'),
  post: () => { tone('p', 1150, 900, 0.35, 0.12, 'square'); tone('p2', 760, 700, 0.3, 0.1); },
  whistle: () => { tone('w', 2700, 2600, 0.25, 0.08, 'square'); },
  goal: () => { noise(2.2, 0.5, 900); tone('w', 2700, 2600, 0.5, 0.06, 'square'); },
};

// ---------------- Texturas ----------------
function canvasTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }

function kitTexture(kit, label) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  const { c1, c2, c3 = c2 } = kit;
  g.fillStyle = c1; g.fillRect(0, 0, 512, 256);
  const n = kit.n || 8;
  if (kit.pattern === 'stripes') { const w = 512 / (n * 2); g.fillStyle = c2; for (let i = 0; i < n; i++) g.fillRect(i * 2 * w + w, 0, w, 256); }
  else if (kit.pattern === 'hoops') { const h = 256 / n; g.fillStyle = c2; for (let i = 1; i < n; i += 2) g.fillRect(0, i * h, 512, h); }
  else if (kit.pattern === 'tri') { const w = 512 / (n * 3); for (let i = 0; i < n; i++) { g.fillStyle = c2; g.fillRect(i * 3 * w + w, 0, w, 256); g.fillStyle = c3; g.fillRect(i * 3 * w + 2 * w, 0, w, 256); } }
  else if (kit.pattern === 'trih') { const h = 256 / 9; for (let i = 0; i < 9; i++) { g.fillStyle = [c1, c2, c3][i % 3]; g.fillRect(0, i * h, 512, h + 1); } }
  else if (kit.pattern === 'band') { g.fillStyle = c2; g.fillRect(0, 70, 512, 26); g.fillStyle = c3; g.fillRect(0, 96, 512, 26); }
  else if (kit.pattern === 'sash') { g.fillStyle = c2; for (const off of [0, 256]) { g.beginPath(); g.moveTo(off + 20, 0); g.lineTo(off + 90, 0); g.lineTo(off + 236, 256); g.lineTo(off + 166, 256); g.closePath(); g.fill(); } }
  // calção
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 216, 512, 40);
  if (label) {
    g.font = 'bold 62px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = kit.stroke || '#000'; g.fillStyle = kit.text || '#fff';
    for (const x of [128, 384]) { g.strokeText(label, x, 150); g.fillText(label, x, 150); }
  }
  return canvasTex(cv);
}

function blobTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

function ballTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = '#fafafa'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1a1a1a';
  const spots = [[0.5, 0.5], [0, 0.5], [0.25, 0.2], [0.75, 0.2], [0.25, 0.8], [0.75, 0.8], [0.5, 0.05], [0.5, 0.95]];
  for (const [u, v] of spots) for (const du of [-1, 0, 1]) { g.beginPath(); g.arc((u + du) * 256, v * 128, 15, 0, Math.PI * 2); g.fill(); }
  return canvasTex(cv);
}

function fieldTexture(renderer) {
  const M = 6, fw = L + 2 * M, fh = W + 2 * M, ppu = 20;
  const cv = document.createElement('canvas'); cv.width = fw * ppu; cv.height = fh * ppu;
  const g = cv.getContext('2d');
  g.setTransform(ppu, 0, 0, ppu, (fw / 2) * ppu, (fh / 2) * ppu);
  for (let x = -fw / 2, i = 0; x < fw / 2; x += 5, i++) { g.fillStyle = i % 2 ? '#3d8a37' : '#45963e'; g.fillRect(x, -fh / 2, 5, fh); }
  g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 0.16;
  g.strokeRect(-HALF_L, -HALF_W, L, W);
  g.beginPath(); g.moveTo(0, -HALF_W); g.lineTo(0, HALF_W); g.stroke();
  g.beginPath(); g.arc(0, 0, 6.1, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 0.25, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) {
    const x = s * HALF_L;
    g.strokeRect(Math.min(x, x - s * 11), -13.5, 11, 27);
    g.strokeRect(Math.min(x, x - s * 3.7), -7.7, 3.7, 15.4);
    g.beginPath(); g.arc(x - s * 7.3, 0, 0.22, 0, Math.PI * 2); g.fill();
    g.beginPath();
    const a = Math.acos(3.7 / 6.1);
    if (s > 0) g.arc(x - 7.3, 0, 6.1, Math.PI - a, Math.PI + a); else g.arc(x + 7.3, 0, 6.1, -a, a);
    g.stroke();
    for (const zs of [-1, 1]) { g.beginPath(); g.arc(x, zs * HALF_W, 0.8, 0, Math.PI * 2); g.stroke(); }
  }
  const t = canvasTex(cv);
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { tex: t, fw, fh };
}

function gridLines(w, h, nw, nh, mat) {
  const pts = [];
  for (let i = 0; i <= nw; i++) { const x = -w / 2 + (w * i) / nw; pts.push(x, -h / 2, 0, x, h / 2, 0); }
  for (let j = 0; j <= nh; j++) { const y = -h / 2 + (h * j) / nh; pts.push(-w / 2, y, 0, w / 2, y, 0); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(geo, mat);
}

// =====================================================================
//  Mundo físico compartilhado: a partida real e as simulações da IA usam
//  exatamente o mesmo código (bola, colisões, defesa automática, regras).
//  w = { ball:{p,v}, pins:[...], mouth, lastTouch, kicker, t, levels:[{team,gk},{team,gk}], onHit }
// =====================================================================
const POSTS = [];
for (const s of [1, -1]) {
  const x = s * HALF_L;
  POSTS.push([x, 0, -GW / 2, x, GH, -GW / 2], [x, 0, GW / 2, x, GH, GW / 2], [x, GH, -GW / 2, x, GH, GW / 2]);
}

// Colisão bola x cápsula (segmento com raio). Retorna a velocidade de impacto (0 = sem contato).
function capsuleHit(ball, ax, ay, az, bx, by, bz, rad, ovx, ovz, e) {
  const p = ball.p, v = ball.v;
  const dx = bx - ax, dy = by - ay, dz = bz - az, dd = dx * dx + dy * dy + dz * dz;
  let t = dd > 0 ? ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / dd : 0;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t, cy = ay + dy * t, cz = az + dz * t;
  let nx = p.x - cx, ny = p.y - cy, nz = p.z - cz;
  const d2 = nx * nx + ny * ny + nz * nz, md = rad + BALL_R;
  if (d2 >= md * md) return 0;
  const dist = Math.sqrt(d2);
  if (dist < 1e-6) { nx = 1; ny = 0; nz = 0; } else { nx /= dist; ny /= dist; nz /= dist; }
  p.x = cx + nx * md; p.y = Math.max(BALL_R, cy + ny * md); p.z = cz + nz * md;
  const rvx = v.x - ovx, rvy = v.y, rvz = v.z - ovz;
  const vn = rvx * nx + rvy * ny + rvz * nz;
  if (vn >= 0) return 0.001;
  v.x -= (1 + e) * vn * nx; v.y -= (1 + e) * vn * ny; v.z -= (1 + e) * vn * nz;
  const tx = rvx - vn * nx, ty = rvy - vn * ny, tz = rvz - vn * nz; // atrito tangencial leve
  v.x -= tx * 0.08; v.y -= ty * 0.08; v.z -= tz * 0.08;
  return -vn;
}

function moveToward(pin, tx, tz, sp, h, k) {
  const dx = tx - pin.x, dz = tz - pin.z, d = Math.hypot(dx, dz);
  let dvx = 0, dvz = 0;
  if (d > 0.02) { const m = Math.min(sp, d * 6) / d; dvx = dx * m; dvz = dz * m; }
  pin.vx += (dvx - pin.vx) * k; pin.vz += (dvz - pin.vz) * k;
  pin.x += pin.vx * h; pin.z += pin.vz * h;
}

// Pinos do time que defende se movem para bloquear a trajetória da bola.
function updateDefense(w, h) {
  const def = 1 - w.kicker;
  const lv = w.levels[def];
  const sp = pinSpeed(lv.team), gsp = gkSpeed(lv.gk);
  const pinOn = w.t > pinReact(lv.team), gkOn = w.t > gkReact(lv.gk);
  const b = w.ball.p, v = w.ball.v;
  const s = Math.hypot(v.x, v.z);
  const k = 1 - Math.exp(-9 * h);
  for (const pin of w.pins) {
    if (pin.t !== def) continue;
    if (pin.gk) {
      if (!gkOn) continue;
      let zt;
      const towards = Math.abs(v.x) > 0.5 && (pin.hx - b.x) * v.x > 0;
      if (towards) zt = b.z + v.z * ((pin.hx - b.x) / v.x);
      else zt = b.z * 0.12;
      zt = clamp(zt, -GW / 2 + pin.r * 0.7, GW / 2 - pin.r * 0.7);
      moveToward(pin, pin.hx, zt, gsp, h, k);
      continue;
    }
    if (!pinOn) continue;
    if (s > 1.0) {
      const dx = v.x / s, dz = v.z / s;
      const tp = (pin.x - b.x) * dx + (pin.z - b.z) * dz;
      let tx, tz;
      if (tp > -0.5) { const tt = Math.max(tp, 0); tx = b.x + dx * tt; tz = b.z + dz * tt; }
      else { tx = pin.x; tz = pin.z; }
      const ox = tx - pin.hx, oz = tz - pin.hz, od = Math.hypot(ox, oz);
      if (od > REACH) { tx = pin.hx + ox / od * REACH; tz = pin.hz + oz / od * REACH; }
      moveToward(pin, tx, tz, sp, h, k);
    } else if (pin.vx || pin.vz) {
      pin.vx *= 1 - k; pin.vz *= 1 - k;
      pin.x += pin.vx * h; pin.z += pin.vz * h;
    }
  }
  // separação simples entre pinos
  for (const a of w.pins) {
    if (a.t !== def || a.gk) continue;
    for (const c of w.pins) {
      if (c === a) continue;
      const dx = a.x - c.x, dz = a.z - c.z, md = a.r + c.r + 0.05;
      if (Math.abs(dx) > md || Math.abs(dz) > md) continue;
      const d = Math.hypot(dx, dz);
      if (d < md && d > 1e-4) { a.x = c.x + dx / d * md; a.z = c.z + dz / d * md; }
    }
  }
}

function netConstraint(w, s) {
  const p = w.ball.p, v = w.ball.v;
  if (s * p.x <= HALF_L) return;
  const back = HALF_L + GD;
  if (s * p.x + BALL_R > back) { p.x = s * (back - BALL_R); if (s * v.x > 0) v.x = -v.x * 0.12; v.y *= 0.6; v.z *= 0.6; }
  if (Math.abs(p.z) + BALL_R > GW / 2) { p.z = Math.sign(p.z) * (GW / 2 - BALL_R); v.z = -v.z * 0.12; v.x *= 0.7; }
  if (p.y + BALL_R > GH) { p.y = GH - BALL_R; if (v.y > 0) v.y = -v.y * 0.1; }
}

// Um passo de física. Com detect=true os defensores se movem e eventos (gol/saída) são retornados.
function worldStep(w, h, detect) {
  const b = w.ball, p = b.p;
  const prevX = p.x;
  if (detect) { w.t += h; updateDefense(w, h); }
  integrateFree(p, b.v, h);
  for (const pin of w.pins) {
    if (Math.abs(pin.x - p.x) > 1.6 || Math.abs(pin.z - p.z) > 1.6) continue;
    const imp = capsuleHit(b, pin.x, 0, pin.z, pin.x, pin.h - pin.r, pin.z, pin.r, pin.vx, pin.vz, 0.55);
    if (imp) { w.lastTouch = pin.t; if (imp > 0.6 && w.onHit) w.onHit('hit', imp); }
  }
  if (Math.abs(p.x) > HALF_L - 1.5) {
    for (const s of POSTS) {
      const imp = capsuleHit(b, s[0], s[1], s[2], s[3], s[4], s[5], POST_R, 0, 0, 0.7);
      if (imp > 0.5 && w.onHit) w.onHit('post', imp);
    }
  }
  if (prevX < HALF_L && p.x >= HALF_L) w.mouth = (Math.abs(p.z) < GW / 2 && p.y < GH) ? 1 : 0;
  if (prevX > -HALF_L && p.x <= -HALF_L) w.mouth = (Math.abs(p.z) < GW / 2 && p.y < GH) ? -1 : 0;
  if (w.mouth) {
    if (w.mouth * p.x < HALF_L - 0.05) w.mouth = 0;
    else netConstraint(w, w.mouth);
  }
  if (!detect) return null;
  if (w.mouth && w.mouth * p.x - BALL_R > HALF_L) return { type: 'goal', side: w.mouth };
  if (Math.abs(p.z) - BALL_R > HALF_W) return { type: 'side' };
  if (!w.mouth && Math.abs(p.x) - BALL_R > HALF_L) return { type: 'end', side: Math.sign(p.x) };
  return null;
}

// Quem recomeça e de onde, depois que a bola sai.
function restartFor(w, ev) {
  const p = w.ball.p;
  if (ev.type === 'side') {
    return { team: 1 - w.lastTouch, label: 'LATERAL', spot: { x: clamp(p.x, -HALF_L + 1, HALF_L - 1), z: Math.sign(p.z) * (HALF_W - 0.6) } };
  }
  const s = ev.side, defTeam = s > 0 ? 1 : 0; // quem defende o gol desse lado
  if (w.lastTouch === defTeam) return { team: 1 - defTeam, label: 'ESCANTEIO', spot: { x: s * (HALF_L - 0.6), z: (p.z >= 0 ? 1 : -1) * (HALF_W - 0.6) } };
  return { team: defTeam, label: 'TIRO DE META', spot: { x: s * (HALF_L - 5), z: (p.z >= 0 ? 1 : -1) * 4 } };
}

// ---------------- IA ----------------
// Erro de execução (mira/força) em função do nível do time.
// O erro cresce com a força: chute forte/arriscado erra mais que um toque curto.
export const aimError = (lv, power = 0.5) => {
  const e = 1 - lv / 100, r = 1 + TUNE.riskK * (power - 0.5);
  return { yaw: (TUNE.aimYaw[0] + e * TUNE.aimYaw[1]) * r, power: (TUNE.aimPow[0] + e * TUNE.aimPow[1]) * r };
};

function cloneWorld(src) {
  return {
    ball: { p: { x: src.ball.p.x, y: BALL_R, z: src.ball.p.z }, v: { x: 0, y: 0, z: 0 } },
    pins: src.pins.map(p => ({ t: p.t, gk: p.gk, r: p.r, h: p.h, hx: p.hx, hz: p.hz, x: p.x, z: p.z, vx: 0, vz: 0 })),
    mouth: 0, lastTouch: 0, kicker: 0, t: 0, levels: src.levels, onHit: null,
  };
}

// Simula um chute inteiro (com defesa, colisões e regras) e devolve o resultado.
const SIM_DT = 1 / 75;
function simulateKick(base, team, yaw, power, dt = SIM_DT) {
  const w = cloneWorld(base);
  w.kicker = team; w.lastTouch = team;
  const v = kickVelocity(power, yaw);
  w.ball.v.x = v.x; w.ball.v.y = v.y; w.ball.v.z = v.z; w.ball.p.y = BALL_R + 0.001;
  for (let i = 0; i < 9 / dt; i++) {
    const ev = worldStep(w, dt, true);
    if (ev) return { ev, w };
    const bv = w.ball.v;
    if (bv.x * bv.x + bv.y * bv.y + bv.z * bv.z < 0.0025 && w.ball.p.y <= BALL_R + 0.002) break;
  }
  return { ev: { type: 'stop' }, w };
}

// Quão bom é ter a bola parada em p (com os pinos onde estão) para o próximo chute do time.
function shotQuality(w, team) {
  const d = team === 0 ? 1 : -1, gx = d * HALF_L, p = w.ball.p;
  const depth = d * (gx - p.x);
  if (depth < 1.2) return 0;
  const D = Math.hypot(depth, p.z);
  let open = 0;
  const N = 11;
  for (let i = 0; i < N; i++) {
    const zt = -GW / 2 + 0.45 + (GW - 0.9) * i / (N - 1);
    const sx = gx - p.x, sz = zt - p.z, sl = sx * sx + sz * sz;
    let blocked = false;
    for (const pin of w.pins) {
      const t = ((pin.x - p.x) * sx + (pin.z - p.z) * sz) / sl;
      if (t <= 0 || t >= 1.02) continue;
      const qx = p.x + sx * t - pin.x, qz = p.z + sz * t - pin.z, rr = pin.r + BALL_R + 0.2;
      if (qx * qx + qz * qz < rr * rr) { blocked = true; break; }
    }
    if (!blocked) open++;
  }
  const dist = clamp(1.25 - D / 30, 0, 1);
  const ang = clamp(1.25 * depth / D, 0, 1);
  return 0.65 * (open / N) * dist * ang;
}

// Quanto vale cada situação para quem vai chutar, em "100 x (chance de o próximo gol ser nosso -
// chance de ser deles)". Os números foram medidos com o simulador de partidas (tools/), com bolas
// paradas de toque único. Tabelas por faixa de campo: índice 0 = perto do próprio gol, último = perto do gol adversário.
export const VALUES = {
  posse: [65, 52, 36, 33, 16],         // posse do ADVERSÁRIO (2 toques) onde a bola parou, pela nossa posição de campo
  lateral: [3, 3, 13, 37, 36],         // nosso lateral (toque único): só vale a pena no campo de ataque
  escanteio: 22,                       // nosso escanteio (toque único, chute rente à linha em direção ao gol)
  tiroDeMeta: -5,                      // nosso tiro de meta (toque único)
  segundo: { q: 60, base: 0, u: 35 },  // ainda temos o 2º toque: chance de chute (q) + posição
};
// Interpola uma tabela cujos valores ficam no centro de faixas iguais de 0 a 1.
function lerpTable(tab, u) {
  const n = tab.length, f = clamp(u * n - 0.5, 0, n - 1), i = Math.min(n - 2, Math.floor(f));
  return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
}

// Valor do resultado de um chute para o time.
// gv = [valor do gol a favor, valor do gol contra] (muda com o placar e o tempo, ver mood()).
function evalOutcome(res, team, lastTouch, gv = GV_NORMAL) {
  const { ev, w } = res;
  const d = team === 0 ? 1 : -1;
  const prog = x => clamp((d * x + HALF_L) / L, 0, 1);  // 0 = próprio gol, 1 = gol adversário
  if (ev.type === 'goal') return (ev.side > 0 ? 0 : 1) === team ? gv[0] : -gv[1];
  if (ev.type === 'side' || ev.type === 'end') {
    // bola parada: vale o que o time que vai cobrar costuma conseguir com um toque só
    const r = restartFor(w, ev), mine = r.team === team, u = prog(r.spot.x);
    let v;
    if (r.label === 'ESCANTEIO') v = VALUES.escanteio;
    else if (r.label === 'TIRO DE META') v = VALUES.tiroDeMeta;
    else v = lerpTable(VALUES.lateral, mine ? u : 1 - u);
    return mine ? v : -v;
  }
  const p = w.ball.p, u = prog(p.x);
  // último toque: a posse vai para o adversário onde a bola parou
  if (lastTouch) return -lerpTable(VALUES.posse, u);
  // ainda temos mais um toque: vale a chance de gol a partir dali
  const q = shotQuality(w, team), s = VALUES.segundo;
  return s.q * q + s.base * (1 - q) + s.u * u;
}

// Audácia: perdendo no fim do jogo, a CPU aceita arriscar (um gol sofrido pesa menos que um gol feito);
// ganhando no fim, ela joga mais segura. Empatado ou com tempo de sobra, joga normal.
const GV_NORMAL = [100, 100];
function mood(src, team) {
  if (!src.score || src.golden) return GV_NORMAL;
  const diff = src.score[team] - src.score[1 - team];
  const late = src.timeLeft !== undefined && src.timeLeft < 30;
  if (!late || diff === 0) return GV_NORMAL;
  if (diff < 0) return diff === -1 ? [100, 55] : [100, 75];
  return diff === 1 ? [65, 100] : [85, 100];
}

// Planejador: testa centenas de chutes, depois confere os melhores com o erro de execução do time.
// É um gerador para poder ser processado em pedaços, sem travar a animação.
function* planner(src, team, lastTouch, errOverride) {
  const base = cloneWorld(src);
  const bp = base.ball.p;
  const d = team === 0 ? 1 : -1, gx = d * HALF_L;
  const P = TUNE.plan;
  const errAt = pw => errOverride || aimError(src.levels[team].team, pw);
  const gv = mood(src, team);
  const cands = [];
  const test = (yaw, power) => {
    const r = simulateKick(base, team, yaw, power);
    cands.push({ yaw, power, val: evalOutcome(r, team, lastTouch, gv), kind: r.ev.type });
  };
  // 1) chutes ao gol: varre a boca do gol (cantos incluídos) com várias forças
  const depth = d * (gx - bp.x);
  if (depth > 1.5 && Math.hypot(depth, bp.z) < 55) {
    for (let zt = -GW / 2 + 0.3; zt <= GW / 2 - 0.3 + 1e-6; zt += P.zStep) {
      const yaw = Math.atan2(zt - bp.z, gx - bp.x);
      for (let pw = 0.04; pw <= 1.0001; pw += P.pStep) { test(yaw, pw); yield; }
    }
  }
  // 1b) bola colada na linha de fundo (escanteio): chute rente à linha, em direção ao gol.
  //     A bola corre pela linha e pode entrar direto ou desviar no goleiro.
  if (depth <= 3 && Math.abs(bp.z) > GW / 2) {
    const along = Math.atan2(-Math.sign(bp.z), 0);
    for (let a = -2.6; a <= 2.6 + 1e-6; a += 0.2) {
      for (let pw = 0.3; pw <= 1.0001; pw += 0.05) { test(along + a * Math.PI / 180, pw); yield; }
    }
  }
  // 2) jogadas: avançar, buscar espaço, tabelar no adversário para ganhar lateral/escanteio
  const gy = Math.atan2(-bp.z * 0.5, gx - bp.x);
  for (let a = -120; a <= 120; a += P.aStep) {
    const yaw = gy + a * Math.PI / 180;
    for (let pw = 0.06; pw <= 1.0001; pw += P.pwStep) { test(yaw, pw); yield; }
  }
  const pickTop = (n) => {
    cands.sort((a, b) => b.val - a.val);
    const top = [];
    for (const c of cands) {
      if (top.length >= n) break;
      if (top.some(t => Math.abs(angDiff(t.yaw, c.yaw)) < 0.012 && Math.abs(t.power - c.power) < 0.035)) continue;
      top.push(c);
    }
    return top;
  };
  // 2b) refinamento: ajuste fino de mira e força em volta das melhores ideias
  for (const c of pickTop(P.refine)) {
    for (const da of [-1.6, -0.9, -0.45, -0.2, 0.2, 0.45, 0.9, 1.6]) {
      for (const dp of [-0.03, 0, 0.03]) { test(c.yaw + da * Math.PI / 180, clamp(c.power + dp, 0.02, 1)); yield; }
    }
  }
  // 3) robustez: os melhores candidatos são re-simulados com o erro de mira do time
  // (o erro usado aqui tem um piso: prefere jogadas com margem, que não dependem de acertar no milímetro)
  const top = pickTop(P.top);
  let best = top[0] || { yaw: gy, power: 0.4, val: 0 };
  let bestScore = -Infinity;
  for (const c of top) {
    let sum = 0;
    const K = P.K, e = errAt(c.power), ys = Math.max(e.yaw, P.floorYaw), ps = Math.max(e.power, P.floorPow);
    for (let k = 0; k < K; k++) {
      // conferência com a física exata do jogo (a busca usa um passo maior, mais rápido e menos preciso)
      const r = simulateKick(base, team, c.yaw + gauss() * ys, clamp(c.power + gauss() * ps, 0.02, 1), P.fineDt);
      sum += evalOutcome(r, team, lastTouch, gv);
      yield;
    }
    const score = (1 - P.wMean) * c.val + P.wMean * (sum / K);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return { yaw: best.yaw, power: best.power, kind: best.kind, score: bestScore };
}

// Acesso ao motor sem gráficos, usado pelo simulador de partidas em tools/sim.mjs.
export const engine = { TUNE, L, W, HALF_L, HALF_W, GW, BALL_R, ZSCALE, PHYS_DT, worldStep, restartFor, planner, cloneWorld, simulateKick, evalOutcome, shotQuality, VALUES, aimError, kickVelocity, gauss, clamp };

let sharedRenderer = null;
function getRenderer(canvas) {
  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    sharedRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  return sharedRenderer;
}

// =====================================================================
//  Partida
//  Time 0 = usuário (ataca +X).  Time 1 = CPU (ataca -X).
// =====================================================================
export class Match {
  /**
   * o: { canvas, codes:[c0,c1], kits:[k0,k1], formations:[f0,f1], levels:[{team,gk},{team,gk}],
   *      duration, stadium, stadiumKit, needWinner(score) -> bool (gol de ouro), onEnd(score, golden) }
   */
  constructor(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.r = getRenderer(o.canvas);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fd0ff);
    this.scene.fog = new THREE.Fog(0x9fd0ff, 140, 380);
    this.cam = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 600);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3d5c2a, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(25, 50, 15); this.scene.add(sun);

    this.blobTex = blobTexture();
    this.disposables = [];
    this.buildField();
    this.buildGoals();
    this.buildBall();
    this.buildPins();
    this.buildAimArrow();
    if (o.stadium) this.scene.add(buildStadium(o.stadium, o.stadiumKit || o.kits[0], { L, W }));

    // estado
    this.score = [0, 0];
    this.timeLeft = o.duration || 90;
    this.timeUp = false;
    this.golden = false;
    this.state = 'idle';
    this.possession = Math.random() < 0.5 ? 0 : 1;
    this.touches = 0;
    this.lastTouch = this.possession;
    this.kicker = this.possession;
    this.maxTouches = 1;
    this.t = 0;
    this.levels = o.levels;
    this.onHit = (type, imp) => (type === 'post' ? sfx.post() : sfx.hit(imp));
    this.yaw = 0; this.autoYaw = 0; this.autoYawOn = true;
    this.power = 0; this.powerT = 0; this.showPower = 0;
    this.mouth = 0;
    this.paused = false;
    this.camPos = new THREE.Vector3(-8, 3, 0);
    this.camLook = new THREE.Vector3(0, 1, 0);
    this.hud = {
      t0: document.getElementById('hT0'), t1: document.getElementById('hT1'),
      s0: document.getElementById('hS0'), s1: document.getElementById('hS1'),
      time: document.getElementById('hTime'), turn: document.getElementById('hTurn'),
      dots: document.getElementById('hDots'), power: document.getElementById('powerFill'),
      powerWrap: document.getElementById('powerBar'), kick: document.getElementById('kickBtn'),
      banner: document.getElementById('banner'), radar: document.getElementById('radar'),
    };
    this.hud.t0.textContent = o.codes[0]; this.hud.t1.textContent = o.codes[1];
    this.hud.t0.style.background = o.kits[0].c1; this.hud.t0.style.color = o.kits[0].text;
    this.hud.t1.style.background = o.kits[1].c1; this.hud.t1.style.color = o.kits[1].text;
    this.radarCtx = this.hud.radar.getContext('2d');
    this.lastHud = {};

    this.bindInput();
    this.onResize();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);

    // a bola entra rolando pela lateral até o centro
    this.ball.p.set(-4, BALL_R, HALF_W + 2.5);
    this.banner('SAÍDA DE BOLA', 1.6);
    this.startTransition({ x: 0, z: 0 }, 1.8, () => { sfx.whistle(); this.startAim(); });
  }

  // ---------------- Construção da cena ----------------
  buildField() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ color: 0x2f6a2a }));
    ground.rotation.x = -Math.PI / 2; this.scene.add(ground);
    const { tex, fw, fh } = fieldTexture(this.r);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshLambertMaterial({ map: tex }));
    field.rotation.x = -Math.PI / 2; field.position.y = 0.002; this.scene.add(field);
    // bandeirinhas de escanteio
    const flagMat = new THREE.MeshLambertMaterial({ color: 0xffdd00 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      pole.position.set(sx * (HALF_L + 0.3), 0.75, sz * (HALF_W + 0.3));
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), flagMat);
      flag.position.set(sx * (HALF_L + 0.3) + 0.25, 1.32, sz * (HALF_W + 0.3)); flag.material.side = THREE.DoubleSide;
      this.scene.add(pole, flag);
    }
  }

  buildGoals() {
    const postMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const netMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
    for (const s of [1, -1]) {
      const x = s * HALF_L;
      for (const zs of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(POST_R, POST_R, GH, 12), postMat);
        post.position.set(x, GH / 2, zs * GW / 2); this.scene.add(post);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(POST_R, POST_R, GW + 2 * POST_R, 12), postMat);
      bar.rotation.x = Math.PI / 2; bar.position.set(x, GH, 0); this.scene.add(bar);
      // rede
      const back = gridLines(GW, GH, 20, 8, netMat); back.rotation.y = Math.PI / 2; back.position.set(x + s * GD, GH / 2, 0);
      const top = gridLines(GD, GW, 6, 20, netMat); top.rotation.x = Math.PI / 2; top.position.set(x + s * GD / 2, GH, 0);
      this.scene.add(back, top);
      for (const zs of [-1, 1]) { const side = gridLines(GD, GH, 6, 8, netMat); side.position.set(x + s * GD / 2, GH / 2, zs * GW / 2); this.scene.add(side); }
    }
  }

  buildBall() {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshLambertMaterial({ map: ballTexture() }));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(mesh, shadow);
    this.ball = { p: new THREE.Vector3(0, BALL_R, 0), v: new THREE.Vector3(), mesh, shadow, prev: new THREE.Vector3() };
  }

  buildPins() {
    const o = this.o;
    this.pins = [];
    const geos = {};
    for (const role of Object.keys(ROLE_SIZE)) {
      const { h, r } = ROLE_SIZE[role];
      geos[role] = { body: new THREE.CylinderGeometry(r * 0.97, r * 1.06, h - r, 22), head: new THREE.SphereGeometry(r * 0.97, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2) };
    }
    const shadowMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false });
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    const gkCol0 = keeperColor(o.kits[0], o.kits[1]);
    const gkCol1 = keeperColor(o.kits[0], o.kits[1], [gkCol0]);
    for (let t = 0; t < 2; t++) {
      const d = t === 0 ? 1 : -1;
      const kit = o.kits[t];
      const bodyMat = new THREE.MeshLambertMaterial({ map: kitTexture(kit, o.codes[t]) });
      const headMat = new THREE.MeshLambertMaterial({ color: kit.head || kit.c2 });
      const gkKit = { pattern: 'solid', c1: t === 0 ? gkCol0 : gkCol1, text: '#111', stroke: '#fff' };
      const gkBody = new THREE.MeshLambertMaterial({ map: kitTexture(gkKit, o.codes[t]) });
      const gkHead = new THREE.MeshLambertMaterial({ color: 0x222222 });
      const list = [{ role: 'GK', x: 0, z: 0, gk: true }, ...FORMATIONS[o.formations[t]]];
      for (const f of list) {
        const { h, r } = ROLE_SIZE[f.role];
        const hx = f.gk ? d * (-HALF_L + 0.9) : d * (-HALF_L + f.x * L);
        const hz = d * f.z * ZSCALE;
        const g = new THREE.Group();
        const bm = (f.gk ? gkBody : bodyMat).clone(), hm = (f.gk ? gkHead : headMat).clone();
        bm.transparent = true; hm.transparent = true;
        const body = new THREE.Mesh(geos[f.role].body, bm); body.position.y = (h - r) / 2;
        const head = new THREE.Mesh(geos[f.role].head, hm); head.position.y = h - r;
        const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.01; sh.scale.setScalar(r * 3.2);
        g.add(body, head, sh);
        g.position.set(hx, 0, hz);
        this.scene.add(g);
        this.pins.push({ t, role: f.role, gk: !!f.gk, h, r, hx, hz, x: hx, z: hz, vx: 0, vz: 0, g, fx: hx, fz: hz, mats: [bm, hm], op: 1 });
      }
    }
  }

  buildAimArrow() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.12); shape.lineTo(2.2, -0.12); shape.lineTo(2.2, -0.35); shape.lineTo(3.0, 0); shape.lineTo(2.2, 0.35); shape.lineTo(2.2, 0.12); shape.lineTo(0, 0.12);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const g = new THREE.Group(); g.add(m); m.position.x = 0.6; g.visible = false;
    this.scene.add(g); this.arrow = g;
    this.buildAimGuide();
  }

  // Guia de mira do usuário: linha no chão até o fim do campo + trajetória prevista da bola
  // com a força atual (pontos), marca de onde ela quica e marca de onde ela para/bate.
  buildAimGuide() {
    const g = new THREE.Group(); g.visible = false;
    // linha reta no chão (direção)
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), lineMat);
    line.rotation.x = -Math.PI / 2; line.position.y = 0.02;
    const lineG = new THREE.Group(); lineG.add(line);
    // pontos da trajetória
    const N = 90;
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.95, depthWrite: false });
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), dotMat, N);
    dots.count = 0; dots.frustumCulled = false;
    // sombras dos pontos no chão (ajudam a ver a altura)
    const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
    const shGeo = new THREE.CircleGeometry(0.07, 10); shGeo.rotateX(-Math.PI / 2);
    const shadows = new THREE.InstancedMesh(shGeo, shMat, N);
    shadows.count = 0; shadows.frustumCulled = false;
    // anéis: primeiro quique e ponto final
    const ringGeo = new THREE.RingGeometry(0.42, 0.6, 28); ringGeo.rotateX(-Math.PI / 2);
    const land = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.9, depthWrite: false }));
    const end = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    end.add(new THREE.Mesh(new THREE.CircleGeometry(0.16, 16).rotateX(-Math.PI / 2), end.material));
    g.add(lineG, dots, shadows, land, end);
    this.scene.add(g);
    this.guide = { g, lineG, line, lineMat, dots, shadows, land, end, N, m4: new THREE.Matrix4() };
  }

  // Simula o chute (sem os pinos se mexerem) e posiciona a guia.
  updateAimGuide() {
    const G = this.guide;
    const show = this.state === 'aim' && this.possession === 0;
    G.g.visible = show;
    if (!show) return;
    const b = this.ball.p, yaw = this.yaw, cx = Math.cos(yaw), cz = Math.sin(yaw);
    // linha no chão: até sair do campo
    let tMax = 200;
    if (cx > 1e-6) tMax = Math.min(tMax, (HALF_L - b.x) / cx); else if (cx < -1e-6) tMax = Math.min(tMax, (-HALF_L - b.x) / cx);
    if (cz > 1e-6) tMax = Math.min(tMax, (HALF_W - b.z) / cz); else if (cz < -1e-6) tMax = Math.min(tMax, (-HALF_W - b.z) / cz);
    tMax = Math.max(0.1, tMax);
    const ex = b.x + cx * tMax, ez = b.z + cz * tMax;
    const onTarget = ex >= HALF_L - 1e-3 && Math.abs(ez) < GW / 2 - BALL_R;
    G.line.scale.x = tMax; G.line.position.x = tMax / 2;
    G.lineG.position.set(b.x, 0, b.z); G.lineG.rotation.y = -yaw;
    G.lineMat.color.set(onTarget ? 0x4dff88 : 0xffffff);
    G.lineMat.opacity = onTarget ? 0.6 : 0.35;

    // trajetória com a força atual
    const v0 = kickVelocity(this.power, yaw);
    const p = { x: b.x, y: BALL_R + 0.001, z: b.z }, v = { x: v0.x, y: v0.y, z: v0.z };
    const h = PHYS_DT, step = 0.85;
    let n = 0, acc = step, landed = false, endKind = 'stop', lx = 0, lz = 0;
    let px = p.x, pz = p.z;
    for (let i = 0; i < 240 * 6 && n < G.N; i++) {
      const wasAir = p.y > BALL_R + 1e-3;
      integrateFree(p, v, h);
      if (!landed && wasAir && p.y <= BALL_R + 1e-3) { landed = true; lx = p.x; lz = p.z; }
      acc += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z;
      // pino no caminho (posição atual dos pinos)
      let hit = false;
      for (const q of this.pins) {
        const dx = p.x - q.x, dz = p.z - q.z, rr = q.r + BALL_R;
        if (dx * dx + dz * dz < rr * rr && p.y - BALL_R < q.h) { hit = true; break; }
      }
      if (hit) { endKind = 'pin'; break; }
      if (Math.abs(p.x) > HALF_L) {
        const inMouth = Math.abs(p.z) < GW / 2 - BALL_R && p.y < GH - BALL_R;
        endKind = inMouth ? (p.x > 0 ? 'goal' : 'own') : 'out';
        break;
      }
      if (Math.abs(p.z) > HALF_W) { endKind = 'out'; break; }
      if (acc >= step) {
        acc = 0;
        G.m4.makeTranslation(p.x, p.y, p.z); G.dots.setMatrixAt(n, G.m4);
        G.m4.makeTranslation(p.x, 0.015, p.z); G.shadows.setMatrixAt(n, G.m4);
        n++;
      }
      if (v.x === 0 && v.z === 0 && p.y <= BALL_R + 1e-3) break;
    }
    G.dots.count = n; G.shadows.count = n;
    G.dots.instanceMatrix.needsUpdate = true; G.shadows.instanceMatrix.needsUpdate = true;
    G.land.visible = landed && endKind !== 'goal';
    G.land.position.set(lx, 0.025, lz);
    G.end.position.set(clamp(p.x, -HALF_L - 1, HALF_L + 1), endKind === 'goal' || endKind === 'own' ? p.y : 0.03, clamp(p.z, -HALF_W, HALF_W));
    G.end.material.color.set(endKind === 'goal' ? 0x4dff88 : endKind === 'pin' ? 0xff9a3c : endKind === 'stop' ? 0xffffff : 0xff4d4d);
    if (endKind === 'goal' || endKind === 'own') G.end.rotation.set(0, 0, Math.PI / 2); else G.end.rotation.set(0, 0, 0);
  }

  // ---------------- Entrada ----------------
  bindInput() {
    let drag = null;
    this._down = e => {
      unlockAudio();
      if (e.target !== this.canvas) return;
      drag = { id: e.pointerId, x: e.clientX };
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { }
    };
    this._move = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x; drag.x = e.clientX;
      // arrasto lento = ajuste fino; arrasto rápido = giro grande
      const sens = 0.0016 + 0.0052 * clamp(Math.abs(dx) / 28, 0, 1);
      if (this.canUserAim()) { this.yaw += dx * sens; this.autoYawOn = false; }
    };
    this._up = e => { if (drag && drag.id === e.pointerId) drag = null; };
    this._kick = e => { e.preventDefault(); e.stopPropagation(); unlockAudio(); this.userKick(); };
    this._key = e => {
      if (e.code === 'Space') { e.preventDefault(); this.userKick(); }
      if (e.code === 'ArrowLeft' && this.canUserAim()) { this.yaw -= e.shiftKey ? 0.05 : 0.008; this.autoYawOn = false; }
      if (e.code === 'ArrowRight' && this.canUserAim()) { this.yaw += e.shiftKey ? 0.05 : 0.008; this.autoYawOn = false; }
    };
    // botões ◀ ▶: toque = 0,25°, segurando gira devagar
    this.hud.aimL = document.getElementById('aimL'); this.hud.aimR = document.getElementById('aimR');
    this.nudge = 0;
    this._nudgeL = e => { e.preventDefault(); e.stopPropagation(); this.startNudge(-1); };
    this._nudgeR = e => { e.preventDefault(); e.stopPropagation(); this.startNudge(1); };
    this._nudgeEnd = () => { this.nudge = 0; };
    for (const [el, fn] of [[this.hud.aimL, this._nudgeL], [this.hud.aimR, this._nudgeR]]) {
      el.addEventListener('pointerdown', fn);
      el.addEventListener('pointerup', this._nudgeEnd); el.addEventListener('pointerleave', this._nudgeEnd); el.addEventListener('pointercancel', this._nudgeEnd);
    }
    this._resize = () => this.onResize();
    this.canvas.addEventListener('pointerdown', this._down);
    window.addEventListener('pointermove', this._move);
    window.addEventListener('pointerup', this._up);
    window.addEventListener('pointercancel', this._up);
    this.hud.kick.addEventListener('pointerdown', this._kick);
    window.addEventListener('keydown', this._key);
    window.addEventListener('resize', this._resize);
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.r.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.cam.aspect = w / h;
    this.cam.fov = w / h < 1.4 ? 64 : 54;
    this.cam.updateProjectionMatrix();
  }

  startNudge(dir) {
    unlockAudio();
    if (!this.canUserAim()) return;
    this.yaw += dir * 0.0045; this.autoYawOn = false;
    this.nudge = dir; this.nudgeT = 0;
  }

  canUserAim() { return this.state === 'aim' && this.possession === 0 && !this.paused; }

  setPaused(p) { this.paused = p; }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this._down);
    window.removeEventListener('pointermove', this._move);
    window.removeEventListener('pointerup', this._up);
    window.removeEventListener('pointercancel', this._up);
    this.hud.kick.removeEventListener('pointerdown', this._kick);
    for (const [el, fn] of [[this.hud.aimL, this._nudgeL], [this.hud.aimR, this._nudgeR]]) {
      el.removeEventListener('pointerdown', fn);
      el.removeEventListener('pointerup', this._nudgeEnd); el.removeEventListener('pointerleave', this._nudgeEnd); el.removeEventListener('pointercancel', this._nudgeEnd);
    }
    window.removeEventListener('keydown', this._key);
    window.removeEventListener('resize', this._resize);
    this.scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) { const m = obj.material; if (m.map) m.map.dispose(); m.dispose(); }
    });
    this.r.renderLists.dispose();
  }

  // ---------------- Fluxo da partida ----------------
  banner(text, dur = 1.5, cls = '') {
    const b = this.hud.banner;
    b.textContent = text; b.className = 'show ' + cls;
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => { b.className = ''; }, dur * 1000);
  }

  // anima a bola (opcional) e todos os pinos para a formação
  startTransition(ballTo, dur, next) {
    this.state = 'transition';
    this.arrow.visible = false;
    this.anim = {
      t: 0, dur,
      bx: this.ball.p.x, bz: this.ball.p.z, by: this.ball.p.y,
      to: ballTo, next,
    };
    for (const p of this.pins) { p.fx = p.x; p.fz = p.z; p.vx = 0; p.vz = 0; }
    this.ball.v.set(0, 0, 0);
  }

  updateTransition(dt) {
    const a = this.anim; a.t += dt;
    const k = ease(Math.min(1, a.t / a.dur));
    for (const p of this.pins) { p.x = p.fx + (p.hx - p.fx) * k; p.z = p.fz + (p.hz - p.fz) * k; }
    if (a.to) {
      this.ball.p.x = a.bx + (a.to.x - a.bx) * k;
      this.ball.p.z = a.bz + (a.to.z - a.bz) * k;
      this.ball.p.y = BALL_R + (a.by - BALL_R) * (1 - k);
    }
    if (a.t >= a.dur) {
      this.resolveOverlaps();
      const n = a.next; this.anim = null; n();
    }
  }

  // Se após reorganizar algum pino ficou em cima da bola, ele "empurra" a bola para fora.
  resolveOverlaps() {
    const b = this.ball.p;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const p of this.pins) {
        const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), md = p.r + BALL_R + 0.03;
        if (d < md) {
          const nx = d > 1e-4 ? dx / d : (p.t === 0 ? 1 : -1), nz = d > 1e-4 ? dz / d : 0;
          b.x = p.x + nx * md; b.z = p.z + nz * md; moved = true;
        }
      }
      if (!moved) break;
    }
    b.x = clamp(b.x, -HALF_L + BALL_R, HALF_L - BALL_R);
    b.z = clamp(b.z, -HALF_W + BALL_R, HALF_W - BALL_R);
    b.y = BALL_R;
  }

  goalYaw(team) {
    const gx = team === 0 ? HALF_L : -HALF_L;
    return Math.atan2(0 - this.ball.p.z, gx - this.ball.p.x);
  }

  startAim() {
    if (this.maybeEnd()) return;
    this.state = 'aim';
    this.stateT = 0;
    this.powerT = Math.random() * POWER_PERIOD;
    this.ball.v.set(0, 0, 0);
    for (const p of this.pins) { p.vx = 0; p.vz = 0; }
    if (this.possession === 0) {
      if (this.touches === 0 || this.autoYawOn) { this.autoYaw = this.goalYaw(0); this.autoYawOn = true; }
      else this.autoYawOn = false;
    } else {
      this.startPlanning();
    }
  }

  userKick() {
    if (!this.canUserAim() || this.stateT < 0.15) return;
    this.kick(0, this.power, this.yaw);
  }

  kick(team, power, yaw) {
    const v = kickVelocity(power, yaw);
    this.ball.v.set(v.x, v.y, v.z);
    this.ball.p.y = BALL_R + 0.001;
    this.showPower = power;
    this.lastTouch = team;
    this.kicker = team;
    this.touches++;
    this.mouth = 0;
    this.t = 0;
    this.stopFrames = 0;
    this.state = 'moving';
    this.stateT = 0;
    this.arrow.visible = false;
    for (const p of this.pins) { p.vx = 0; p.vz = 0; }
    sfx.kick(power);
  }

  onBallStopped() {
    for (const p of this.pins) { p.vx = 0; p.vz = 0; }
    if (this.maybeEnd()) return;
    if (this.touches < this.maxTouches) { this.startAim(); return; }
    // inverte a posse e reorganiza
    this.possession = 1 - this.possession;
    this.touches = 0;
    this.maxTouches = 2;
    this.autoYawOn = true;
    this.banner(this.possession === 0 ? 'SUA POSSE' : 'POSSE DO ADVERSÁRIO', 1.1, 'small');
    this.startTransition(null, 0.9, () => this.startAim());
  }

  onGoal(side) {
    const scorer = side > 0 ? 0 : 1;
    this.score[scorer]++;
    this.state = 'goal'; this.stateT = 0;
    this.goalScorer = scorer;
    const own = scorer !== this.lastTouch && this.kicker !== scorer;
    this.banner(own ? 'GOL CONTRA!' : 'GOOOL!', 2.4, scorer === 0 ? 'goal' : 'goal cpu');
    sfx.goal();
  }

  onOut(ev) {
    this.state = 'out'; this.stateT = 0;
    const r = restartFor(this, ev);
    this.outInfo = r;
    sfx.whistle();
    this.banner(r.label + (r.team === 0 ? ' • SUA BOLA' : ' • ADVERSÁRIO'), 1.6, 'small');
  }

  afterOut() {
    if (this.maybeEnd()) return;
    const { team, spot } = this.outInfo;
    // bola parada (lateral, escanteio, tiro de meta): toque único, como na saída de bola
    this.possession = team; this.touches = 0; this.maxTouches = 1; this.autoYawOn = true;
    this.startTransition(spot, 1.1, () => this.startAim());
  }

  afterGoal() {
    if (this.golden) { this.endMatch(); return; }
    if (this.maybeEnd()) return;
    this.possession = 1 - this.goalScorer; this.touches = 0; this.maxTouches = 1; this.autoYawOn = true;
    this.startTransition({ x: 0, z: 0 }, 1.8, () => { sfx.whistle(); this.startAim(); });
  }

  // Tempo esgotado: termina, ou entra no gol de ouro se a partida precisa de um vencedor.
  maybeEnd() {
    if (!this.timeUp) return false;
    if (!this.golden && this.o.needWinner && this.o.needWinner(this.score)) {
      this.golden = true;
      this.timeUp = false;
      sfx.whistle();
      this.banner('GOL DE OURO!', 2.2, 'small');
      return false;
    }
    this.endMatch();
    return true;
  }

  endMatch() {
    if (this.state === 'ended') return;
    this.state = 'ended';
    sfx.whistle(); setTimeout(() => sfx.whistle(), 350); setTimeout(() => sfx.whistle(), 700);
    this.banner('FIM DE JOGO', 2.5);
    setTimeout(() => this.o.onEnd && this.o.onEnd(this.score.slice(), this.golden), 2300);
  }

  // ---------------- Física ----------------
  stepPhysics(h, detect) { return worldStep(this, h, detect); }

  // ---------------- IA da CPU ----------------
  startPlanning() {
    this.plan = null;
    this.planGen = planner(this, this.possession, this.touches + 1 >= this.maxTouches);
  }

  // processa o planejador por no máximo `budget` ms
  stepPlanning(budget) {
    if (!this.planGen) return;
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      const r = this.planGen.next();
      if (r.done) { this.plan = r.value; this.planGen = null; this.planT = this.stateT; this.cpuStartYaw = this.yaw; return; }
    }
  }

  // versão síncrona (usada em testes)
  cpuPlan() {
    const g = planner(this, this.possession, this.touches + 1 >= this.maxTouches);
    let r; do { r = g.next(); } while (!r.done);
    return r.value;
  }

  // ---------------- Loop ----------------
  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) this.update(dt);
    this.updateVisuals(dt);
    this.r.render(this.scene, this.cam);
    this.updateHud();
  }

  update(dt) {
    this.stateT = (this.stateT || 0) + dt;
    const b = this.ball;
    b.prev.copy(b.p);
    switch (this.state) {
      case 'transition': this.updateTransition(dt); break;
      case 'aim': {
        if (this.possession === 0) {
          this.powerT += dt;
          const ph = (this.powerT % POWER_PERIOD) / POWER_PERIOD;
          this.power = ph < 0.5 ? ph * 2 : 2 - ph * 2;
          if (this.autoYawOn) this.yaw += angDiff(this.yaw, this.autoYaw) * (1 - Math.exp(-6 * dt));
          if (this.nudge) { this.nudgeT += dt; if (this.nudgeT > 0.3) this.yaw += this.nudge * dt * Math.min(0.5, 0.09 + (this.nudgeT - 0.3) * 0.35); }
          this.showPower = this.power;
        } else {
          this.stepPlanning(14);
          this.powerT += dt;
          const ph = (this.powerT % POWER_PERIOD) / POWER_PERIOD;
          const osc = ph < 0.5 ? ph * 2 : 2 - ph * 2;
          if (!this.plan) { this.showPower = osc; break; }
          const t = this.stateT - this.planT;
          const k = ease(Math.min(1, t / 0.8));
          this.yaw = this.cpuStartYaw + angDiff(this.cpuStartYaw, this.plan.yaw) * k;
          this.showPower = t < 0.9 ? osc : this.plan.power;
          if (t > 1.15 && this.stateT > 1.3) {
            const err = aimError(this.o.levels[1].team, this.plan.power);
            this.kick(1, clamp(this.plan.power + gauss() * err.power, 0.02, 1), this.plan.yaw + gauss() * err.yaw);
          }
        }
        break;
      }
      case 'moving': {
        const n = Math.ceil(dt / PHYS_DT), h = dt / n;
        for (let i = 0; i < n; i++) {
          const ev = this.stepPhysics(h, true);
          if (ev) { if (ev.type === 'goal') this.onGoal(ev.side); else this.onOut(ev); break; }
        }
        if (!this.timeUp && !this.golden) { this.timeLeft -= dt; if (this.timeLeft <= 0) { this.timeLeft = 0; this.timeUp = true; } }
        if (this.state === 'moving') {
          const sp = b.v.length();
          if (sp < 0.05 && b.p.y <= BALL_R + 0.002) { this.stopFrames++; if (this.stopFrames > 5) { b.v.set(0, 0, 0); this.onBallStopped(); } }
          else this.stopFrames = 0;
        }
        break;
      }
      case 'goal': case 'out': {
        const n = Math.ceil(dt / PHYS_DT), h = dt / n;
        for (let i = 0; i < n; i++) this.stepPhysics(h, false);
        if (this.state === 'goal' && this.stateT > 2.4) this.afterGoal();
        if (this.state === 'out' && this.stateT > 1.4) this.afterOut();
        break;
      }
    }
  }

  updateVisuals(dt) {
    const b = this.ball;
    // rotação de rolamento
    const dx = b.p.x - b.prev.x, dz = b.p.z - b.prev.z, dl = Math.hypot(dx, dz);
    if (dl > 1e-5) {
      const axis = new THREE.Vector3(dz / dl, 0, -dx / dl);
      b.mesh.rotateOnWorldAxis(axis, dl / BALL_R);
    }
    b.prev.copy(b.p);
    b.mesh.position.copy(b.p);
    const hgt = b.p.y - BALL_R;
    b.shadow.position.set(b.p.x, 0.012, b.p.z);
    b.shadow.scale.setScalar(BALL_R * 3 * (1 + hgt * 0.15));
    b.shadow.material.opacity = Math.max(0.25, 1 - hgt * 0.15);
    for (const p of this.pins) p.g.position.set(p.x, 0, p.z);

    // seta de mira
    const aimingUser = this.state === 'aim' && this.possession === 0;
    this.arrow.visible = this.state === 'aim' && this.possession === 1 && !!this.plan;
    this.updateAimGuide();
    this.arrow.position.set(b.p.x, 0.03, b.p.z);
    this.arrow.rotation.y = -this.yaw;
    this.arrow.children[0].material.color.set(aimingUser ? 0xffffff : 0xff6060);

    // câmera atrás da bola, alinhada com a direção do chute
    const fx = Math.cos(this.yaw), fz = Math.sin(this.yaw);
    const moving = this.state === 'moving' || this.state === 'goal' || this.state === 'out';
    const dist = moving ? 6.8 : 5.4, hcam = moving ? 2.3 : 1.9;
    const tgt = new THREE.Vector3(b.p.x - fx * dist, hcam + (moving ? hgt * 0.5 : 0), b.p.z - fz * dist);
    const look = moving
      ? new THREE.Vector3(b.p.x + fx * 3, 0.6 + hgt * 0.7, b.p.z + fz * 3)
      : new THREE.Vector3(b.p.x + fx * 14, 0.8, b.p.z + fz * 14);
    const kc = 1 - Math.exp(-(moving ? 5 : 10) * dt);
    this.camPos.lerp(tgt, kc); this.camLook.lerp(look, kc);
    this.cam.position.copy(this.camPos);
    this.cam.lookAt(this.camLook);
    // pinos entre a câmera e a bola ficam semitransparentes
    const cx = this.camPos.x, cz = this.camPos.z, sx = b.p.x - cx, sz = b.p.z - cz, sl = sx * sx + sz * sz;
    for (const p of this.pins) {
      let target = 1;
      if (sl > 1e-4) {
        const t = ((p.x - cx) * sx + (p.z - cz) * sz) / sl;
        if (t > -0.05 && t < 0.98) {
          const qx = cx + sx * t - p.x, qz = cz + sz * t - p.z;
          if (qx * qx + qz * qz < (p.r + 0.45) ** 2 && this.camPos.y < p.h + 0.6) target = 0.28;
        }
      }
      if (Math.abs(p.op - target) > 0.01) {
        p.op += (target - p.op) * Math.min(1, dt * 10);
        p.mats[0].opacity = p.op; p.mats[1].opacity = p.op;
        p.mats[0].depthWrite = p.mats[1].depthWrite = p.op > 0.95;
      }
    }
  }

  updateHud() {
    const H = this.hud, last = this.lastHud;
    const set = (key, el, val, prop = 'textContent') => { if (last[key] !== val) { last[key] = val; el[prop] = val; } };
    set('s0', H.s0, String(this.score[0]));
    set('s1', H.s1, String(this.score[1]));
    const tl = Math.ceil(this.timeLeft);
    set('time', H.time, this.golden ? 'OURO' : `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`);
    let turn = '';
    const tt = this.maxTouches === 1 ? 'TOQUE ÚNICO' : `TOQUE ${this.touches + 1}/2`;
    if (this.state === 'aim') turn = this.possession === 0 ? `SUA VEZ • ${tt}` : (this.plan ? `ADVERSÁRIO • ${tt}` : `ADVERSÁRIO PENSANDO… • ${tt}`);
    else if (this.state === 'moving') turn = this.kicker === 0 ? 'SEU CHUTE' : 'CHUTE DO ADVERSÁRIO';
    if (this.timeUp && this.state !== 'ended') turn += ' • ÚLTIMO LANCE';
    if (this.golden && this.state !== 'ended') turn += ' • GOL DE OURO';
    set('turn', H.turn, turn);
    set('turnCls', H.turn, this.possession === 0 ? 'me' : 'cpu', 'className');
    const left = this.state === 'aim' || this.state === 'moving' ? Math.max(0, this.maxTouches - this.touches) : 0;
    set('dots', H.dots, '●'.repeat(left) + '○'.repeat(Math.max(0, this.maxTouches - left)));
    const pw = Math.round(this.showPower * 100);
    if (last.pwv !== pw) { last.pwv = pw; H.power.style.height = pw + '%'; H.power.style.background = `hsl(${120 - pw * 1.2}, 85%, 50%)`; }
    const kickOn = this.canUserAim();
    set('kickOn', H.kick, kickOn ? 'on' : '', 'className');
    set('aimOn', H.aimL.parentNode, kickOn ? 'aiming' : '', 'className');
    this.drawRadar();
  }

  drawRadar() {
    const c = this.radarCtx, cv = this.hud.radar;
    const w = cv.width, h = cv.height, sx = w / (L + 4), sz = h / (W + 4);
    const X = x => (x + L / 2 + 2) * sx, Z = z => (z + W / 2 + 2) * sz;
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(20,70,25,0.75)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1;
    c.strokeRect(X(-HALF_L), Z(-HALF_W), L * sx, W * sz);
    c.beginPath(); c.moveTo(X(0), Z(-HALF_W)); c.lineTo(X(0), Z(HALF_W)); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(X(HALF_L) - 1, Z(-GW / 2), 3, GW * sz); c.fillRect(X(-HALF_L) - 2, Z(-GW / 2), 3, GW * sz);
    for (const p of this.pins) {
      c.fillStyle = p.gk ? '#ffe14d' : this.o.kits[p.t].c1;
      c.strokeStyle = p.t === 0 ? '#ffffff' : '#000000';
      c.beginPath(); c.arc(X(p.x), Z(p.z), p.gk ? 2.6 : 2.4, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    const b = this.ball.p;
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.moveTo(X(b.x), Z(b.z)); c.lineTo(X(b.x + Math.cos(this.yaw) * 10), Z(b.z + Math.sin(this.yaw) * 10)); c.stroke();
    c.fillStyle = '#fff'; c.strokeStyle = '#000';
    c.beginPath(); c.arc(X(b.x), Z(b.z), 3, 0, Math.PI * 2); c.fill(); c.stroke();
  }
}
