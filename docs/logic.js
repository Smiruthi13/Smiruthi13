// Game rules with no DOM access, so tests/logic.test.mjs can run them in Node.

/* ---------- Slingshot: gravity with a velocity Verlet integrator ---------- */
export const DT = 1 / 120;
export const FIELD = { w: 960, h: 540 };
export const SHOTS = [
  { name: "Around the giant", answer: { angle: -18, speed: 290 }, start: [90, 270], goal: [870, 270], bodies: [{ x: 480, y: 270, r: 46, m: 3.2e6 }] },
  { name: "Behind the moon", answer: { angle: 48, speed: 320 }, start: [90, 440], goal: [560, 110], bodies: [{ x: 420, y: 270, r: 52, m: 4e6 }, { x: 560, y: 200, r: 20, m: 4e5 }] },
  { name: "Thread the pair", answer: { angle: -34, speed: 260 }, start: [90, 270], goal: [880, 430], bodies: [{ x: 400, y: 160, r: 40, m: 3e6 }, { x: 610, y: 370, r: 40, m: 3e6 }] },
  { name: "Moving moon", answer: { angle: -6, speed: 290 }, start: [90, 110], goal: [860, 460], bodies: [{ x: 480, y: 270, r: 40, m: 3e6 }, { x: 480, y: 270, r: 16, m: 7e5, orbit: 140, period: 5, phase: 0 }] },
  { name: "Three-body problem", answer: { angle: -2, speed: 80 }, start: [90, 470], goal: [870, 90], bodies: [{ x: 330, y: 290, r: 34, m: 2.4e6 }, { x: 560, y: 150, r: 34, m: 2.4e6 }, { x: 660, y: 390, r: 34, m: 2.4e6 }] },
];

export function bodyAt(b, t) {
  if (!b.orbit) return b;
  const a = b.phase + (t / b.period) * 2 * Math.PI;
  return { ...b, x: b.x + Math.cos(a) * b.orbit, y: b.y + Math.sin(a) * b.orbit };
}

function pull(level, x, y, t) {
  let ax = 0, ay = 0, potential = 0;
  for (const raw of level.bodies) {
    const b = bodyAt(raw, t), dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
    ax += (b.m * dx) / d ** 3;
    ay += (b.m * dy) / d ** 3;
    potential -= b.m / d;
  }
  return { ax, ay, potential };
}

export function launch(level, angleDeg, speed) {
  const a = (angleDeg * Math.PI) / 180;
  const p = { x: level.start[0], y: level.start[1], vx: Math.cos(a) * speed, vy: -Math.sin(a) * speed, t: 0, status: "flying" };
  Object.assign(p, pull(level, p.x, p.y, 0));
  return p;
}

export const energy = (p) => (p.vx ** 2 + p.vy ** 2) / 2 + p.potential;

export function step(level, p) {
  p.x += p.vx * DT + (p.ax * DT * DT) / 2;
  p.y += p.vy * DT + (p.ay * DT * DT) / 2;
  p.t += DT;
  const next = pull(level, p.x, p.y, p.t);
  p.vx += ((p.ax + next.ax) * DT) / 2;
  p.vy += ((p.ay + next.ay) * DT) / 2;
  Object.assign(p, next);
  if (Math.hypot(p.x - level.goal[0], p.y - level.goal[1]) < 26) p.status = "docked";
  else if (level.bodies.some((raw) => { const b = bodyAt(raw, p.t); return Math.hypot(p.x - b.x, p.y - b.y) < b.r + 4; })) p.status = "crashed";
  else if (p.x < -120 || p.y < -120 || p.x > FIELD.w + 120 || p.y > FIELD.h + 120 || p.t > 20) p.status = "lost";
  return p;
}

/* ---------- Rover: tokenizer, parser and interpreter ---------- */
export const ROVER = [
  { name: "First drive", answer: "forward(4)\nright()\nforward(3)\n", par: 3, map: ["#######", "#R..*.#", "#####.#", "#####.#", "#####B#", "#######"], face: 0,
    hint: "Drive forward, turn, drive again.", code: "forward(4)\n" },
  { name: "Staircase", answer: "repeat (4) {\n  forward()\n  right()\n  forward()\n  left()\n}\nforward()\n", par: 6, map: ["########", "#R*#####", "##.*####", "###.*###", "####.*##", "#####.B#", "########"], face: 0,
    hint: "The same four moves happen again and again. Use repeat.", code: "repeat (2) {\n  forward()\n  right()\n}\n" },
  { name: "Unknown distance", answer: "repeat (3) {\n  while (clear()) {\n    forward()\n  }\n  right()\n}\n", par: 4, map: ["##########", "#R.......#", "########.#", "########.#", "########*#", "#B.......#", "##########"], face: 0,
    hint: "Use while (clear()) to drive until something blocks the way.", code: "while (clear()) {\n  forward()\n}\n" },
  { name: "Canyon", answer: "while (not base()) {\n  if (clearRight()) {\n    right()\n    forward()\n  } else if (clear()) {\n    forward()\n  } else {\n    left()\n  }\n}\n", par: 7, map: ["#########", "#R..#...#", "###.#.#.#", "#...#.#.#", "#.###.#.#", "#...*.#B#", "#########"], face: 0,
    hint: "Loop until base(). Inside, use if (clear()) and clearRight() to pick a turn.", code: "while (not base()) {\n  if (clear()) {\n    forward()\n  } else {\n    left()\n  }\n}\n" },
];

const ACTIONS = ["forward", "left", "right"];
const SENSORS = ["clear", "clearLeft", "clearRight", "base"];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export class CodeError extends Error {
  constructor(message, line) { super(`Line ${line}: ${message}`); this.line = line; }
}

export function tokenize(src) {
  const tokens = [];
  src.split("\n").forEach((text, i) => {
    const re = /\s+|\/\/.*|([A-Za-z]+|\d+|[(){};])|(.)/g;
    for (let m; (m = re.exec(text)); ) {
      if (m[2]) throw new CodeError(`"${m[2]}" isn't part of this language.`, i + 1);
      if (m[1] && m[1] !== ";") tokens.push({ v: m[1], line: i + 1 });
    }
  });
  return tokens;
}

export function parse(src) {
  const tokens = tokenize(src);
  let i = 0, count = 0;
  const line = () => (tokens[i] || tokens[tokens.length - 1] || { line: 1 }).line;
  const peek = () => tokens[i]?.v;
  const expect = (v) => { if (peek() !== v) throw new CodeError(`expected "${v}"${peek() ? ` but found "${peek()}"` : ""}.`, line()); i++; };
  const number = () => {
    if (!/^\d+$/.test(peek() ?? "")) throw new CodeError("expected a number.", line());
    const n = Number(tokens[i++].v);
    if (n > 99) throw new CodeError("use a number up to 99.", line());
    return n;
  };
  const block = () => { expect("{"); const body = list(); expect("}"); return body; };
  const condition = () => {
    if (peek() === "not") { i++; return { not: condition() }; }
    const at = line(), name = peek();
    if (!SENSORS.includes(name)) throw new CodeError(`expected a sensor: ${SENSORS.map((s) => s + "()").join(", ")}.`, at);
    i++; expect("("); expect(")");
    return { sensor: name };
  };
  function statement() {
    const at = line(), name = tokens[i++].v;
    count++;
    if (ACTIONS.includes(name)) {
      expect("(");
      const n = name === "forward" && peek() !== ")" ? number() : 1;
      expect(")");
      return { type: "act", name, n, line: at };
    }
    if (name === "repeat") { expect("("); const n = number(); expect(")"); return { type: "repeat", n, body: block(), line: at }; }
    if (name === "while" || name === "if") {
      expect("("); const test = condition(); expect(")");
      const node = { type: name, test, body: block(), line: at };
      if (name === "if" && peek() === "else") { i++; node.other = peek() === "if" ? [statement()] : block(); }
      return node;
    }
    throw new CodeError(`unknown command "${name}".`, at);
  }
  function list() { const out = []; while (i < tokens.length && peek() !== "}") out.push(statement()); return out; }
  const body = list();
  if (i < tokens.length) throw new CodeError('unexpected "}".', line());
  return { body, count };
}

export function loadMap(level) {
  const w = { grid: level.map.map((r) => [...r]), face: level.face, samples: new Set(), x: 0, y: 0 };
  w.grid.forEach((row, y) => row.forEach((c, x) => {
    if (c === "R") { w.x = x; w.y = y; }
    if (c === "*") w.samples.add(`${x},${y}`);
  }));
  return w;
}

/** Yields { line, op } after each instruction. Returns "done", "short" or a failure message. */
export function* run(level, program, world) {
  let budget = 1500;
  const open = (turn) => { const [dx, dy] = DIRS[(world.face + turn + 4) % 4]; return world.grid[world.y + dy][world.x + dx] !== "#"; };
  const atBase = () => world.grid[world.y][world.x] === "B";
  const sense = (c) => c.not ? !sense(c.not) : { clear: () => open(0), clearLeft: () => open(-1), clearRight: () => open(1), base: atBase }[c.sensor]();
  const spend = (line) => { if (--budget < 0) throw new CodeError("still running after 1,500 instructions. This loop never ends.", line); };
  function* exec(list) {
    for (const s of list) {
      spend(s.line);
      if (s.type === "act") {
        for (let k = 0; k < s.n; k++) {
          if (s.name === "forward") {
            if (!open(0)) throw new CodeError("the rover hit a rock.", s.line);
            world.x += DIRS[world.face][0]; world.y += DIRS[world.face][1];
            world.samples.delete(`${world.x},${world.y}`);
          } else world.face = (world.face + (s.name === "left" ? 3 : 1)) % 4;
          yield { line: s.line, op: s.name };
        }
      } else if (s.type === "repeat") for (let k = 0; k < s.n; k++) { spend(s.line); yield* exec(s.body); }
      else if (s.type === "while") while (sense(s.test)) { spend(s.line); yield* exec(s.body); }
      else yield* exec(sense(s.test) ? s.body : s.other ?? []);
    }
  }
  yield* exec(program.body);
  if (!atBase()) return "The program ended before the rover reached base.";
  if (world.samples.size) return `The rover reached base but left ${world.samples.size} sample${world.samples.size > 1 ? "s" : ""} behind.`;
  return "done";
}

/* ---------- Regex ---------- */
export const REGEX = [
  { name: "Numbered missions", answer: "-\\d+", goal: "Match missions that have a number.", hint: "\\d matches any digit.", par: 4,
    yes: ["apollo-11", "gemini-4", "artemis-2"], no: ["apollo", "gemini-x", "2-artemis"] },
  { name: "Star colours", answer: "^#[0-9a-f]{6}$", goal: "Match complete six-digit hex colours.", hint: "Anchor both ends with ^ and $, and count with {6}.", par: 14,
    yes: ["#ffc65c", "#e8476f", "#3aa6c9"], no: ["#ffc65", "ffc65c", "#nebula", "#ffc65c0"] },
  { name: "Launch windows", answer: "^([01]\\d|2[0-3]):[0-5]\\d$", goal: "Match valid 24-hour times.", hint: "Split the hours in two: 00 to 19, or 20 to 23.", par: 25,
    yes: ["00:00", "19:05", "23:59"], no: ["24:00", "12:60", "7:30", "29:15"] },
  { name: "Echoes", answer: "\\b(\\w+) \\1\\b", goal: "Match transmissions where a word is repeated back to back.", hint: "\\1 refers back to whatever group 1 captured.", par: 12,
    yes: ["the the signal", "go go now", "we lost lost contact"], no: ["the then signal", "go now go", "contact lost"] },
  { name: "Clean telemetry", answer: "^(\\w+=\\d+;)+$", goal: "Match packets built only from key=number; pairs.", hint: "Put one whole pair in a group and repeat the group.", par: 13,
    yes: ["alt=42;", "alt=42;vel=7;", "x=1;y=2;z=3;"], no: ["alt=;", "alt=42", "alt=42;vel", "alt=42;;"] },
  { name: "Silence the noise", answer: "^(?!.*noise)", goal: "Match lines that don't contain the word noise.", hint: "A negative lookahead looks like (?!...).", par: 12,
    yes: ["signal locked", "carrier at 8.4 GHz", "noi se"], no: ["noise", "signal noise", "noise floor high"] },
];

export function checkRegex(level, source) {
  const re = new RegExp(source);
  const test = (s) => { const m = re.exec(s); return { text: s, hit: !!m, at: m ? m.index : 0, len: m ? m[0].length : 0 }; };
  const yes = level.yes.map(test), no = level.no.map(test);
  return { yes, no, solved: source !== "" && yes.every((r) => r.hit) && no.every((r) => !r.hit) };
}
