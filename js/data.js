// Times (apenas iniciais e cores aproximadas, sem marcas), formações e tamanhos dos pinos.

// pattern: solid | stripes (verticais) | hoops (horizontais) | tri (3 cores verticais) | band (faixa no peito) | sash (faixa diagonal)
export const TEAMS = [
  { code: 'FLA', name: 'Flamengo',              kit: { pattern: 'hoops',   c1: '#c8102e', c2: '#151515', head: '#151515', text: '#ffffff', stroke: '#000000', n: 6 }, alt: '#f4f4f4' },
  { code: 'PAL', name: 'Palmeiras',             kit: { pattern: 'solid',   c1: '#0b6b3a', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#003b1d' }, alt: '#f4f4f4' },
  { code: 'BOT', name: 'Botafogo',              kit: { pattern: 'solid',   c1: '#141414', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#000000' }, alt: '#f4f4f4' },
  { code: 'CRU', name: 'Cruzeiro',              kit: { pattern: 'solid',   c1: '#1c3f94', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#0b1f4d' }, alt: '#f4f4f4' },
  { code: 'INT', name: 'Internacional',         kit: { pattern: 'solid',   c1: '#d4001a', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#6b000d' }, alt: '#f4f4f4' },
  { code: 'SAO', name: 'São Paulo',             kit: { pattern: 'band',    c1: '#f6f6f6', c2: '#d4001a', c3: '#141414', head: '#d4001a', text: '#141414', stroke: '#ffffff' }, alt: '#d4001a' },
  { code: 'BAH', name: 'Bahia',                 kit: { pattern: 'band',    c1: '#f6f6f6', c2: '#0057b8', c3: '#d4001a', head: '#0057b8', text: '#0057b8', stroke: '#ffffff' }, alt: '#0057b8' },
  { code: 'CAM', name: 'Atlético Mineiro',      kit: { pattern: 'stripes', c1: '#141414', c2: '#f4f4f4', head: '#141414', text: '#ffd400', stroke: '#000000', n: 8 }, alt: '#f4f4f4' },
  { code: 'CAP', name: 'Athletico Paranaense',  kit: { pattern: 'stripes', c1: '#c8102e', c2: '#141414', head: '#141414', text: '#ffffff', stroke: '#000000', n: 8 }, alt: '#f4f4f4' },
  { code: 'COR', name: 'Corinthians',           kit: { pattern: 'band',    c1: '#f6f6f6', c2: '#141414', c3: '#141414', head: '#141414', text: '#141414', stroke: '#ffffff' }, alt: '#141414' },
  { code: 'GRE', name: 'Grêmio',                kit: { pattern: 'tri',     c1: '#0a7ac2', c2: '#141414', c3: '#f4f4f4', head: '#0a7ac2', text: '#ffffff', stroke: '#000000', n: 9 }, alt: '#f4f4f4' },
  { code: 'VAS', name: 'Vasco da Gama',         kit: { pattern: 'sash',    c1: '#141414', c2: '#f4f4f4', head: '#f4f4f4', text: '#ffffff', stroke: '#000000' }, alt: '#f4f4f4' },
  { code: 'FLU', name: 'Fluminense',            kit: { pattern: 'tri',     c1: '#7b1530', c2: '#f4f4f4', c3: '#00613c', head: '#7b1530', text: '#ffffff', stroke: '#000000', n: 9 }, alt: '#f4f4f4' },
  { code: 'RBB', name: 'Red Bull Bragantino',   kit: { pattern: 'band',    c1: '#f6f6f6', c2: '#d0021b', c3: '#d0021b', head: '#d0021b', text: '#d0021b', stroke: '#ffffff' }, alt: '#0b1f4d' },
  { code: 'MIR', name: 'Mirassol',              kit: { pattern: 'solid',   c1: '#ffd200', c2: '#00843d', head: '#00843d', text: '#00843d', stroke: '#ffffff' }, alt: '#00843d' },
  { code: 'VIT', name: 'Vitória',               kit: { pattern: 'hoops',   c1: '#d4001a', c2: '#141414', head: '#d4001a', text: '#ffffff', stroke: '#000000', n: 10 }, alt: '#f4f4f4' },
  { code: 'SAN', name: 'Santos',                kit: { pattern: 'solid',   c1: '#f8f8f8', c2: '#141414', head: '#f8f8f8', text: '#141414', stroke: '#ffffff' }, alt: '#141414' },
  { code: 'CFC', name: 'Coritiba',              kit: { pattern: 'hoops',   c1: '#f4f4f4', c2: '#00663a', head: '#00663a', text: '#00663a', stroke: '#ffffff', n: 6 }, alt: '#00663a' },
  { code: 'CHA', name: 'Chapecoense',           kit: { pattern: 'solid',   c1: '#00843d', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#003b1d' }, alt: '#f4f4f4' },
  { code: 'REM', name: 'Remo',                  kit: { pattern: 'solid',   c1: '#0b1f5c', c2: '#ffffff', head: '#ffffff', text: '#ffffff', stroke: '#000000' }, alt: '#f4f4f4' },
];

export const TEAM = Object.fromEntries(TEAMS.map(t => [t.code, t]));

// Tamanho dos pinos por função (h = altura, r = raio). Zagueiro > meia > atacante.
export const ROLE_SIZE = {
  GK:  { h: 2.6,  r: 0.60 },
  DEF: { h: 2.6,  r: 0.60 },
  MID: { h: 2.25, r: 0.52 },
  FWD: { h: 1.95, r: 0.46 },
};

// x: 0 = linha do próprio gol, 1 = linha do gol adversário. z: -1..1 (largura).
const D = 0.22, MID = 0.47, FW = 0.73;
const row = (role, x, zs) => zs.map(z => ({ role, x, z }));

export const FORMATIONS = {
  '4-3-3':   [...row('DEF', D, [-0.75, -0.25, 0.25, 0.75]), ...row('MID', MID, [-0.5, 0, 0.5]), ...row('FWD', FW, [-0.7, 0, 0.7])],
  '4-2-3-1': [...row('DEF', D, [-0.75, -0.25, 0.25, 0.75]), ...row('MID', 0.40, [-0.3, 0.3]), ...row('MID', 0.56, [-0.65, 0, 0.65]), ...row('FWD', 0.75, [0])],
  '4-4-2':   [...row('DEF', D, [-0.75, -0.25, 0.25, 0.75]), ...row('MID', MID, [-0.75, -0.25, 0.25, 0.75]), ...row('FWD', FW, [-0.35, 0.35])],
  '3-5-2':   [...row('DEF', D, [-0.55, 0, 0.55]), ...row('MID', 0.41, [-0.3, 0.3]), ...row('MID', 0.53, [-0.85, 0, 0.85]), ...row('FWD', FW, [-0.35, 0.35])],
  '5-3-2':   [...row('DEF', D, [-0.45, 0, 0.45]), ...row('DEF', 0.27, [-0.88, 0.88]), ...row('MID', MID, [-0.5, 0, 0.5]), ...row('FWD', FW, [-0.35, 0.35])],
  '3-4-3':   [...row('DEF', D, [-0.55, 0, 0.55]), ...row('MID', MID, [-0.75, -0.25, 0.25, 0.75]), ...row('FWD', FW, [-0.7, 0, 0.7])],
};
export const FORMATION_NAMES = Object.keys(FORMATIONS);

// --- cores ---
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b) { const x = hexRgb(a), y = hexRgb(b); return x.map((v, i) => (v + y[i]) / 2); }
function dominant(kit) {
  if (kit.pattern === 'stripes' || kit.pattern === 'hoops') return mix(kit.c1, kit.c2);
  return hexRgb(kit.c1);
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
export function colorDist(a, b) { return dist(hexRgb(a), hexRgb(b)); }

function altKit(team) {
  const c = team.alt;
  const light = hexRgb(c).reduce((s, v) => s + v, 0) > 500;
  return { pattern: 'solid', c1: c, c2: team.kit.c1, head: team.kit.c1, text: light ? team.kit.c1 : '#ffffff', stroke: light ? '#ffffff' : '#000000' };
}

// Se as cores principais forem parecidas, o visitante (CPU) usa o uniforme reserva.
export function resolveKits(teamA, teamB) {
  const a = teamA.kit;
  let b = teamB.kit;
  if (dist(dominant(a), dominant(b)) < 140) {
    b = altKit(teamB);
    if (dist(dominant(a), dominant(b)) < 140) {
      b = { pattern: 'solid', c1: '#ff8c00', c2: '#222222', head: '#222222', text: '#222222', stroke: '#ffffff' };
    }
  }
  return [a, b];
}

// Cor do goleiro: a mais distante dos dois uniformes.
export function keeperColor(kitA, kitB, avoid = []) {
  const opts = ['#f5d000', '#ff6f00', '#7d2ae8', '#20c997', '#ff4fa3', '#8a8a8a', '#00b7ff'];
  const ref = [dominant(kitA), dominant(kitB), ...avoid.map(hexRgb)];
  let best = opts[0], bd = -1;
  for (const o of opts) {
    const d = Math.min(...ref.map(r => dist(hexRgb(o), r)));
    if (d > bd) { bd = d; best = o; }
  }
  return best;
}

export function kitCss(kit) {
  const { c1, c2, c3 = c2 } = kit;
  switch (kit.pattern) {
    case 'stripes': return `repeating-linear-gradient(90deg, ${c1} 0 6px, ${c2} 6px 12px)`;
    case 'hoops': return `repeating-linear-gradient(0deg, ${c1} 0 6px, ${c2} 6px 12px)`;
    case 'tri': return `repeating-linear-gradient(90deg, ${c1} 0 5px, ${c2} 5px 10px, ${c3} 10px 15px)`;
    case 'band': return `linear-gradient(180deg, ${c1} 0 36%, ${c2} 36% 50%, ${c3} 50% 64%, ${c1} 64%)`;
    case 'sash': return `linear-gradient(135deg, ${c1} 0 38%, ${c2} 38% 58%, ${c1} 58%)`;
    default: return c1;
  }
}
