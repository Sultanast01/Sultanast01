// Tiny pixel-sprite helper: text grids in, SVG <rect> markup out (with an automatic ink outline).
export const INK = '#4A3040';
const PAL = { p: '#D98BAF', l: '#EECBDB', h: '#FFF7F0', n: '#FCE8EF', g: '#6E9A5C', r: '#E04864', y: '#E8B96A', b: '#C49A82', k: INK, m: '#A77B91', w: '#FFFFFF', o: INK };
export const GRIDS = {
  heart: ['.pp.pp.', 'pplpppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'],
  cherry: ['.......ggg', '....gggg.g', '...g.....g', '..g......g', '.rrr....rrr', 'rrhrr..rrhrr', 'rrrrr..rrrrr', '.rrr....rrr.'],
  sparkle: ['...p...', '...p...', '..ppp..', 'ppphppp', '..ppp..', '...p...', '...p...'],
  bow: ['.pp.....pp.', 'pppp.k.pppp', 'pllppkppllp', 'pppp.k.pppp', '.pp.....pp.'],
  cloud: ['...hhh.....', '..hhhhhhh..', '.hhhhhhhhhh', 'hhhhhhhhhhhh', '.hhhhhhhhhh.'],
  monkey: ['..bbbbbbb..', '.bbbbbbbbb.', '.bbbbbbbbb.', 'bbbhhbhhbbb', 'bhbhhhhhbhb', 'bhbhkhkhbhb', 'bbbhhhhhbbb', '.bbhhrhhbb.', '..bbhhhbb..', '...bbbbb...'],
  monkeySleep: ['..bbbbbbb..', '.bbbbbbbbb.', '.bbbbbbbbb.', 'bbbhhbhhbbb', 'bhbhhhhhbhb', 'bhbkkhkkbhb', 'bbbhhhhhbbb', '.bbhhrhhbb.', '..bbhhhbb..', '...bbbbb...']
};
const OUT = { beret: ['...m...', '.mmmmm.', 'mmmmmmm'], crown: ['y.y.y', 'yyyyy', 'yyyyy'], glasses: ['mmmmm', 'mkmkm', 'mmmmm'], scarf: ['rrrrrrr', '..rr...', '..rr...'], bow: ['rr.rr', 'rrkrr', 'rr.rr'] };

function put(grid, map, dx = 0, dy = 0) {
  grid.forEach((row, y) => { for (let x = 0; x < row.length; x++) { if (row[x] !== '.') { map.set(`${x + dx},${y + dy}`, row[x]); } } });
  return map;
}
function render(map, scale) {
  const full = new Map(map);
  for (const k of map.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = `${x + a},${y + b}`; if (!full.has(kk)) { full.set(kk, 'o'); } }
  }
  const pts = [...full.keys()].map((k) => k.split(',').map(Number));
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  const rects = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1;) {
      const c = full.get(`${x},${y}`);
      if (!c) { x++; continue; }
      let e = x; while (full.get(`${e + 1},${y}`) === c) { e++; }
      rects.push(`<rect x="${x - x0}" y="${y - y0}" width="${e - x + 1}" height="1" fill="${PAL[c]}"/>`);
      x = e + 1;
    }
  }
  return { w: (x1 - x0 + 1) * scale, h: (y1 - y0 + 1) * scale, svg: rects.join(''), scale };
}
/** Sprite as a positioned <g>. Returns markup. */
export function sprite(name, x, y, scale, cls = '') {
  const r = render(put(GRIDS[name], new Map()), scale);
  return `<g class="${cls}" transform="translate(${x} ${y}) scale(${scale})" shape-rendering="crispEdges">${r.svg}</g>`;
}
export function spriteSize(name, scale) { return render(put(GRIDS[name], new Map()), scale); }
/** The monkey, awake or asleep, with the outfit its streak has earned (beret 3, glasses 7, crown 14, scarf 30 days). */
export function monkey(x, y, scale, streak, asleep) {
  const map = put(GRIDS[asleep ? 'monkeySleep' : 'monkey'], new Map());
  const outfit = streak >= 30 ? 'scarf' : streak >= 14 ? 'crown' : streak >= 7 ? 'glasses' : streak >= 3 ? 'beret' : 'bow';
  const g = OUT[outfit];
  if (outfit === 'glasses') { put(g, map, 5 - 2, 4); }
  else if (outfit === 'scarf') { put(g, map, 5 - 3, 9); }
  else { put(g, map, 5 - (g[0].length >> 1), -g.length); }
  const r = render(map, scale);
  return { markup: `<g transform="translate(${x} ${y}) scale(${scale})" shape-rendering="crispEdges">${r.svg}</g>`, w: r.w, h: r.h, outfit };
}
