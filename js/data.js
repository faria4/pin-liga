// Times (apenas iniciais e cores aproximadas, sem marcas), estádios, formações e tamanhos dos pinos.

// ---------------- cores ----------------
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const lum = h => { const [r, g, b] = hexRgb(h); return 0.299 * r + 0.587 * g + 0.114 * b; };
const isLight = h => lum(h) > 150;

// pattern: solid | stripes (verticais) | hoops (horizontais) | tri (3 cores verticais) | trih (3 cores horizontais)
//          band (faixa no peito) | sash (faixa diagonal)
function kit(pattern, c1, c2, c3, o = {}) {
  const light = isLight(c1);
  const text = o.text || (light ? (isLight(c2) ? '#141414' : c2) : '#ffffff');
  return { pattern, c1, c2, c3: c3 || c2, head: o.head || c2, text, stroke: o.stroke || (isLight(text) ? '#000000' : '#ffffff'), n: o.n };
}

// Estádio: shape oval | rect | horse (ferradura, um fundo aberto) | small
// tiers: andares; roof: none | partial | full; seats: [cor1, cor2]; track: pista de atletismo; corners: cantos fechados
const st = (shape, tiers, roof, seats, o = {}) => ({ shape, tiers, roof, seats, track: !!o.track, corners: !!o.corners, steep: !!o.steep, lights: o.lights !== false });

// [código, nome, país, divisão (A/B/X = exterior), uniforme, nível time, nível goleiro, estádio?, pote copa (L/S)?]
const RAW = [
  // ---------- Série A ----------
  ['FLA', 'Flamengo', 'BRA', 'A', kit('hoops', '#c8102e', '#151515', null, { n: 6 }), 82, 76, st('oval', 2, 'full', ['#1d5fbf', '#f2c400'])],
  ['PAL', 'Palmeiras', 'BRA', 'A', kit('solid', '#0b6b3a', '#ffffff'), 82, 80, st('rect', 2, 'full', ['#0b6b3a', '#e8e8e8'], { corners: true })],
  ['BOT', 'Botafogo', 'BRA', 'A', kit('solid', '#141414', '#ffffff'), 74, 72, st('rect', 2, 'full', ['#5a5a5a', '#8c8c8c'], { track: true })],
  ['CRU', 'Cruzeiro', 'BRA', 'A', kit('solid', '#1c3f94', '#ffffff'), 72, 74, st('oval', 2, 'full', ['#1c3f94', '#9a9a9a'])],
  ['INT', 'Internacional', 'BRA', 'A', kit('solid', '#d4001a', '#ffffff'), 70, 70, st('oval', 2, 'full', ['#d4001a', '#f2f2f2'])],
  ['SAO', 'São Paulo', 'BRA', 'A', kit('band', '#f6f6f6', '#d4001a', '#141414', { head: '#d4001a' }), 70, 72, st('oval', 2, 'none', ['#d4001a', '#cfcfcf'])],
  ['BAH', 'Bahia', 'BRA', 'A', kit('band', '#f6f6f6', '#0057b8', '#d4001a', { head: '#0057b8' }), 66, 64, st('horse', 2, 'partial', ['#0057b8', '#d4001a'])],
  ['CAM', 'Atlético Mineiro', 'BRA', 'A', kit('stripes', '#141414', '#f4f4f4', null, { head: '#141414', text: '#ffd400', n: 8 }), 70, 68, st('rect', 2, 'full', ['#141414', '#e0e0e0'], { corners: true })],
  ['CAP', 'Athletico Paranaense', 'BRA', 'A', kit('stripes', '#c8102e', '#141414', null, { head: '#141414', n: 8 }), 62, 64, st('rect', 2, 'full', ['#c8102e', '#141414'], { corners: true })],
  ['COR', 'Corinthians', 'BRA', 'A', kit('band', '#f6f6f6', '#141414', '#141414'), 68, 72, st('rect', 2, 'partial', ['#141414', '#9a9a9a'])],
  ['GRE', 'Grêmio', 'BRA', 'A', kit('tri', '#0a7ac2', '#141414', '#f4f4f4', { head: '#0a7ac2', n: 9 }), 66, 66, st('rect', 2, 'full', ['#0a7ac2', '#141414'], { corners: true })],
  ['VAS', 'Vasco da Gama', 'BRA', 'A', kit('sash', '#141414', '#f4f4f4'), 64, 62, st('rect', 1, 'partial', ['#cfcfcf', '#141414'])],
  ['FLU', 'Fluminense', 'BRA', 'A', kit('tri', '#7b1530', '#f4f4f4', '#00613c', { head: '#7b1530', n: 9 }), 70, 70, st('oval', 2, 'full', ['#1d5fbf', '#f2c400'])],
  ['RBB', 'Red Bull Bragantino', 'BRA', 'A', kit('band', '#f6f6f6', '#d0021b', '#d0021b'), 64, 62, st('small', 1, 'partial', ['#d0021b', '#f2f2f2'])],
  ['MIR', 'Mirassol', 'BRA', 'A', kit('solid', '#ffd200', '#00843d'), 58, 58, st('small', 1, 'none', ['#ffd200', '#00843d'])],
  ['VIT', 'Vitória', 'BRA', 'A', kit('hoops', '#d4001a', '#141414', null, { head: '#d4001a', n: 10 }), 56, 56, st('oval', 1, 'none', ['#d4001a', '#141414'])],
  ['SAN', 'Santos', 'BRA', 'A', kit('solid', '#f8f8f8', '#141414', null, { head: '#f8f8f8' }), 63, 62, st('small', 1, 'partial', ['#f2f2f2', '#141414'])],
  ['CFC', 'Coritiba', 'BRA', 'A', kit('hoops', '#f4f4f4', '#00663a', null, { n: 6 }), 56, 56, st('horse', 2, 'none', ['#00663a', '#f2f2f2'])],
  ['CHA', 'Chapecoense', 'BRA', 'A', kit('solid', '#00843d', '#ffffff'), 50, 52, st('small', 1, 'partial', ['#00843d', '#f2f2f2'])],
  ['REM', 'Remo', 'BRA', 'A', kit('solid', '#0b1f5c', '#ffffff'), 52, 52, st('oval', 2, 'partial', ['#0b1f5c', '#bbbbbb'])],
  // ---------- Série B ----------
  ['CEA', 'Ceará', 'BRA', 'B', kit('stripes', '#141414', '#f4f4f4', null, { head: '#141414', n: 7 }), 58, 56, st('oval', 2, 'full', ['#141414', '#e6e6e6'])],
  ['FOR', 'Fortaleza', 'BRA', 'B', kit('trih', '#0b3d91', '#d4001a', '#f4f4f4', { head: '#0b3d91' }), 60, 58, st('oval', 2, 'full', ['#0b3d91', '#d4001a'])],
  ['JUV', 'Juventude', 'BRA', 'B', kit('stripes', '#00843d', '#f4f4f4', null, { n: 8 }), 54, 54],
  ['SPT', 'Sport', 'BRA', 'B', kit('hoops', '#d4001a', '#141414', null, { n: 8 }), 58, 56, st('rect', 2, 'partial', ['#d4001a', '#141414'])],
  ['GOI', 'Goiás', 'BRA', 'B', kit('solid', '#006b3f', '#ffffff'), 54, 52],
  ['NOV', 'Novorizontino', 'BRA', 'B', kit('solid', '#ffd200', '#141414'), 52, 52],
  ['CUI', 'Cuiabá', 'BRA', 'B', kit('stripes', '#00843d', '#f5d000', null, { n: 6 }), 52, 52],
  ['CRI', 'Criciúma', 'BRA', 'B', kit('stripes', '#ffd200', '#141414', null, { n: 7 }), 52, 50],
  ['AME', 'América Mineiro', 'BRA', 'B', kit('stripes', '#00843d', '#141414', null, { n: 7 }), 54, 52],
  ['AVA', 'Avaí', 'BRA', 'B', kit('stripes', '#0057b8', '#f4f4f4', null, { n: 7 }), 50, 50],
  ['OPE', 'Operário-PR', 'BRA', 'B', kit('hoops', '#141414', '#f4f4f4', null, { n: 6 }), 50, 50],
  ['VIL', 'Vila Nova', 'BRA', 'B', kit('solid', '#c8102e', '#ffffff'), 48, 48],
  ['CRB', 'CRB', 'BRA', 'B', kit('hoops', '#d4001a', '#f4f4f4', null, { n: 6 }), 50, 48],
  ['ACG', 'Atlético Goianiense', 'BRA', 'B', kit('stripes', '#d4001a', '#141414', null, { n: 8 }), 52, 50],
  ['BFS', 'Botafogo-SP', 'BRA', 'B', kit('tri', '#d4001a', '#f4f4f4', '#141414', { n: 8 }), 46, 46],
  ['ATH', 'Athletic Club', 'BRA', 'B', kit('stripes', '#141414', '#f4f4f4', null, { n: 9 }), 46, 46],
  ['PON', 'Ponte Preta', 'BRA', 'B', kit('sash', '#f6f6f6', '#141414'), 48, 48],
  ['NAU', 'Náutico', 'BRA', 'B', kit('stripes', '#d4001a', '#f4f4f4', null, { n: 8 }), 46, 46],
  ['LON', 'Londrina', 'BRA', 'B', kit('solid', '#00aeef', '#ffffff'), 44, 44],
  ['SBE', 'São Bernardo', 'BRA', 'B', kit('solid', '#ffd200', '#141414', null, { head: '#141414' }), 44, 44],
  // ---------- Argentina ----------
  ['RIV', 'River Plate', 'ARG', 'X', kit('sash', '#f6f6f6', '#d4001a'), 78, 74, st('oval', 3, 'partial', ['#d4001a', '#f2f2f2'], { track: true }), 'L'],
  ['BOC', 'Boca Juniors', 'ARG', 'X', kit('band', '#003a70', '#ffcd00', '#ffcd00'), 74, 72, st('horse', 3, 'none', ['#003a70', '#ffcd00'], { steep: true }), 'L'],
  ['RAC', 'Racing Club', 'ARG', 'X', kit('stripes', '#6cace4', '#f4f4f4', null, { n: 7 }), 72, 70, st('oval', 2, 'none', ['#6cace4', '#f2f2f2']), 'L'],
  ['IND', 'Independiente', 'ARG', 'X', kit('solid', '#d4001a', '#ffffff'), 64, 62, null, 'L'],
  ['SLO', 'San Lorenzo', 'ARG', 'X', kit('stripes', '#003a70', '#d4001a', null, { n: 7 }), 60, 60, null, 'S'],
  ['EST', 'Estudiantes', 'ARG', 'X', kit('stripes', '#d4001a', '#f4f4f4', null, { n: 7 }), 68, 66, null, 'L'],
  ['VEL', 'Vélez Sarsfield', 'ARG', 'X', kit('band', '#f6f6f6', '#003a70', '#003a70'), 66, 64, null, 'L'],
  ['TAL', 'Talleres', 'ARG', 'X', kit('stripes', '#0b1f5c', '#f4f4f4', null, { n: 7 }), 62, 60, null, 'L'],
  ['LAN', 'Lanús', 'ARG', 'X', kit('solid', '#7b1530', '#ffffff'), 62, 60, null, 'S'],
  ['ARJ', 'Argentinos Juniors', 'ARG', 'X', kit('sash', '#d4001a', '#f4f4f4'), 64, 62, null, 'L'],
  ['ROS', 'Rosario Central', 'ARG', 'X', kit('stripes', '#003a70', '#ffcd00', null, { n: 7 }), 60, 60, null, 'L'],
  ['DYJ', 'Defensa y Justicia', 'ARG', 'X', kit('band', '#ffd200', '#00843d', '#00843d'), 56, 56, null, 'S'],
  ['HUR', 'Huracán', 'ARG', 'X', kit('solid', '#f6f6f6', '#d4001a', null, { head: '#d4001a' }), 58, 58, null, 'S'],
  ['BEL', 'Belgrano', 'ARG', 'X', kit('solid', '#6cace4', '#ffffff'), 56, 56, null, 'S'],
  ['GOD', 'Godoy Cruz', 'ARG', 'X', kit('stripes', '#0b3d91', '#f4f4f4', null, { n: 8 }), 54, 54, null, 'S'],
  ['NEW', "Newell's Old Boys", 'ARG', 'X', kit('tri', '#d4001a', '#141414', '#d4001a', { n: 6 }), 56, 56, null, 'S'],
  ['BAN', 'Banfield', 'ARG', 'X', kit('stripes', '#00843d', '#f4f4f4', null, { n: 8 }), 52, 52, null, 'S'],
  ['UNO', 'Unión', 'ARG', 'X', kit('stripes', '#d4001a', '#f4f4f4', null, { n: 6 }), 52, 52, null, 'S'],
  ['TIG', 'Tigre', 'ARG', 'X', kit('hoops', '#0b1f5c', '#d4001a', null, { n: 6 }), 52, 52, null, 'S'],
  ['PLA', 'Platense', 'ARG', 'X', kit('band', '#f6f6f6', '#5a3a1e', '#5a3a1e'), 52, 52, null, 'S'],
  // ---------- Uruguai ----------
  ['PEN', 'Peñarol', 'URU', 'X', kit('stripes', '#ffcd00', '#141414', null, { n: 7 }), 64, 62, st('rect', 2, 'partial', ['#ffcd00', '#141414'], { corners: true }), 'L'],
  ['NAC', 'Nacional', 'URU', 'X', kit('solid', '#f8f8f8', '#0b1f5c', null, { head: '#d4001a' }), 62, 62, st('small', 2, 'partial', ['#0b1f5c', '#d4001a']), 'L'],
  ['DSP', 'Defensor Sporting', 'URU', 'X', kit('solid', '#5b2a86', '#ffffff'), 52, 52, null, 'S'],
  ['LVP', 'Liverpool (URU)', 'URU', 'X', kit('stripes', '#0b1f5c', '#141414', null, { n: 6 }), 52, 50, null, 'L'],
  ['DAN', 'Danubio', 'URU', 'X', kit('sash', '#f6f6f6', '#141414'), 48, 48, null, 'S'],
  ['MWA', 'Montevideo Wanderers', 'URU', 'X', kit('stripes', '#141414', '#f4f4f4', null, { n: 6 }), 48, 48, null, 'S'],
  // ---------- Paraguai ----------
  ['OLI', 'Olimpia', 'PAR', 'X', kit('band', '#f6f6f6', '#141414', '#141414'), 60, 60, null, 'L'],
  ['CCP', 'Cerro Porteño', 'PAR', 'X', kit('stripes', '#c8102e', '#003a70', null, { n: 7 }), 60, 60, null, 'L'],
  ['LIB', 'Libertad', 'PAR', 'X', kit('stripes', '#141414', '#f4f4f4', null, { n: 8 }), 62, 60, null, 'L'],
  ['GUA', 'Guaraní', 'PAR', 'X', kit('stripes', '#ffd200', '#141414', null, { n: 6 }), 50, 50, null, 'S'],
  ['NPY', 'Nacional (PAR)', 'PAR', 'X', kit('hoops', '#0b3d91', '#f4f4f4', null, { n: 4 }), 48, 48, null, 'S'],
  ['SLU', 'Sportivo Luqueño', 'PAR', 'X', kit('stripes', '#0b3d91', '#ffd200', null, { n: 7 }), 46, 46, null, 'S'],
  // ---------- Chile ----------
  ['CCO', 'Colo-Colo', 'CHI', 'X', kit('solid', '#f8f8f8', '#141414'), 60, 60, st('oval', 2, 'none', ['#f2f2f2', '#141414']), 'L'],
  ['UCH', 'Universidad de Chile', 'CHI', 'X', kit('solid', '#0033a0', '#d4001a', null, { head: '#ffffff' }), 58, 58, null, 'L'],
  ['UCA', 'Universidad Católica', 'CHI', 'X', kit('band', '#f6f6f6', '#0033a0', '#d4001a'), 56, 56, null, 'L'],
  ['PST', 'Palestino', 'CHI', 'X', kit('band', '#f6f6f6', '#00843d', '#d4001a'), 50, 50, null, 'S'],
  ['COB', 'Cobresal', 'CHI', 'X', kit('solid', '#ff7a00', '#ffffff'), 46, 46, null, 'S'],
  ['HUA', 'Huachipato', 'CHI', 'X', kit('stripes', '#0033a0', '#141414', null, { n: 8 }), 48, 48, null, 'S'],
  // ---------- Colômbia ----------
  ['ATN', 'Atlético Nacional', 'COL', 'X', kit('stripes', '#00843d', '#f4f4f4', null, { n: 7 }), 62, 62, st('oval', 2, 'partial', ['#00843d', '#f2f2f2'], { track: true }), 'L'],
  ['MIL', 'Millonarios', 'COL', 'X', kit('solid', '#0033a0', '#ffffff'), 56, 56, null, 'L'],
  ['AMC', 'América de Cali', 'COL', 'X', kit('solid', '#d4001a', '#ffffff'), 56, 54, null, 'S'],
  ['JUN', 'Junior', 'COL', 'X', kit('stripes', '#d4001a', '#f4f4f4', null, { n: 8 }), 56, 56, null, 'L'],
  ['DIM', 'Independiente Medellín', 'COL', 'X', kit('band', '#d4001a', '#0033a0', '#0033a0'), 54, 54, null, 'S'],
  ['SFE', 'Santa Fe', 'COL', 'X', kit('band', '#d4001a', '#f6f6f6', '#f6f6f6'), 52, 52, null, 'S'],
  ['TOL', 'Deportes Tolima', 'COL', 'X', kit('solid', '#7b1530', '#ffd200'), 52, 52, null, 'S'],
  ['OCA', 'Once Caldas', 'COL', 'X', kit('solid', '#f8f8f8', '#141414'), 50, 50, null, 'S'],
  ['CAL', 'Deportivo Cali', 'COL', 'X', kit('solid', '#00843d', '#ffffff'), 50, 50, null, 'S'],
  // ---------- Equador ----------
  ['LDU', 'LDU Quito', 'ECU', 'X', kit('band', '#f6f6f6', '#d4001a', '#0033a0'), 66, 64, st('rect', 2, 'partial', ['#f2f2f2', '#d4001a']), 'L'],
  ['BSC', 'Barcelona SC', 'ECU', 'X', kit('solid', '#ffd200', '#d4001a'), 58, 58, st('oval', 2, 'none', ['#ffd200', '#d4001a']), 'L'],
  ['IDV', 'Independiente del Valle', 'ECU', 'X', kit('stripes', '#141414', '#0033a0', null, { n: 8, head: '#f4f4f4' }), 66, 64, null, 'L'],
  ['EME', 'Emelec', 'ECU', 'X', kit('hoops', '#0033a0', '#bdbdbd', null, { n: 6 }), 52, 52, null, 'S'],
  ['AUC', 'Aucas', 'ECU', 'X', kit('solid', '#ffd200', '#d4001a', null, { head: '#d4001a' }), 48, 48, null, 'S'],
  ['ENA', 'El Nacional', 'ECU', 'X', kit('solid', '#d4001a', '#0033a0'), 46, 46, null, 'S'],
  // ---------- Peru ----------
  ['UNI', 'Universitario', 'PER', 'X', kit('solid', '#f2e6c9', '#7b1530', null, { text: '#7b1530' }), 56, 56, null, 'L'],
  ['ALI', 'Alianza Lima', 'PER', 'X', kit('stripes', '#0b1f5c', '#f4f4f4', null, { n: 7 }), 54, 54, null, 'L'],
  ['SCR', 'Sporting Cristal', 'PER', 'X', kit('solid', '#6cace4', '#ffffff'), 54, 54, null, 'L'],
  ['MEL', 'Melgar', 'PER', 'X', kit('band', '#d4001a', '#141414', '#141414'), 50, 50, null, 'S'],
  ['CIE', 'Cienciano', 'PER', 'X', kit('solid', '#d4001a', '#ffffff'), 46, 46, null, 'S'],
  // ---------- Bolívia ----------
  ['BOL', 'Bolívar', 'BOL', 'X', kit('solid', '#6cace4', '#ffffff', null, { head: '#ffffff' }), 56, 54, null, 'L'],
  ['STR', 'The Strongest', 'BOL', 'X', kit('stripes', '#ffd200', '#141414', null, { n: 8 }), 52, 52, null, 'L'],
  ['ARE', 'Always Ready', 'BOL', 'X', kit('solid', '#f8f8f8', '#d4001a'), 48, 48, null, 'S'],
  ['WIL', 'Jorge Wilstermann', 'BOL', 'X', kit('solid', '#d4001a', '#0033a0'), 46, 46, null, 'S'],
  ['BLO', 'Blooming', 'BOL', 'X', kit('solid', '#00aeef', '#ffffff'), 46, 46, null, 'S'],
  // ---------- Venezuela ----------
  ['CAR', 'Caracas', 'VEN', 'X', kit('solid', '#c8102e', '#ffffff'), 46, 46, null, 'L'],
  ['TAC', 'Deportivo Táchira', 'VEN', 'X', kit('stripes', '#ffd200', '#141414', null, { n: 6 }), 46, 46, null, 'L'],
  ['LGU', 'Deportivo La Guaira', 'VEN', 'X', kit('solid', '#ff7a00', '#0b1f5c'), 44, 44, null, 'S'],
  ['MON', 'Monagas', 'VEN', 'X', kit('solid', '#0033a0', '#ffffff'), 42, 42, null, 'S'],
];

// estádio genérico (variações determinísticas a partir do código do time)
function hashCode(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
function genericStadium(code, k) {
  const h = hashCode(code);
  const shapes = ['rect', 'oval', 'horse', 'small', 'rect'];
  const roofs = ['none', 'partial', 'partial', 'full'];
  const seatA = isLight(k.c1) ? k.c2 : k.c1;
  const seatB = isLight(k.c1) ? '#e6e6e6' : (isLight(k.c2) ? '#e6e6e6' : k.c2);
  return st(shapes[h % 5], 1 + (h >> 3) % 2, roofs[(h >> 5) % 4], [seatA, seatB], { corners: (h >> 7) % 2 === 0, track: (h >> 9) % 5 === 0 });
}

export const TEAMS = RAW.map(([code, name, country, div, k, lvl, gk, stadium, pool]) => ({
  code, name, country, div, kit: k,
  alt: isLight(k.c1) ? (isLight(k.c2) ? '#141414' : k.c2) : '#f4f4f4',
  level: lvl, gkLevel: gk,
  stadium: stadium || genericStadium(code, k),
  pool: pool || null,
}));
export const TEAM = Object.fromEntries(TEAMS.map(t => [t.code, t]));
export const DIV_A = TEAMS.filter(t => t.div === 'A').map(t => t.code);
export const DIV_B = TEAMS.filter(t => t.div === 'B').map(t => t.code);
export const FOREIGN = TEAMS.filter(t => t.div === 'X').map(t => t.code);
export const COUNTRY_NAME = { BRA: 'Brasil', ARG: 'Argentina', URU: 'Uruguai', PAR: 'Paraguai', CHI: 'Chile', COL: 'Colômbia', ECU: 'Equador', PER: 'Peru', BOL: 'Bolívia', VEN: 'Venezuela' };

// estádio da final (neutro)
export const FINAL_STADIUM = st('oval', 3, 'full', ['#c9a227', '#f2f2f2']);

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
export const randomFormation = () => FORMATION_NAMES[Math.floor(Math.random() * FORMATION_NAMES.length)];

// --- clash de uniformes ---
function dominant(k) {
  if (k.pattern === 'stripes' || k.pattern === 'hoops') { const a = hexRgb(k.c1), b = hexRgb(k.c2); return a.map((v, i) => (v + b[i]) / 2); }
  if (k.pattern === 'tri' || k.pattern === 'trih') { const a = hexRgb(k.c1), b = hexRgb(k.c2), c = hexRgb(k.c3); return a.map((v, i) => (v + b[i] + c[i]) / 3); }
  return hexRgb(k.c1);
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

function altKit(team) {
  const c = team.alt;
  const light = isLight(c);
  const accent = isLight(team.kit.c1) === light ? (light ? '#141414' : '#ffffff') : team.kit.c1;
  return { pattern: 'solid', c1: c, c2: accent, c3: accent, head: accent, text: accent, stroke: light ? '#ffffff' : '#000000' };
}

// Se as cores forem parecidas, o visitante (CPU) usa o uniforme reserva.
export function resolveKits(teamA, teamB) {
  const a = teamA.kit;
  let b = teamB.kit;
  const LIMIT = 150;
  if (dist(dominant(a), dominant(b)) < LIMIT) {
    b = altKit(teamB);
    if (dist(dominant(a), dominant(b)) < LIMIT) {
      const options = ['#ff8c00', '#7d2ae8', '#00b7ff', '#20c997', '#f5d000'];
      let best = options[0], bd = -1;
      for (const o of options) { const dd = dist(dominant(a), hexRgb(o)); if (dd > bd) { bd = dd; best = o; } }
      b = { pattern: 'solid', c1: best, c2: '#222222', c3: '#222222', head: '#222222', text: '#141414', stroke: '#ffffff' };
    }
  }
  return [a, b];
}

// Cor do goleiro: a mais distante dos dois uniformes.
export function keeperColor(kitA, kitB, avoid = []) {
  const opts = ['#f5d000', '#ff6f00', '#7d2ae8', '#20c997', '#ff4fa3', '#8a8a8a', '#00b7ff'];
  const ref = [dominant(kitA), dominant(kitB), hexRgb(kitA.c2), hexRgb(kitB.c2), ...avoid.map(hexRgb)];
  let best = opts[0], bd = -1;
  for (const o of opts) {
    const d = Math.min(...ref.map(r => dist(hexRgb(o), r)));
    if (d > bd) { bd = d; best = o; }
  }
  return best;
}

export function kitCss(k) {
  const { c1, c2, c3 = c2 } = k;
  switch (k.pattern) {
    case 'stripes': return `repeating-linear-gradient(90deg, ${c1} 0 6px, ${c2} 6px 12px)`;
    case 'hoops': return `repeating-linear-gradient(0deg, ${c1} 0 6px, ${c2} 6px 12px)`;
    case 'tri': return `repeating-linear-gradient(90deg, ${c1} 0 5px, ${c2} 5px 10px, ${c3} 10px 15px)`;
    case 'trih': return `repeating-linear-gradient(0deg, ${c1} 0 5px, ${c2} 5px 10px, ${c3} 10px 15px)`;
    case 'band': return `linear-gradient(180deg, ${c1} 0 36%, ${c2} 36% 50%, ${c3} 50% 64%, ${c1} 64%)`;
    case 'sash': return `linear-gradient(135deg, ${c1} 0 38%, ${c2} 38% 58%, ${c1} 58%)`;
    default: return c1;
  }
}
