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

for (const level of SHOTS) test(`slingshot answer for "${level.name}" docks`, () => {
  const p = launch(level, level.answer.angle, level.answer.speed);
  while (p.status === "flying") step(level, p);
  assert.equal(p.status, "docked");
});

test("the integrator conserves energy around fixed bodies", () => {
  const p = launch(SHOTS[0], 45, 200), e0 = energy(p);
  for (let i = 0; i < 240; i++) step(SHOTS[0], p);
  assert.ok(Math.abs((energy(p) - e0) / e0) < 0.01);
});

ROVER.forEach((level) => test(`rover "${level.name}" can be solved at par`, () => {
  assert.equal(drive(level, level.answer), "done");
  assert.equal(parse(level.answer).count, level.par);
  assert.notEqual((() => { try { return drive(level, level.code); } catch { return "error"; } })(), "done");
}));

test("rover reports errors with line numbers", () => {
  assert.throws(() => parse("forward()\njump()"), /Line 2: unknown command "jump"/);
  assert.throws(() => parse("repeat (2) {\nforward()"), /expected "}"/);
  assert.throws(() => parse("}"), /unexpected/);
  assert.throws(() => drive(ROVER[0], "forward(9)"), /hit a rock/);
  assert.throws(() => drive(ROVER[0], "while (clear()) {\n}"), /never ends/);
});

REGEX.forEach((level) => test(`regex "${level.name}" can be solved at par`, () => {
  assert.ok(checkRegex(level, level.answer).solved);
  assert.equal(level.answer.length, level.par);
  assert.ok(!checkRegex(level, "").solved);
}));
