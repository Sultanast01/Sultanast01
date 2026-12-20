// Builds two animated pixel SVGs from your real GitHub contributions:
//   assets/streak.svg   current streak, longest streak, total, and your sidekick
//   assets/contrib.svg  the last year as a pixel garden with the sidekick walking through it
// Run by the "Update stats" GitHub Action every day. Node 20+, no dependencies.
//   GH_TOKEN=... GH_USER=name node scripts/generate.mjs
//   node scripts/generate.mjs --placeholder   (writes "waiting for the first update" images)
//   node scripts/generate.mjs --demo --out /tmp/demo   (fake data, for looking at the design only)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INK, sprite, monkey, spriteSize } from './sprites.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FONT = fs.readFileSync(path.join(here, 'pixelify-subset.woff')).toString('base64');
const NOMO = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
const BASE = `@font-face{font-family:P;src:url(data:font/woff;base64,${FONT}) format('woff')}text{font-family:P,'Courier New',monospace;font-variant-ligatures:none;font-feature-settings:"liga" 0,"clig" 0}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const OUTFIT_AT = [[3, 'beret'], [7, 'glasses'], [14, 'crown'], [30, 'scarf']];

// ---------------------------------------------------------------- stats (pure) ---------------------------------
/** days: [{date:'YYYY-MM-DD', count}] oldest first, one entry per day. */
export function computeStats(days) {
  const total = days.reduce((n, d) => n + d.count, 0);
  let longest = { len: 0, start: '', end: '' }, run = 0, runStart = '';
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (run === 0) { runStart = d.date; }
      run++;
      if (run > longest.len) { longest = { len: run, start: runStart, end: d.date }; }
    } else { run = 0; }
    void i;
  });
  const activeToday = days.length > 0 && days[days.length - 1].count > 0;
  let i = days.length - 1 - (activeToday ? 0 : 1), current = 0;
  while (i >= 0 && days[i].count > 0) { current++; i--; }
  const next = OUTFIT_AT.find(([n]) => current < n);
  return { total, longest, current, activeToday, next: next ? { days: next[0], outfit: next[1] } : null, first: days.length ? days[0].date : '' };
}

// ---------------------------------------------------------------- fetching ------------------------------------------
async function gql(query, variables, token) {
  const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'retro-profile-stats' }, body: JSON.stringify({ query, variables }) });
  const body = await res.json();
  if (!res.ok || body.errors) { throw new Error(`GitHub API error: ${JSON.stringify(body.errors || body.message)}`); }
  return body.data;
}
export async function fetchData(login, token) {
  const user = await gql('query($l:String!){user(login:$l){createdAt pullRequests{totalCount} merged:pullRequests(states:MERGED){totalCount}}}', { l: login }, token);
  const created = new Date(user.user.createdAt), now = new Date();
  const map = new Map();
  const extra = { prs: user.user.pullRequests.totalCount, merged: user.user.merged.totalCount, commits: 0, issues: 0 };
  for (let from = new Date(created); from < now;) {
    const to = new Date(Math.min(from.getTime() + 364 * 86400000, now.getTime()));
    const d = await gql('query($l:String!,$f:DateTime!,$t:DateTime!){user(login:$l){contributionsCollection(from:$f,to:$t){totalCommitContributions totalIssueContributions contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}', { l: login, f: from.toISOString(), t: to.toISOString() }, token);
    const cc = d.user.contributionsCollection;
    extra.commits += cc.totalCommitContributions; extra.issues += cc.totalIssueContributions;
    cc.contributionCalendar.weeks.forEach((w) => w.contributionDays.forEach((x) => map.set(x.date, x.contributionCount)));
    from = new Date(to.getTime() + 1000);
  }
  const days = [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, count]) => ({ date, count }));
  return { days, extra };
}

// ---------------------------------------------------------------- shared drawing -----------------------------------------
const dot = (w, y = 0) => [0, 1, 2].map((i) => `<rect class="dot d${i}" x="${w - 62 + i * 16}" y="${y + 10}" width="12" height="12" fill="#FFF7F0" stroke="${INK}" stroke-width="2"/>`).join('');
const windowFrame = (W, H, label, inner) => `<rect x="9" y="9" width="${W - 28}" height="${H - 28}" fill="${INK}"/>
  <rect width="${W - 28}" height="${H - 28}" fill="#FFF7F0" stroke="${INK}" stroke-width="3"/>
  <rect width="${W - 28}" height="34" fill="#F4C6D7" stroke="${INK}" stroke-width="3"/>
  <text x="14" y="23" font-size="18" fill="${INK}" letter-spacing="1">${label}</text>${dot(W - 28)}${inner}`;
const COMMON_CSS = '.num{font-family:ui-monospace,Consolas,"Courier New",monospace}.dot{animation:dot 3s steps(1,end) infinite}.d1{animation-delay:1s}.d2{animation-delay:2s}@keyframes dot{0%,33%{fill:#E04864}34%,100%{fill:#FFF7F0}}.cur{animation:blink 1s steps(1,end) infinite}@keyframes blink{50%{opacity:0}}.tw{animation:tw 2.4s steps(1,end) infinite}@keyframes tw{50%{opacity:.2}}';
const svgWrap = (W, H, label, desc, css, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}"><title>${esc(label)}</title>
<style>${BASE}${COMMON_CSS}${css}${NOMO}</style><defs><pattern id="bg" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#FCE8EF"/><rect x="6" y="6" width="2" height="2" fill="#E3A6C1"/></pattern>${defs}</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><g transform="translate(14 14)">${body}</g></svg>`;
/** Pixel number that "types in" once, one column of digits at a time. */
function reveal(id, x, y, scale, text, color, begin) {
  const n = bigNum(text, x, y, scale, color), steps = Math.max(String(text).length, 2);
  const vals = Array.from({ length: steps + 1 }, (_, i) => Math.round((n.w + 6) * i / steps)).join(';');
  return { w: n.w, h: n.h, markup: `<clipPath id="${id}"><rect x="${x - 2}" y="${y - 2}" width="0" height="${n.h + 6}"><animate attributeName="width" begin="${begin}s" dur="${(0.14 * steps).toFixed(2)}s" fill="freeze" calcMode="discrete" values="${vals}"/></rect></clipPath><g clip-path="url(#${id})">${n.markup}</g>` };
}
const DIGITS = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ',': ['000', '000', '000', '000', '000', '010', '100']
};
/** Big pixel digits drawn as rects (the font's own digits are too stylised to read as numbers). */
function bigNum(text, x, y, scale, color) {
  let cx = 0, fill = '', shadow = '';
  for (const ch of String(text)) {
    const g = DIGITS[ch]; if (!g) { continue; }
    g.forEach((row, r) => { for (let c = 0; c < row.length; c++) { if (row[c] === '1') { fill += `<rect x="${cx + c}" y="${r}" width="1" height="1"/>`; } } });
    cx += g[0].length + 1;
  }
  const w = (cx - 1) * scale;
  return { w, h: 7 * scale, markup: `<g transform="translate(${x} ${y}) scale(${scale})" shape-rendering="crispEdges"><g transform="translate(.6 .6)" fill="${INK}" opacity=".25">${fill}</g><g fill="${color}">${fill}</g></g>` };
}
const fmt = (n) => n.toLocaleString('en-US');
const nice = (iso) => { if (!iso) { return ''; } const d = new Date(iso + 'T00:00:00Z'); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };

// ---------------------------------------------------------------- streak card -----------------------------------------------
export function streakSvg(st, updated) {
  const W = 900, H = 250, IW = W - 28;
  const asleep = st.current === 0;
  const mk = monkey(722, asleep ? 78 : 70, 6, st.current, asleep);
  const hearts = Array.from({ length: 7 }, (_, i) => {
    const on = i < Math.min(st.current, 7);
    return `<g style="${on ? `animation:hrt 1.4s steps(1,end) ${(i * 0.15).toFixed(2)}s infinite` : 'opacity:.25;filter:grayscale(1)'}">${sprite('heart', 40 + i * 30, 146, 3)}</g>`;
  }).join('');
  const blocks = 20, goal = st.next ? st.next.days : Math.max(st.current, 1);
  const filled = Math.min(blocks, Math.round(blocks * st.current / goal));
  const bar = Array.from({ length: blocks }, (_, i) => `<rect x="${42 + i * 17.5}" y="${187}" width="14" height="12" fill="${i < filled ? '#D98BAF' : '#F3DCE6'}"${i < filled ? ` opacity="0"><animate attributeName="opacity" begin="${(0.9 + i * 0.04).toFixed(2)}s" dur="0.01s" fill="freeze" values="1" calcMode="discrete"/></rect>` : '/>'}`).join('');
  const goalText = st.next ? `next: ${st.next.outfit} at ${st.next.days} days` : 'every outfit unlocked';
  const status = asleep ? 'sleeping: make a commit' : st.activeToday ? 'kept it going today' : 'commit today to keep it';
  const css = `.hrt0{}@keyframes hrt{0%,50%{transform:translateY(0)}50.01%,100%{transform:translateY(-5px)}}${asleep ? '.pet{animation:snore 3s steps(1,end) infinite}@keyframes snore{50%{transform:translateY(2px)}}' : '.pet{animation:hop 1.2s steps(1,end) infinite}@keyframes hop{50%{transform:translateY(-8px)}}'}.z{animation:z 3s steps(1,end) infinite}@keyframes z{0%,30%{opacity:0}31%,100%{opacity:1}}`;
  const zzz = asleep ? `<text class="z" x="${722 + mk.w - 8}" y="62" font-size="20" fill="#B03F7A">z</text><text class="z" x="${722 + mk.w + 10}" y="42" font-size="15" fill="#B03F7A" style="animation-delay:.4s">z</text>` : '';
  const n1 = reveal('c1', 40, 86, 6, String(st.current), '#B03F7A', 0.2);
  const n2 = reveal('c2', 330, 92, 5, String(st.longest.len), INK, 0.4);
  const n3 = reveal('c3', 560, 92, 5, fmt(st.total), INK, 0.6);
  const body = windowFrame(W, H, 'streak.exe', `
  <text x="40" y="74" font-size="14" fill="${INK}" opacity=".75">CURRENT STREAK</text>
  ${n1.markup}
  <text x="${40 + n1.w + 14}" y="${86 + n1.h - 2}" font-size="18" fill="${INK}">day${st.current === 1 ? '' : 's'}</text>
  ${hearts}
  <text x="330" y="74" font-size="14" fill="${INK}" opacity=".75">LONGEST STREAK</text>
  ${n2.markup}
  <text class="num" x="330" y="150" font-size="12" fill="${INK}" opacity=".75">${st.longest.len ? `${esc(st.longest.start)} to ${esc(st.longest.end)}` : 'none yet'}</text>
  <text x="560" y="74" font-size="14" fill="${INK}" opacity=".75">ALL-TIME</text>
  ${n3.markup}
  <text x="560" y="150" font-size="12" fill="${INK}" opacity=".75">contributions since <tspan class="num">${esc(st.first.slice(0, 4))}</tspan></text>
  <g class="pet">${mk.markup}${zzz}</g>
  <text x="${722 + mk.w / 2}" y="${(asleep ? 78 : 70) + mk.h + 22}" font-size="12" fill="${INK}" text-anchor="middle" opacity=".8">${status}<tspan class="cur" fill="#E04864">_</tspan></text>
  ${bar}<rect x="40" y="185" width="${blocks * 17.5 + 4}" height="16" fill="none" stroke="${INK}" stroke-width="2"/>
  <text x="${42 + blocks * 17.5 + 18}" y="199" font-size="14" fill="${INK}">${esc(goalText)}</text>
  <text x="${IW - 14}" y="${H - 28 - 8}" font-size="11" fill="${INK}" text-anchor="end" opacity=".6">updated <tspan class="num">${esc(updated)}</tspan> UTC</text>`);
  return svgWrap(W, H, 'streak.exe', `GitHub streak: ${st.current} days current, ${st.longest.len} days longest, ${st.total} contributions in total`, css, '', body);
}

// ---------------------------------------------------------------- contribution garden ---------------------------------------
export function levels(counts) {
  const nz = counts.filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nz.length ? nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] : 1;
  const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75);
  return (c) => (c === 0 ? 0 : c <= t1 ? 1 : c <= t2 ? 2 : c <= t3 ? 3 : 4);
}
export function contribSvg(days, updated) {
  const W = 900, H = 330, IW = W - 28, PITCH = 14, CELL = 11, X0 = 74, Y0 = 92, COLS = 53, LOOP = 30;
  const lastIdx = days.length - 1;
  const lastDate = new Date(days[lastIdx].date + 'T00:00:00Z');
  // the grid starts on the Sunday 52 weeks before this week's Sunday
  const thisSunday = new Date(lastDate.getTime() - lastDate.getUTCDay() * 86400000);
  const start = new Date(thisSunday.getTime() - 52 * 7 * 86400000);
  const byDate = new Map(days.map((d) => [d.date, d.count]));
  const lv = levels(days.slice(-371).map((d) => d.count));
  const COL = ['#F3DCE6', '#F4C6D7', '#E8A0BF', '#D98BAF', '#E04864'];
  let cells = '', shown = 0, sum = 0;
  const months = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < 7; r++) {
      const date = new Date(start.getTime() + (c * 7 + r) * 86400000);
      if (date > lastDate) { continue; }
      const iso = date.toISOString().slice(0, 10), count = byDate.get(iso) || 0, level = lv(count);
      shown += count > 0 ? 1 : 0; sum += count;
      const delays = `${(c * 0.025).toFixed(3)}s,${((c * LOOP) / COLS).toFixed(2)}s${level === 4 ? ',' + ((c * 0.37) % 3).toFixed(2) + 's' : ''}`;
      cells += `<rect class="cell${level === 4 ? ' hot' : ''}" x="${X0 + c * PITCH}" y="${Y0 + r * PITCH}" width="${CELL}" height="${CELL}" fill="${COL[level]}" style="animation-delay:${delays}"><title>${iso}: ${count}</title></rect>`;
    }
    const first = new Date(start.getTime() + c * 7 * 86400000);
    if (first.getUTCDate() <= 7 && first <= lastDate) { months.push([c, first.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })]); }
  }
  const monthText = months.map(([c, m]) => `<text x="${X0 + c * PITCH}" y="${Y0 - 10}" font-size="12" fill="${INK}" opacity=".8">${m}</text>`).join('');
  const wk = ['Mon', 'Wed', 'Fri'].map((d, i) => `<text x="${X0 - 8}" y="${Y0 + (i * 2 + 1) * PITCH + 9}" font-size="11" fill="${INK}" opacity=".7" text-anchor="end">${d}</text>`).join('');
  const walker = monkey(0, 0, 2, 0, false);
  const gridW = COLS * PITCH;
  const css = `.cell{transform-box:fill-box;transform-origin:center;animation:pop .5s steps(4) both,pass ${LOOP}s steps(1,end) infinite}
@keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}
.hot{animation:pop .5s steps(4) both,pass ${LOOP}s steps(1,end) infinite,tw 3s steps(1,end) infinite}
@keyframes pass{0%,1.88%{stroke:${INK};stroke-width:2}1.89%,100%{stroke:none}}
.walk{animation:walk ${LOOP}s steps(${COLS},end) infinite}@keyframes walk{from{transform:translateX(${X0 - 6}px)}to{transform:translateX(${X0 + gridW - 6}px)}}
.bob{animation:bob .6s steps(1,end) infinite}@keyframes bob{50%{transform:translateY(-3px)}}`;
  const legend = COL.map((c, i) => `<rect x="${IW - 190 + i * 18}" y="${H - 28 - 32}" width="12" height="12" fill="${c}" stroke="${INK}" stroke-width="1"/>`).join('');
  const body = windowFrame(W, H, 'contributions.exe', `
  <text x="40" y="66" font-size="16" fill="${INK}"><tspan class="num">${fmt(sum)}</tspan> contributions in the last year<tspan class="cur" fill="#E04864">_</tspan></text>
  ${monthText}${wk}${cells}
  <rect x="${X0 - 6}" y="${Y0 + 7 * PITCH + 34}" width="${gridW + 6}" height="3" fill="${INK}"/>
  <g class="walk"><g class="bob">${walker.markup.replace('translate(0 0)', `translate(0 ${Y0 + 7 * PITCH + 34 - walker.h})`)}</g></g>
  <text x="${X0}" y="${H - 28 - 22}" font-size="12" fill="${INK}" opacity=".75"><tspan class="num">${shown}</tspan> active days · updated <tspan class="num">${esc(updated)}</tspan> UTC</text>
  <text x="${IW - 210}" y="${H - 28 - 22}" font-size="12" fill="${INK}" text-anchor="end" opacity=".75">less</text>${legend}
  <text x="${IW - 190 + 5 * 18 + 6}" y="${H - 28 - 22}" font-size="12" fill="${INK}" opacity=".75">more</text>`);
  return svgWrap(W, H, 'contributions.exe', `GitHub contributions for the last year, drawn as a pixel garden with a monkey walking through it. ${sum} contributions on ${shown} days.`, css, '', body);
}

// ---------------------------------------------------------------- numbers card ------------------------------------------------
export function statsSvg(x, updated) {
  const W = 900, H = 204, IW = W - 28;
  const tiles = [['bow', 'PULL REQUESTS', x.prs], ['sparkle', 'MERGED', x.merged], ['cherry', 'COMMITS', x.commits], ['heart', 'ISSUES', x.issues]];
  const inner = tiles.map(([icon, label, n], i) => {
    const tx = 40 + i * 205, num = reveal(`n${i}`, tx, 100, 5, fmt(n), i === 1 ? '#B03F7A' : INK, 0.2 + i * 0.25);
    return `<g class="ic" style="animation-delay:${(i * 0.3).toFixed(1)}s">${sprite(icon, tx, 62, 3)}</g><text x="${tx + 52}" y="82" font-size="14" fill="${INK}" opacity=".8">${label}</text>${num.markup}`;
  }).join('');
  const css = '.ic{animation:ic 2.4s steps(1,end) infinite}@keyframes ic{50%{transform:translateY(-4px)}}';
  const body = windowFrame(W, H, 'numbers.exe', `${inner}<text x="40" y="${H - 28 - 12}" font-size="11" fill="${INK}" opacity=".6">public activity only, updated <tspan class="num">${esc(updated)}</tspan> UTC</text>`);
  return svgWrap(W, H, 'numbers.exe', `GitHub numbers: ${x.prs} pull requests, ${x.merged} merged, ${x.commits} commits, ${x.issues} issues`, css, '', body);
}

// ---------------------------------------------------------------- placeholder -----------------------------------------------
export function placeholderSvg(label, W, H) {
  const mk = monkey(W - 28 - 140, 70, 4, 0, true);
  const body = windowFrame(W, H, label, `<text x="40" y="90" font-size="22" fill="${INK}">waiting for the first update<tspan class="cur" fill="#E04864">_</tspan></text>
  <text x="40" y="124" font-size="14" fill="${INK}" opacity=".8">GitHub: Actions tab, Update stats, Run workflow.</text>
  <text x="40" y="148" font-size="14" fill="${INK}" opacity=".8">Your real numbers appear here after it runs.</text>${mk.markup}`);
  return svgWrap(W, H, label, `${label}: waiting for the first update`, '', '', body);
}

// ---------------------------------------------------------------- main --------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);
  const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(here, '..', 'assets');
  fs.mkdirSync(outDir, { recursive: true });
  const write = (n, s) => fs.writeFileSync(path.join(outDir, n), s);
  if (args.includes('--placeholder')) {
    write('streak.svg', placeholderSvg('streak.exe', 900, 250));
    write('contrib.svg', placeholderSvg('contributions.exe', 900, 250));
    write('stats.svg', placeholderSvg('numbers.exe', 900, 204));
    console.log('placeholders written'); return;
  }
  let days, extra;
  if (args.includes('--demo')) {
    days = []; const end = Date.UTC(2026, 11, 20);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 560; i >= 0; i--) { const d = new Date(end - i * 86400000); const busy = i < 12 || (d.getUTCDay() % 6 !== 0 && rnd() > 0.28); days.push({ date: d.toISOString().slice(0, 10), count: busy ? 1 + Math.floor(rnd() * rnd() * 14) : 0 }); }
    extra = { prs: 14, merged: 9, commits: 612, issues: 3 };
  } else {
    const login = process.env.GH_USER, token = process.env.GH_TOKEN;
    if (!login || !token) { throw new Error('Set GH_USER and GH_TOKEN (the Action does this for you).'); }
    ({ days, extra } = await fetchData(login, token));
  }
  const updated = new Date().toISOString().slice(0, 16).replace('T', ' ');
  write('streak.svg', streakSvg(computeStats(days), updated));
  write('contrib.svg', contribSvg(days, updated));
  write('stats.svg', statsSvg(extra, updated));
  console.log('stats written', computeStats(days));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { main().catch((e) => { console.error(e.message); process.exit(1); }); }
