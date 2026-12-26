"""Draws docs/languages.svg (standard library only).

    python tools/build_languages.py
"""
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "docs" / "languages.svg"

# Bytes per language summed over my public repos (GitHub languages API, Dec 2026).
LANGUAGES = [
    ("Python", 547902, "#4b8bbe", "#ffd43b"),
    ("JavaScript", 532426, "#f7df1e", "#b8860b"),
    ("HTML", 221705, "#f06529", "#8f2f10"),
    ("CSS", 52895, "#5a9bf0", "#7a4fd0"),
    ("SQL", 1496, "#6fb7c9", "#2f5f74"),
    ("PowerShell", 652, "#7c9cf5", "#2c3f8f"),
]


def languages():
    """Planet radius follows sqrt(bytes), so area is proportional to code volume above a minimum size."""
    top = LANGUAGES[0][1]
    total = sum(l[1] for l in LANGUAGES)
    xs = [88, 262, 424, 562, 682, 806]
    parts = []
    for i, ((name, size, a, b), x) in enumerate(zip(LANGUAGES, xs)):
        r = max(13, 66 * math.sqrt(size / top))
        share = size / total * 100
        label = f"{share:.0f}%" if share >= 1 else "under 1%"
        bands = "".join(f'<path d="M{-r * 1.1:.0f} {y * r:.0f}Q0 {(y + .22) * r:.0f} {r * 1.1:.0f} {(y - .12) * r:.0f}" stroke="{b}" stroke-width="{w * r:.1f}" fill="none" opacity=".55"/>'
                        for y, w in [(-.45, .16), (.05, .24), (.55, .14)])
        moon = r + 12
        parts.append(f"""<g transform="translate({x} 88)"><clipPath id="c{i}"><circle r="{r:.1f}"/></clipPath>
<circle r="{moon:.1f}" fill="none" stroke="#8878c0" stroke-width="1.2" stroke-dasharray="2 6"/>
<g class="o" style="animation-duration:{8 + i * 3}s"><circle cx="{moon:.1f}" r="4" fill="#ffc65c"/></g>
<circle r="{r:.1f}" fill="{a}"/><g clip-path="url(#c{i})">{bands}<circle cx="{r * .45:.1f}" cy="{r * .35:.1f}" r="{r * 1.35:.1f}" fill="none" stroke="#140d2e" stroke-width="{r * .7:.1f}" opacity=".22"/></g>
<text y="104" class="n">{name}</text><text y="126" class="p">{label}</text></g>""")
    desc = ", ".join(f"{n} {s / total * 100:.1f} percent" for n, s, *_ in LANGUAGES)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 226" role="img" aria-labelledby="t d">
<title id="t">Languages I use, as planets sized by how much code I have written in each</title><desc id="d">{desc}</desc>
<style>text{{font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;text-anchor:middle}}.n{{font-size:18px;font-weight:600;fill:#2b2150}}.p{{font-size:14px;fill:#5d5380}}
.o{{animation:o linear infinite}}@keyframes o{{to{{transform:rotate(360deg)}}}}
@media(prefers-color-scheme:dark){{.n{{fill:#f3f0fa}}.p{{fill:#b3a9d6}}}}@media(prefers-reduced-motion:reduce){{.o{{animation:none}}}}</style>
{"".join(parts)}
</svg>
"""


if __name__ == "__main__":
    OUT.write_text(languages(), encoding="utf-8", newline="\n")
    print(f"wrote {OUT.name}")
