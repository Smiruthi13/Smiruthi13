"""Community rover: visitors drive it from the profile README by opening issues.

    python game/rover.py reset                 start again at sector 1
    python game/rover.py move "rover|up" name  apply one move, print a reply

Standard library only. State lives in game/state.json; the board is redrawn as
game/board-<n>.svg (a new name per move, so GitHub's image cache can't show an old one).
"""
import json
import random
import re
import sys
from collections import deque
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
REPO = "Smiruthi13/Smiruthi13"
COLS, ROWS, CELL = 11, 6, 62
MOVES = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}


def route(rocks, start, goal):
    """Shortest path length by breadth-first search, or None."""
    seen, queue = {start: 0}, deque([start])
    while queue:
        here = queue.popleft()
        if here == goal:
            return seen[here]
        for dx, dy in MOVES.values():
            nxt = (here[0] + dx, here[1] + dy)
            if 0 <= nxt[0] < COLS and 0 <= nxt[1] < ROWS and nxt not in rocks and nxt not in seen:
                seen[nxt] = seen[here] + 1
                queue.append(nxt)
    return None


def new_sector(sector):
    """The same sector number always gives the same solvable map."""
    rng = random.Random(sector * 7919)
    cells = [(x, y) for x in range(COLS) for y in range(ROWS)]
    while True:
        start, goal = (0, rng.randrange(ROWS)), (COLS - 1, rng.randrange(ROWS))
        rocks = set(rng.sample([c for c in cells if c not in (start, goal)], 19))
        best = route(rocks, start, goal)
        if best and best >= 13:
            return {"sector": sector, "rover": start, "goal": goal, "rocks": sorted(rocks), "used": 0, "best": best}


def apply(state, title, login):
    """Returns (state, reply). An invalid move leaves the state unchanged."""
    match = re.fullmatch(r"rover\|(up|down|left|right)", title.strip().lower())
    if not match or not re.fullmatch(r"[A-Za-z0-9-]{1,39}(\[bot\])?", login):
        return state, "I can only read the titles `rover|up`, `rover|down`, `rover|left` and `rover|right`."
    word = match[1]
    dx, dy = MOVES[word]
    x, y = state["rover"][0] + dx, state["rover"][1] + dy
    if not (0 <= x < COLS and 0 <= y < ROWS):
        return state, "That's the edge of the map, so the rover stayed put. Try another direction."
    if [x, y] in [list(r) for r in state["rocks"]]:
        return state, "There's a meteor in the way, so the rover stayed put. Try another direction."
    state = {**state, "rover": [x, y], "used": state["used"] + 1, "total": state["total"] + 1,
             "log": [[login, word], *state["log"]][:5]}
    if [x, y] != list(state["goal"]):
        left = route({tuple(r) for r in state["rocks"]}, (x, y), tuple(state["goal"]))
        return state, f"You moved the rover {word}. The shortest route to the star is now {left} moves."
    reply = f"You reached the star! Sector {state['sector']} took {state['used']} moves and the shortest route was {state['best']}. A new sector is ready."
    return {**state, **new_sector(state["sector"] + 1)}, reply


def board(state):
    w, h = COLS * CELL + 20, ROWS * CELL + 20
    at = lambda c: (10 + c[0] * CELL + CELL / 2, 10 + c[1] * CELL + CELL / 2)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img"><title>Sector {state["sector"]} map. Rover at column {state["rover"][0] + 1}, row {state["rover"][1] + 1}. Star at column {state["goal"][0] + 1}, row {state["goal"][1] + 1}.</title>',
           "<style>.s{animation:s 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes s{50%{transform:scale(1.18)}}@media(prefers-reduced-motion:reduce){.s{animation:none}}</style>",
           f'<rect width="{w}" height="{h}" rx="14" fill="#120d2c"/>']
    out += [f'<rect x="{12 + x * CELL}" y="{12 + y * CELL}" width="{CELL - 4}" height="{CELL - 4}" rx="7" fill="#2a1d55"/>' for x in range(COLS) for y in range(ROWS)]
    for i, rock in enumerate(state["rocks"]):
        cx, cy = at(rock)
        out.append(f'<g transform="translate({cx} {cy}) rotate({i * 47 % 360})"><path d="M-19 -8L-6 -20 13 -17 21 1 11 18 -9 19 -21 7Z" fill="#8574b8"/><circle cx="-5" cy="-5" r="5" fill="#5b4694"/><circle cx="8" cy="7" r="4" fill="#5b4694"/></g>')
    gx, gy = at(state["goal"])
    out.append(f'<g transform="translate({gx} {gy})"><path class="s" d="M0 -22L6.500 -7 22 -6 10 5 14 21 0 12 -14 21 -10 5 -22 -6 -6.500 -7Z" fill="#ffc65c"/></g>')
    rx, ry = at(state["rover"])
    out.append(f'<g transform="translate({rx} {ry})"><path d="M8 -12V-22" stroke="#f3f0fa" stroke-width="3"/><circle cx="8" cy="-23" r="4" fill="#e8476f"/><rect x="-21" y="-12" width="42" height="20" rx="6" fill="#f3f0fa"/><rect x="2" y="-8" width="14" height="8" rx="3" fill="#3aa6c9"/><g fill="#c3b9e4" stroke="#120d2c" stroke-width="2"><circle cx="-14" cy="12" r="7"/><circle cy="12" r="7"/><circle cx="14" cy="12" r="7"/></g></g>')
    return "\n".join(out) + "\n</svg>\n"


def section(state):
    link = lambda word: f"https://github.com/{REPO}/issues/new?title={quote('rover|' + word)}&body={quote('Press Create and the rover will move in about a minute.')}"
    left = route({tuple(r) for r in state["rocks"]}, tuple(state["rover"]), tuple(state["goal"]))
    arrows = {"left": "⬅️ Left", "up": "⬆️ Up", "down": "⬇️ Down", "right": "➡️ Right"}
    text = ['<p align="center">', f'  <img src="game/board-{state["total"]}.svg" width="620" alt="Sector {state["sector"]}: the rover, meteors and the star">', "</p>", "",
            '<p align="center">', "  " + " &nbsp;&nbsp; ".join(f'<a href="{link(w)}"><b>{label}</b></a>' for w, label in arrows.items()), "</p>", "",
            f'<p align="center">Sector {state["sector"]}. {state["used"]} moves so far. Shortest route from here: {left}.</p>']
    if state["log"]:
        names = ", ".join(f'<a href="https://github.com/{n.replace("[bot]", "")}">{n}</a> ({w})' for n, w in state["log"])
        text += ["", f'<p align="center">Latest drivers: {names}</p>']
    return "\n".join(text)


def save(state, root=ROOT):
    game = root / "game"
    for old in game.glob("board-*.svg"):
        old.unlink()
    (game / f"board-{state['total']}.svg").write_text(board(state), encoding="utf-8", newline="\n")
    (game / "state.json").write_text(json.dumps(state) + "\n", encoding="utf-8", newline="\n")
    readme = root / "README.md"
    before, rest = readme.read_text(encoding="utf-8").split("<!-- rover:start -->")
    after = rest.split("<!-- rover:end -->")[1]
    readme.write_text(f"{before}<!-- rover:start -->\n{section(state)}\n<!-- rover:end -->{after}", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    if sys.argv[1:] == ["reset"]:
        save({**new_sector(1), "total": 0, "log": []})
    elif len(sys.argv) == 4 and sys.argv[1] == "move":
        old = json.loads((ROOT / "game" / "state.json").read_text(encoding="utf-8"))
        new, message = apply(old, sys.argv[2], sys.argv[3])
        if new is not old:
            save(new)
        print(message)
    else:
        sys.exit(__doc__)
