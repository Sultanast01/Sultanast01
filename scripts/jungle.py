#!/usr/bin/env python3
"""Pink Monkey Jungle: draws your whole GitHub profile as one animated SVG.

Usage (GitHub Actions sets these):
    GITHUB_TOKEN=... GH_USER=yourname python scripts/jungle.py dist/jungle.svg
    python scripts/jungle.py dist/jungle.svg --demo     # fake data, for previewing
"""
import json, os, random, sys, urllib.request, datetime
from html import escape

# ---------- edit these ----------
DISPLAY_NAME = os.environ.get("DISPLAY_NAME", "")   # leave blank to use your GitHub name
TAGLINES = [
    "🐒 CS student swinging between ML &amp; security",
    "🍌 building tools people actually use",
    "🎀 one LeetCode problem at a time",
]
# --------------------------------

PINKS = {"NONE": "#ffe3f0", "FIRST_QUARTILE": "#ffb3d1", "SECOND_QUARTILE": "#ff8fc7",
         "THIRD_QUARTILE": "#f0609e", "FOURTH_QUARTILE": "#c2185b"}

QUERY = """
query($login:String!){ user(login:$login){
  name login
  repositories(ownerAffiliations:OWNER, isFork:false, first:100){ nodes{
    stargazerCount
    languages(first:6, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name } } } } }
  contributionsCollection{
    totalPullRequestContributions
    contributionCalendar{ totalContributions
      weeks{ contributionDays{ date contributionCount contributionLevel } } } } } }
"""

def fetch(user, token):
    req = urllib.request.Request("https://api.github.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"login": user}}).encode(),
        headers={"Authorization": f"bearer {token}", "Content-Type": "application/json"})
    data = json.load(urllib.request.urlopen(req))
    if "errors" in data:
        raise SystemExit(data["errors"])
    u = data["data"]["user"]
    cal = u["contributionsCollection"]["contributionCalendar"]
    weeks = [[(d["date"], d["contributionCount"], d["contributionLevel"]) for d in w["contributionDays"]] for w in cal["weeks"]]
    langs = {}
    stars = 0
    for r in u["repositories"]["nodes"]:
        stars += r["stargazerCount"]
        for e in r["languages"]["edges"]:
            langs[e["node"]["name"]] = langs.get(e["node"]["name"], 0) + e["size"]
    return dict(name=u["name"] or u["login"], weeks=weeks, total=cal["totalContributions"],
                prs=u["contributionsCollection"]["totalPullRequestContributions"], stars=stars, langs=langs)

def demo():
    random.seed(7)
    start = datetime.date.today() - datetime.timedelta(days=364)
    start -= datetime.timedelta(days=(start.weekday() + 1) % 7)
    weeks, day = [], start
    levels = list(PINKS)
    while day <= datetime.date.today():
        w = []
        for _ in range(7):
            if day > datetime.date.today(): break
            c = random.choice([0, 0, 0, 1, 2, 3, 5, 8])
            lvl = levels[min(4, (c + 1) // 2)] if c else "NONE"
            w.append((day.isoformat(), c, lvl)); day += datetime.timedelta(days=1)
        weeks.append(w)
    return dict(name="YOUR_NAME", weeks=weeks, total=sum(c for w in weeks for _, c, _ in w), prs=12, stars=34,
                langs={"Python": 70, "Jupyter Notebook": 40, "JavaScript": 20, "C++": 10, "CSS": 6})

def streak(weeks):
    days = [c for w in weeks for _, c, _ in w]
    if days and days[-1] == 0: days = days[:-1]          # today not over yet
    cur = 0
    for c in reversed(days):
        if not c: break
        cur += 1
    best = run = 0
    for c in days:
        run = run + 1 if c else 0
        best = max(best, run)
    return cur, best

MONKEY = """<g id="monkey">
      <!-- tail -->
      <path d="M10 112 C-14 116 -22 140 -4 146 C8 150 12 138 3 134" fill="none" stroke="#8d5a3b" stroke-width="5" stroke-linecap="round"/>
      <!-- gripping arm -->
      <path d="M0 0 C-2 20 0 44 8 74" fill="none" stroke="#8d5a3b" stroke-width="9" stroke-linecap="round"/>
      <circle cx="0" cy="0" r="6" fill="#f3c9a5"/>
      <!-- legs -->
      <path d="M14 114 C10 124 8 130 6 136" fill="none" stroke="#8d5a3b" stroke-width="8" stroke-linecap="round"/>
      <path d="M28 114 C32 124 34 130 36 136" fill="none" stroke="#8d5a3b" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="5" cy="139" rx="6" ry="4" fill="#f3c9a5"/>
      <ellipse cx="37" cy="139" rx="6" ry="4" fill="#f3c9a5"/>
      <!-- body -->
      <ellipse cx="21" cy="96" rx="17" ry="23" fill="#8d5a3b"/>
      <ellipse cx="22" cy="100" rx="10" ry="14" fill="#f3c9a5"/>
      <!-- free arm -->
      <path d="M34 82 C42 92 44 102 44 112" fill="none" stroke="#8d5a3b" stroke-width="8" stroke-linecap="round"/>
      <circle cx="44" cy="114" r="5" fill="#f3c9a5"/>
      <!-- ears -->
      <circle cx="1" cy="50" r="9" fill="#8d5a3b"/>
      <circle cx="1" cy="50" r="5" fill="#f3c9a5"/>
      <circle cx="43" cy="50" r="9" fill="#8d5a3b"/>
      <circle cx="43" cy="50" r="5" fill="#f3c9a5"/>
      <!-- head -->
      <circle cx="22" cy="50" r="21" fill="#8d5a3b"/>
      <!-- face -->
      <circle cx="16" cy="46" r="8" fill="#f3c9a5"/>
      <circle cx="28" cy="46" r="8" fill="#f3c9a5"/>
      <ellipse cx="22" cy="57" rx="13" ry="10" fill="#f3c9a5"/>
      <!-- blush -->
      <ellipse cx="11" cy="56" rx="3.5" ry="2.2" fill="#ff7eb3" opacity="0.8"/>
      <ellipse cx="33" cy="56" rx="3.5" ry="2.2" fill="#ff7eb3" opacity="0.8"/>
      <!-- eyes -->
      <circle cx="17" cy="46" r="2.8" fill="#2b1a12"/>
      <circle cx="27" cy="46" r="2.8" fill="#2b1a12"/>
      <circle cx="18" cy="45" r="0.9" fill="#fff"/>
      <circle cx="28" cy="45" r="0.9" fill="#fff"/>
      <!-- nose + smile -->
      <circle cx="20" cy="54" r="1.1" fill="#5b3a26"/>
      <circle cx="24" cy="54" r="1.1" fill="#5b3a26"/>
      <path d="M16 59 Q22 65 28 59" fill="none" stroke="#5b3a26" stroke-width="1.8" stroke-linecap="round"/>
      <!-- pink bow -->
      <g transform="translate(34 30) rotate(20)">
        <path d="M0 0 L-11 -7 L-11 7 Z" fill="#ff4f9a" stroke="#d63384" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M0 0 L11 -7 L11 7 Z" fill="#ff4f9a" stroke="#d63384" stroke-width="1.2" stroke-linejoin="round"/>
        <circle r="3.2" fill="#d63384"/>
      </g>
    </g>
"""
BANANA = """<g id="banana">
      <path d="M-14 -4 C-10 10 10 12 16 -2 C10 4 -6 4 -14 -4 Z" fill="#ffd84d" stroke="#e0a800" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M16 -2 l3 -3" stroke="#7a5a1e" stroke-width="2.5" stroke-linecap="round"/>
    </g>"""
HEART = '<path id="heart" d="M0 4 C0 -2 -8 -2 -8 4 C-8 9 -2 12 0 15 C2 12 8 9 8 4 C8 -2 0 -2 0 4 Z"/>'

def render(d):
    W = 900
    weeks = d["weeks"][-53:]
    nweeks = len(weeks)
    cell, gap = 13, 3
    gw = nweeks * (cell + gap) - gap
    gx, gy = (W - gw) // 2, 372
    H = gy + 7 * (cell + gap) + 112
    CYCLE = 24.0
    cur, best = streak(weeks)
    name = escape(DISPLAY_NAME or d["name"])

    css = f"""
    .swingA {{ transform-origin: 92px 32px; animation: swA 2.6s ease-in-out infinite alternate; }}
    .swingB {{ transform-origin: 808px 26px; animation: swB 3.1s ease-in-out infinite alternate; }}
    @keyframes swA {{ from {{ transform: rotate(-15deg); }} to {{ transform: rotate(15deg); }} }}
    @keyframes swB {{ from {{ transform: rotate(13deg); }} to {{ transform: rotate(-13deg); }} }}
    .sign {{ animation: sway 3.2s ease-in-out infinite alternate; }}
    @keyframes sway {{ from {{ transform: rotate(-3deg); }} to {{ transform: rotate(3deg); }} }}
    .float {{ animation: rise 7s linear infinite; opacity: 0; }}
    @keyframes rise {{ 0% {{ transform: translateY(0); opacity: 0; }} 15% {{ opacity: .9; }} 100% {{ transform: translateY(-{H}px); opacity: 0; }} }}
    .name {{ font: 800 40px 'Trebuchet MS','Segoe UI',sans-serif; }}
    .tag {{ font: 600 18px 'Trebuchet MS','Segoe UI',sans-serif; fill: #8a1c4a; opacity: 0; animation: cyc 9s infinite; }}
    .t1 {{ animation-delay: 3s; }} .t2 {{ animation-delay: 6s; }}
    @keyframes cyc {{ 0% {{ opacity: 0; }} 6% {{ opacity: 1; }} 30% {{ opacity: 1; }} 36% {{ opacity: 0; }} 100% {{ opacity: 0; }} }}
    .num {{ font: 800 22px 'Trebuchet MS','Segoe UI',sans-serif; fill: #c2185b; }}
    .lbl {{ font: 600 12px 'Trebuchet MS','Segoe UI',sans-serif; fill: #8a1c4a; }}
    .pill {{ font: 700 12px 'Trebuchet MS','Segoe UI',sans-serif; fill: #fff; }}
    .head {{ font: 700 14px 'Trebuchet MS','Segoe UI',sans-serif; fill: #c2185b; }}
    .c {{ transform-box: fill-box; transform-origin: center; animation: eat {CYCLE}s linear infinite; }}
    @keyframes eat {{ 0% {{ transform: scale(1); }} 2.5% {{ transform: scale(0); }} 38% {{ transform: scale(0); }} 43% {{ transform: scale(1.3); }} 46%,100% {{ transform: scale(1); }} }}
    .crumb {{ opacity: 0; animation: crumb {CYCLE}s linear infinite; }}
    @keyframes crumb {{ 0% {{ opacity: 0; transform: translateY(0); }} 1% {{ opacity: 1; }} 8% {{ opacity: 0; transform: translateY(-26px); }} 100% {{ opacity: 0; }} }}
    .walker {{ animation: path {CYCLE}s linear infinite; }}
    .hop {{ animation: hop .42s ease-in-out infinite alternate; }}
    @keyframes hop {{ from {{ transform: translateY(0); }} to {{ transform: translateY(-11px); }} }}
    """
    hand_y = gy - 14 - 70
    x_start, x_end = gx - 2, gx + gw - 14
    def pct(t): return f"{t*100:.2f}%"
    t_in, t_out = 0.14, 0.86
    css += f"""
    @keyframes path {{
      0% {{ transform: translate(14px, 40px); opacity: 0; }}
      2% {{ transform: translate(14px, 40px); opacity: 1; }}
      11% {{ transform: translate(14px, {hand_y}px); }}
      {pct(t_in)} {{ transform: translate({x_start}px, {hand_y}px); }}
      {pct(t_out)} {{ transform: translate({x_end}px, {hand_y}px); }}
      89% {{ transform: translate(878px, {hand_y}px); }}
      97% {{ transform: translate(878px, 40px); opacity: 1; }}
      99%,100% {{ transform: translate(878px, 40px); opacity: 0; }}
    }}"""
    for i in range(nweeks):
        cx = gx + i * (cell + gap) + cell / 2
        frac = (cx - 9 - x_start) / max(1, (x_end - x_start))
        t = CYCLE * (t_in + (t_out - t_in) * max(0, min(1, frac)))
        css += f"\n    .w{i} {{ animation-delay: {t:.2f}s; }}"

    out = [f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
           '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3f0"/><stop offset=".55" stop-color="#ffc8e0"/><stop offset="1" stop-color="#ff9cc8"/></linearGradient>',
           '<linearGradient id="ng" x1="0" x2="1"><stop offset="0" stop-color="#c2185b"/><stop offset=".5" stop-color="#ff4f9a"/><stop offset="1" stop-color="#c2185b"/></linearGradient>',
           f'<clipPath id="card"><rect width="{W}" height="{H}" rx="26"/></clipPath>', HEART, BANANA, MONKEY, '</defs>',
           f'<style>{css}</style>', '<g clip-path="url(#card)">', f'<rect width="{W}" height="{H}" fill="url(#bg)"/>']

    random.seed(3)
    out.append('<g fill="#fff" opacity=".35">' + "".join(
        f'<circle cx="{random.randint(20, 880)}" cy="{random.randint(20, H - 20)}" r="{random.randint(3, 10)}"/>' for _ in range(14)) + '</g>')
    for k, x in enumerate([200, 330, 450, 580, 700, 260, 640]):
        col = "#ff4f9a" if k < 5 else "#fff"
        out.append(f'<use href="#heart" xlink:href="#heart" x="{x}" y="{H + 10}" fill="{col}" class="float" style="animation-delay:{k * 1.1:.1f}s"/>')

    # top vine + ropes the walker climbs
    out.append('<path d="M-10 18 Q225 50 450 24 T910 20" fill="none" stroke="#d63384" stroke-width="6" stroke-linecap="round"/>')
    out.append('<path d="M-10 18 Q225 50 450 24 T910 20" fill="none" stroke="#ff8fc7" stroke-width="2" stroke-dasharray="2 10" stroke-linecap="round"/>')
    for x in (14, 878):
        out.append(f'<line x1="{x}" y1="22" x2="{x}" y2="{gy - 20}" stroke="#d63384" stroke-width="3" stroke-dasharray="7 4"/>')

    out.append('<g class="swingA"><use href="#monkey" xlink:href="#monkey" transform="translate(92 32)"/></g>')
    out.append('<g class="swingB"><use href="#monkey" xlink:href="#monkey" transform="translate(808 26) scale(-1 1)"/></g>')

    out.append(f'<text x="450" y="112" text-anchor="middle" class="name" fill="url(#ng)">Hi, I\'m {name}</text>')
    for k, t in enumerate(TAGLINES[:3]):
        out.append(f'<text x="450" y="152" text-anchor="middle" class="tag t{k}">{t}</text>')

    # second vine with stat signs
    out.append('<path d="M-10 200 Q450 222 910 200" fill="none" stroke="#d63384" stroke-width="5" stroke-linecap="round"/>')
    stats = [(f"{cur}", f"🔥 day streak (best {best})"), (f"{d['total']}", "🍌 contributions this year"),
             (f"{d['stars']}", "⭐ stars earned"), (f"{d['prs']}", "🔀 pull requests")]
    for k, (num, lbl) in enumerate(stats):
        cx = 135 + k * 210
        top = 205 + (8 if k in (1, 2) else 3)
        out.append(f'<g class="sign" style="transform-origin:{cx}px {top}px; animation-delay:{-k * .7:.1f}s">'
                   f'<line x1="{cx - 50}" y1="{top}" x2="{cx - 50}" y2="{top + 16}" stroke="#d63384" stroke-width="2.5"/>'
                   f'<line x1="{cx + 50}" y1="{top}" x2="{cx + 50}" y2="{top + 16}" stroke="#d63384" stroke-width="2.5"/>'
                   f'<rect x="{cx - 90}" y="{top + 14}" width="180" height="62" rx="14" fill="#fff0f7" stroke="#ff4f9a" stroke-width="3"/>'
                   f'<text x="{cx}" y="{top + 44}" text-anchor="middle" class="num">{num}</text>'
                   f'<text x="{cx}" y="{top + 63}" text-anchor="middle" class="lbl">{lbl}</text></g>')

    # languages
    langs = sorted(d["langs"].items(), key=lambda kv: -kv[1])[:5]
    tot = sum(v for _, v in langs) or 1
    shades = ["#c2185b", "#d63384", "#f0609e", "#ff7eb3", "#ff9cc8"]
    pills = [(f"{escape(n)} {round(100 * v / tot)}%", shades[i]) for i, (n, v) in enumerate(langs)]
    widths = [len(t) * 7.2 + 22 for t, _ in pills]
    label_w = 150
    total_w = label_w + sum(widths) + 8 * len(pills)
    x = (W - total_w) / 2
    ly = gy + 7 * (cell + gap) + 30
    out.append(f'<text x="{x}" y="{ly + 18}" class="head">🍌 favourite bananas:</text>')
    x += label_w
    for (t, col), w in zip(pills, widths):
        out.append(f'<rect x="{x:.0f}" y="{ly}" width="{w:.0f}" height="26" rx="13" fill="{col}"/>'
                   f'<text x="{x + w / 2:.0f}" y="{ly + 17}" text-anchor="middle" class="pill">{t}</text>')
        x += w + 8

    # contribution grid
    out.append(f'<rect x="{gx - 12}" y="{gy - 12}" width="{gw + 24}" height="{7 * (cell + gap) + 21}" rx="14" fill="#fff0f7" opacity=".7"/>')
    for i, w in enumerate(weeks):
        for j, (date, c, lvl) in enumerate(w):
            x0, y0 = gx + i * (cell + gap), gy + j * (cell + gap)
            fill = PINKS.get(lvl, PINKS["NONE"])
            cls = f' class="c w{i}"' if c else ""
            out.append(f'<rect x="{x0}" y="{y0}" width="{cell}" height="{cell}" rx="3.5" fill="{fill}"{cls}><title>{date}: {c}</title></rect>')
        if any(c for _, c, _ in w):
            x0 = gx + i * (cell + gap) + 6
            out.append(f'<use href="#heart" xlink:href="#heart" x="{x0}" y="{gy - 4}" fill="#ff4f9a" class="crumb w{i}" transform="scale(1)"/>')

    # the walker monkey
    out.append('<g class="walker"><g class="hop"><use href="#monkey" xlink:href="#monkey" transform="scale(.5)"/></g></g>')

    out.append(f'<text x="450" y="{H - 24}" text-anchor="middle" class="head">thanks for swinging by! ⭐ star a repo · 🍌 grab a banana · 🎀 come back soon</text>')
    out.append('</g></svg>')
    return "\n".join(out)

if __name__ == "__main__":
    dest = sys.argv[1] if len(sys.argv) > 1 else "dist/jungle.svg"
    data = demo() if "--demo" in sys.argv else fetch(os.environ["GH_USER"], os.environ["GITHUB_TOKEN"])
    os.makedirs(os.path.dirname(dest) or ".", exist_ok=True)
    open(dest, "w", encoding="utf-8").write(render(data))
    print("wrote", dest)
