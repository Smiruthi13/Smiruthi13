"""Draws docs/banner.svg, docs/launch.svg and docs/footer.svg (standard library only).

    python tools/build_scenes.py
"""
import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "docs"
PHRASES = ["AI tools", "web applications", "computer vision projects", "simulations"]
SANS = '-apple-system,"Segoe UI",Helvetica,Arial,sans-serif'
MONO = 'ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace'
SKY = ('<linearGradient id="sky" x2="1" y2="1"><stop stop-color="#120d2c"/><stop offset=".55" stop-color="#1f1548"/>'
       '<stop offset="1" stop-color="#3a1c5e"/></linearGradient>')
TWINKLE = ".tw{animation:tw 4s ease-in-out infinite}@keyframes tw{50%{opacity:.15}}"
STILL = "@media(prefers-reduced-motion:reduce){*{animation:none!important}}"


def stars(n, w, h, seed, clear=(0, 0, 0, 0)):
    """Scatter n stars, leaving the clear box (x0, y0, x1, y1) empty behind text."""
    rng = random.Random(seed)
    out = []
    for i in range(n):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        if clear[0] < x < clear[2] and clear[1] < y < clear[3]:
            continue
        tw = f' class="tw" style="animation-delay:-{rng.uniform(0, 4):.1f}s"' if i % 3 == 0 else ""
        out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rng.choice([.8, 1.1, 1.6])}" fill="{rng.choice(["#fff", "#ffe2b0", "#bfe9ff"])}"{tw}/>')
    return "".join(out)


def svg(w, h, title, style, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img"><title>{title}</title>'
            f'<style>{TWINKLE}{style}{STILL}</style><defs>{SKY}<clipPath id="card"><rect width="{w}" height="{h}" rx="14"/></clipPath></defs>'
            f'<g clip-path="url(#card)"><rect width="{w}" height="{h}" fill="url(#sky)"/>{body}</g></svg>\n')


def banner():
    cw, x0, slot, total = 15, 60, 4, 4 * len(PHRASES)
    prefix = "I build "
    x1 = x0 + cw * len(prefix)
    css, body = [], []
    for i, p in enumerate(PHRASES):
        n, width = len(p), cw * len(p)
        k = 100 / len(PHRASES)
        still = "1" if i == 0 else "0"
        css.append(f"#r{i}{{transform:scaleX({still});transform-origin:{x1}px 0;animation:t{i} {total}s infinite;animation-delay:{i * slot}s}}"
                   f"@keyframes t{i}{{0%{{transform:scaleX(0);animation-timing-function:steps({n})}}{k * .4:.1f}%,{k * .85:.1f}%{{transform:scaleX(1);animation-timing-function:steps({n})}}{k * .99:.1f}%,100%{{transform:scaleX(0)}}}}"
                   f"#k{i}{{opacity:0;animation:c{i} {total}s infinite;animation-delay:{i * slot}s}}"
                   f"@keyframes c{i}{{0%{{opacity:1;transform:none;animation-timing-function:steps({n})}}{k * .4:.1f}%,{k * .85:.1f}%{{opacity:1;transform:translateX({width}px);animation-timing-function:steps({n})}}{k * .99:.1f}%{{opacity:1;transform:none}}{k:.1f}%,100%{{opacity:0}}}}")
        body.append(f'<clipPath id="p{i}"><rect id="r{i}" x="{x1}" y="140" width="{width}" height="44"/></clipPath>'
                    f'<text x="{x1}" y="172" class="m" fill="#ffc65c" textLength="{width}" clip-path="url(#p{i})">{p}</text>'
                    f'<rect id="k{i}" x="{x1 + 3}" y="149" width="3" height="29" fill="#f3f0fa"/>')
    css.append(f".n{{font:800 64px {SANS};fill:#f3f0fa}}.m{{font:500 25px {MONO};white-space:pre}}"
               ".orb{animation:orb 24s linear infinite}@keyframes orb{to{transform:rotate(360deg)}}"
               ".shoot{opacity:0;animation:sh 9s ease-in infinite 2s}@keyframes sh{0%{transform:none;opacity:0}3%{opacity:1}14%{transform:translate(-420px,150px);opacity:0}100%{opacity:0}}")
    ring = lambda sweep: f'<path d="M-104 0A104 26 0 0 {sweep} 104 0" fill="none" stroke="#ffd08a" stroke-width="9" transform="rotate(-16)"/>'
    scene = (f'<g class="shoot"><path d="M760 20L830 -5 832 0Z" fill="#bfe9ff"/><circle cx="760" cy="20" r="3" fill="#fff"/></g>'
             f'<circle cx="880" cy="118" r="138" fill="none" stroke="#6b56a8" stroke-dasharray="2 8"/>'
             f'<g transform="translate(880 118)">{ring(1)}<circle r="58" fill="#e8475f"/><path d="M-57 -12C-20 4 20 4 56 -16M-54 20C-16 36 24 34 53 18" stroke="#ff9f80" stroke-width="10" fill="none"/>{ring(0)}'
             f'<g class="orb"><circle cx="138" r="13" fill="#58c4e8"/></g></g>')
    return svg(1050, 230, "Smiruthi. I build AI tools, web applications, computer vision projects and simulations.", "".join(css),
               stars(120, 1050, 230, 5, (45, 45, 590, 190)) + scene + f'<text x="{x0 - 3}" y="112" class="n">Smiruthi</text>'
               f'<text x="{x0}" y="172" class="m" fill="#c3b9e4" textLength="{cw * 7}">I build</text>' + "".join(body))


def launch():
    """A rocket lifting off from a laptop that is running code."""
    rng = random.Random(3)
    code = []
    for row in range(6):
        x = 122 + (row in (1, 2, 4)) * 16
        for _ in range(3):
            w = rng.choice([18, 26, 38])
            code.append(f'<rect x="{x}" y="{212 + row * 13}" width="{w}" height="5" rx="2.5" fill="{rng.choice(["#ffc65c", "#74e0b4", "#ff7d93", "#9db4ff"])}"/>')
            x += w + 7
    puffs = "".join(f'<circle class="puff" style="animation-delay:-{i * .4:.1f}s" cx="{210 + math.sin(i * 2.1) * 16:.0f}" cy="196" r="{9 + i % 3 * 3}" fill="#c3b9e4"/>' for i in range(5))
    css = (".ship{animation:ship 5s ease-in-out infinite}@keyframes ship{50%{transform:translateY(-16px)}}"
           ".fl{transform-origin:210px 152px;animation:fl .2s linear infinite alternate}@keyframes fl{to{transform:scaleY(1.35)}}"
           ".puff{animation:puff 2s linear infinite}@keyframes puff{0%{opacity:.55;transform:none}100%{opacity:0;transform:translateY(-6px) }}"
           ".cur{animation:cur 1s steps(2) infinite}@keyframes cur{50%{opacity:0}}")
    body = (stars(60, 420, 340, 9) + '<path d="M350 44A27 27 0 1 1 320 82A23 23 0 0 0 350 44Z" fill="#ffc65c"/>'
            '<circle cx="66" cy="92" r="17" fill="#58c4e8"/><path d="M52 86C62 80 70 88 82 84" stroke="#5fcf8e" stroke-width="6" fill="none"/>'
            + puffs +
            '<g class="ship"><path class="fl" d="M198 152Q210 196 222 152Z" fill="#ffb347"/><path d="M190 128L172 154 194 148ZM230 128L248 154 226 148Z" fill="#e8475f"/>'
            '<path d="M210 48C240 80 238 124 226 152H194C182 124 180 80 210 48Z" fill="#f3f0fa"/><path d="M210 48C221 60 228 73 231 86H189C192 73 199 60 210 48Z" fill="#e8475f"/>'
            '<circle cx="210" cy="106" r="12" fill="#3aa6c9" stroke="#2b1a55" stroke-width="4"/></g>'
            '<rect x="104" y="196" width="212" height="102" rx="10" fill="#0f0a26" stroke="#8574b8" stroke-width="4"/>' + "".join(code) +
            '<rect class="cur" x="122" y="289" width="8" height="3" fill="#f3f0fa"/><path d="M78 300H342L354 316Q354 322 346 322H74Q66 322 66 316Z" fill="#8574b8"/><path d="M182 300H238L234 307H186Z" fill="#5b4694"/>')
    return svg(420, 340, "A rocket lifting off from a laptop running code", css, body)


def footer():
    def wave(y, amp, phase):
        pts = " ".join(f"L{x} {y + math.sin(x / 1050 * 2 * math.pi * 2 + phase) * amp:.1f}" for x in range(0, 2101, 35))
        return f"M0 170V{y}{pts}V170Z"
    css = (f".t{{font:800 36px {SANS};fill:#f3f0fa;text-anchor:middle}}.w{{animation:w 14s linear infinite}}.w2{{animation-duration:22s;animation-direction:reverse}}@keyframes w{{to{{transform:translateX(-1050px)}}}}")
    return svg(1050, 170, "Thanks for visiting", css, stars(80, 1050, 90, 21, (330, 30, 720, 90)) +
               f'<path class="w w2" d="{wave(98, 14, 1)}" fill="#8d4be0" opacity=".55"/><path class="w" d="{wave(118, 11, 0)}" fill="#e8476f" opacity=".75"/>'
               '<text x="525" y="72" class="t">Thanks for visiting!</text>')


if __name__ == "__main__":
    for name, draw in {"banner": banner, "launch": launch, "footer": footer}.items():
        (OUT / f"{name}.svg").write_text(draw(), encoding="utf-8", newline="\n")
        print(f"wrote {name}.svg")
