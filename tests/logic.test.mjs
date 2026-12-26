import test from "node:test";
import assert from "node:assert/strict";
import { SHOTS, launch, step, energy, ROVER, parse, loadMap, run, REGEX, checkRegex } from "../docs/logic.js";

const drive = (level, code) => {
  const it = run(level, parse(code), loadMap(level));
  for (let r; ; ) if ((r = it.next()).done) return r.value;
};

for (const level of SHOTS) test(`slingshot "${level.name}" is winnable but not trivial`, () => {
  let wins = 0, tries = 0;
  for (let a = -90; a <= 90; a += 3) for (let v = 60; v <= 320; v += 20) {
    const p = launch(level, a, v);
    while (p.status === "flying") step(level, p);
    tries++; if (p.status === "docked") wins++;
  }
  console.log(`${level.name}: ${wins}/${tries}`);
  assert.ok(wins >= 4, `only ${wins} winning shots`);
  assert.ok(wins / tries < 0.25);
});

test("the integrator conserves energy around fixed bodies", () => {
  const p = launch(SHOTS[0], 45, 200), e0 = energy(p);
  for (let i = 0; i < 240; i++) step(SHOTS[0], p);
  assert.ok(Math.abs((energy(p) - e0) / e0) < 0.01);
});

const SOLUTIONS = [
  "forward(4)\nright()\nforward(3)",
  "repeat (4) {\n forward()\n right()\n forward()\n left()\n}\nforward()",
  "repeat (3) {\n while (clear()) {\n forward()\n }\n right()\n}",
  "while (not base()) {\n if (clearRight()) {\n right()\n forward()\n } else if (clear()) {\n forward()\n } else {\n left()\n }\n}",
];
ROVER.forEach((level, i) => test(`rover "${level.name}" can be solved at par`, () => {
  assert.equal(drive(level, SOLUTIONS[i]), "done");
  assert.ok(parse(SOLUTIONS[i]).count <= level.par, `count ${parse(SOLUTIONS[i]).count}`);
  assert.notEqual((() => { try { return drive(level, level.code); } catch { return "error"; } })(), "done");
}));

test("rover reports errors with line numbers", () => {
  assert.throws(() => parse("forward()\njump()"), /Line 2: unknown command "jump"/);
  assert.throws(() => parse("repeat (2) {\nforward()"), /expected "}"/);
  assert.throws(() => parse("}"), /unexpected/);
  assert.throws(() => drive(ROVER[0], "forward(9)"), /hit a rock/);
  assert.throws(() => drive(ROVER[0], "while (clear()) {\n}"), /never ends/);
});

const PATTERNS = ["-\\d+", "^#[0-9a-f]{6}$", "^([01]\\d|2[0-3]):[0-5]\\d$", "\\b(\\w+) \\1\\b", "^(\\w+=\\d+;)+$", "^(?!.*noise)"];
REGEX.forEach((level, i) => test(`regex "${level.name}" can be solved at par`, () => {
  assert.ok(checkRegex(level, PATTERNS[i]).solved);
  assert.ok(PATTERNS[i].length <= level.par, `length ${PATTERNS[i].length}`);
  assert.ok(!checkRegex(level, "").solved);
}));
