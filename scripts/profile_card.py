#!/usr/bin/env python3
"""Draws a clean GitHub profile header and stats card (light + dark).

GitHub Actions runs it with GITHUB_TOKEN and GH_USER set.
Preview with fake data:  python scripts/profile_card.py dist --demo
"""
import datetime
import json
import os
import random
import sys
import urllib.request
from html import escape

# ---------------- edit these ----------------
NAME = os.environ.get("DISPLAY_NAME", "Sultanast01")  # your real name; blank = GitHub name
ROLE = "Machine Learning · Data Science · Backend  · Frontend"
TAGLINE = "Computer Science student building with Python and contributing to open source."
ACCENT = {"light": "#c2255c", "dark": "#f06595"}  # one colour, change freely
# --------------------------------------------

THEMES = {
    "light": dict(bg="#ffffff", border="#d0d7de", text="#1f2328", muted="#656d76",
                  empty="#ebedf0", font="#1f2328"),
    "dark": dict(bg="#0d1117", border="#30363d", text="#e6edf3", muted="#8d96a0",
                 empty="#161b22", font="#e6edf3"),
}
FONT = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"

QUERY = """
query($login:String!){ user(login:$login){
  name login
  pullRequests(states:MERGED){ totalCount }
  repositories(ownerAffiliations:OWNER, isFork:false, first:100){ nodes{
    stargazerCount
    languages(first:6, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name } } } } }
  contributionsCollection{ contributionCalendar{ totalContributions
    weeks{ contributionDays{ date contributionCount contributionLevel } } } } } }
"""
LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"]


def fetch(user, token):
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"login": user}}).encode(),
        headers={"Authorization": f"bearer {token}", "Content-Type": "application/json"})
    data = json.load(urllib.request.urlopen(req))
    if "errors" in data:
        raise SystemExit(data["errors"])
    u = data["data"]["user"]
    cal = u["contributionsCollection"]["contributionCalendar"]
    weeks = [[(d["date"], d["contributionCount"], d["contributionLevel"]) for d in w["contributionDays"]]
             for w in cal["weeks"]]
    langs, stars = {}, 0
    for r in u["repositories"]["nodes"]:
        stars += r["stargazerCount"]
        for e in r["languages"]["edges"]:
            langs[e["node"]["name"]] = langs.get(e["node"]["name"], 0) + e["size"]
    return dict(name=u["name"] or u["login"], login=u["login"], weeks=weeks,
                total=cal["totalContributions"], prs=u["pullRequests"]["totalCount"],
                stars=stars, langs=langs)


def demo():
    random.seed(4)
    today = datetime.date.today()
    day = today - datetime.timedelta(days=364)
    day -= datetime.timedelta(days=(day.weekday() + 1) % 7)
    weeks = []
    while day <= today:
        w = []
        for _ in range(7):
            if day > today:
                break
            c = random.choice([0, 0, 0, 1, 1, 2, 3, 5, 9])
            w.append((day.isoformat(), c, LEVELS[min(4, (c + 1) // 2)] if c else "NONE"))
            day += datetime.timedelta(days=1)
        weeks.append(w)
    return dict(name="Your Name", login="Sultanast01", weeks=weeks,
                total=sum(c for w in weeks for _, c, _ in w), prs=2, stars=1,
                langs={"Jupyter Notebook": 60, "Python": 25, "HTML": 10, "JavaScript": 5})


def streaks(weeks):
    days = [c for w in weeks for _, c, _ in w]
    if days and days[-1] == 0:
        days = days[:-1]  # today isn't over yet
    cur = 0
    for c in reversed(days):
        if not c:
            break
        cur += 1
    best = run = 0
    for c in days:
        run = run + 1 if c else 0
        best = max(best, run)
    return cur, best


def shade(hex_color, alpha):
    """Mix the accent with transparency for heatmap levels."""
    return f'{hex_color}" fill-opacity="{alpha}'


def header(d, mode):
    t, a = THEMES[mode], ACCENT[mode]
    name = escape(NAME or d["name"])
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="840" height="150" viewBox="0 0 840 150">
<style>
  .n {{ font: 700 36px {FONT}; fill: {t['text']}; animation: in .6s ease-out .1s backwards; }}
  .r {{ font: 600 16px {FONT}; fill: {a}; animation: in .6s ease-out .35s backwards; }}
  .t {{ font: 400 15px {FONT}; fill: {t['muted']}; animation: in .6s ease-out .55s backwards; }}
  .bar {{ transform-origin: 0 0; animation: grow .9s cubic-bezier(.2,.7,.2,1) .2s backwards; }}
  .cur {{ animation: blink 1.1s steps(1) infinite; }}
  @keyframes in {{ from {{ opacity: 0; transform: translateY(6px); }} to {{ opacity: 1; transform: none; }} }}
  @keyframes grow {{ from {{ transform: scaleX(0); }} to {{ transform: scaleX(1); }} }}
  @keyframes blink {{ 50% {{ opacity: 0; }} }}
</style>
<rect class="bar" x="0" y="24" width="56" height="4" rx="2" fill="{a}"/>
<text x="0" y="76" class="n">{name}<tspan class="cur" fill="{a}">_</tspan></text>
<text x="0" y="106" class="r">{escape(ROLE)}</text>
<text x="0" y="134" class="t">{escape(TAGLINE)}</text>
</svg>"""


def card(d, mode):
    t, a = THEMES[mode], ACCENT[mode]
    W = 840
    weeks = d["weeks"][-53:]
    cur, best = streaks(weeks)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="360" viewBox="0 0 {W} 360">',
           f"""<style>
  .lbl {{ font: 600 11px {FONT}; fill: {t['muted']}; letter-spacing: .06em; }}
  .num {{ font: 700 28px {FONT}; fill: {t['text']}; }}
  .sub {{ font: 400 12px {FONT}; fill: {t['muted']}; }}
  .lg  {{ font: 500 12px {FONT}; fill: {t['text']}; }}
</style>""",
           f'<rect x=".5" y=".5" width="{W - 1}" height="359" rx="12" fill="{t["bg"]}" stroke="{t["border"]}"/>']

    stats = [("CONTRIBUTIONS", f"{d['total']:,}", "in the last year"),
             ("CURRENT STREAK", f"{cur}", "days"),
             ("LONGEST STREAK", f"{best}", "days"),
             ("MERGED PRS", f"{d['prs']}", "all time")]
    colw = (W - 48) / 4
    for i, (lbl, num, sub) in enumerate(stats):
        x = 24 + i * colw
        if i:
            out.append(f'<line x1="{x - 12}" y1="26" x2="{x - 12}" y2="86" stroke="{t["border"]}"/>')
        out.append(f'<text x="{x}" y="38" class="lbl">{lbl}</text>'
                   f'<text x="{x}" y="72" class="num">{num}</text>'
                   f'<text x="{x}" y="90" class="sub">{sub}</text>')

    # heatmap
    cell, gap = 11, 3
    gw = len(weeks) * (cell + gap) - gap
    gx, gy = (W - gw) / 2, 136
    alphas = {"NONE": None, "FIRST_QUARTILE": .3, "SECOND_QUARTILE": .55,
              "THIRD_QUARTILE": .8, "FOURTH_QUARTILE": 1}
    months, last_m = [], None
    for i, w in enumerate(weeks):
        m = w[0][0][5:7]
        if m != last_m and w[0][0][8:10] <= "07":
            months.append((i, datetime.date(2000, int(m), 1).strftime("%b")))
        last_m = m
    for i, label in months:
        out.append(f'<text x="{gx + i * (cell + gap)}" y="{gy - 8}" class="sub">{label}</text>')
    for i, w in enumerate(weeks):
        for j, (date, c, lvl) in enumerate(w):
            x, y = gx + i * (cell + gap), gy + j * (cell + gap)
            al = alphas.get(lvl)
            fill = f'fill="{t["empty"]}"' if al is None else f'fill="{a}" fill-opacity="{al}"'
            out.append(f'<rect x="{x}" y="{y}" '
                       f'width="{cell}" height="{cell}" rx="2.5" {fill}><title>{date}: {c}</title></rect>')

    # languages
    ly = gy + 7 * (cell + gap) + 30
    out.append(f'<text x="24" y="{ly}" class="lbl">TOP LANGUAGES</text>')
    langs = sorted(d["langs"].items(), key=lambda kv: -kv[1])[:5]
    tot = sum(v for _, v in langs) or 1
    alph = [1, .75, .55, .38, .24]
    bx, bw, by = 24, W - 48, ly + 12
    out.append(f'<clipPath id="bar-{mode}"><rect x="{bx}" y="{by}" width="{bw}" height="8" rx="4"/></clipPath>'
               f'<g clip-path="url(#bar-{mode})">')
    x = bx
    for k, (n, v) in enumerate(langs):
        w = bw * v / tot
        out.append(f'<rect x="{x:.1f}" y="{by}" width="{w + .5:.1f}" height="8" fill="{a}" fill-opacity="{alph[k]}"/>')
        x += w
    out.append("</g>")
    x = bx
    for k, (n, v) in enumerate(langs):
        label = f"{n} {100 * v / tot:.0f}%"
        out.append(f'<circle cx="{x + 4}" cy="{by + 30}" r="4" fill="{a}" fill-opacity="{alph[k]}"/>'
                   f'<text x="{x + 13}" y="{by + 34}" class="lg">{escape(label)}</text>')
        x += len(label) * 7 + 34
    out.append("</svg>")
    return "\n".join(out)


if __name__ == "__main__":
    outdir = sys.argv[1] if len(sys.argv) > 1 else "dist"
    data = demo() if "--demo" in sys.argv else fetch(os.environ["GH_USER"], os.environ["GITHUB_TOKEN"])
    os.makedirs(outdir, exist_ok=True)
    for mode in ("light", "dark"):
        open(f"{outdir}/header-{mode}.svg", "w", encoding="utf-8").write(header(data, mode))
        open(f"{outdir}/stats-{mode}.svg", "w", encoding="utf-8").write(card(data, mode))
    print("wrote", outdir)
