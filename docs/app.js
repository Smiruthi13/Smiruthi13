import { SHOTS, FIELD, DT, bodyAt, launch, step, energy, ROVER, parse, loadMap, run, REGEX, checkRegex } from "./logic.js";

const $ = (s, root = document) => root.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LISTS = { shot: SHOTS, rover: ROVER, regex: REGEX };

/* Progress survives reloads when the browser allows storage. */
let solved = {};
try { solved = JSON.parse(localStorage.getItem("space-arcade")) || {}; } catch { /* play without saving */ }
const isDone = (game, i) => !!solved[`${game}-${i}`];
function markDone(game, i) {
  solved[`${game}-${i}`] = true;
  try { localStorage.setItem("space-arcade", JSON.stringify(solved)); } catch { /* same */ }
  drawLevels(game);
}

const current = { shot: 0, rover: 0, regex: 0 };
const opened = {};
function drawLevels(game) {
  const list = LISTS[game], nav = $(`#${game} .levels`);
  if (!nav.children.length) list.forEach((level, i) => {
    const b = document.createElement("button");
    b.textContent = level.name;
    b.onclick = () => openLevel(game, i);
    nav.append(b);
  });
  [...nav.children].forEach((b, i) => {
    b.classList.toggle("done", isDone(game, i));
    i === current[game] ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
  });
  $(`#tab-${game} span`).textContent = `${list.filter((_, i) => isDone(game, i)).length}/${list.length}`;
}
function openLevel(game, i) {
  current[game] = i;
  $(`#${game} h2`).textContent = LISTS[game][i].name;
  drawLevels(game);
  showAnswer(game, false);
  opened[game](LISTS[game][i]);
}

/* Each game registers how to print its answer and how to load it into the controls. */
const answers = {};
function showAnswer(game, on) {
  const box = $(`#${game} .answer`), button = $(".reveal", box);
  $(".solution", box).hidden = !on;
  button.textContent = on ? "Hide answer" : "Show answer";
  button.setAttribute("aria-expanded", on);
  $("pre", box).textContent = on ? answers[game].print(LISTS[game][current[game]].answer) : "";
}
for (const game of Object.keys(LISTS)) {
  $(`#${game} .reveal`).onclick = (e) => showAnswer(game, e.target.getAttribute("aria-expanded") !== "true");
  $(`#${game} .use`).onclick = () => answers[game].use(LISTS[game][current[game]].answer);
}
function say(id, text, tone = "") {
  const el = $(id);
  el.textContent = text;
  el.className = `status ${tone}`;
}

/* ---------- Tabs ---------- */
const tabs = [...document.querySelectorAll("[role=tab]")];
function showTab(tab, focus) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute("aria-controls")}`).hidden = !on;
  }
  if (focus) tab.focus();
  history.replaceState(null, "", `#${tab.getAttribute("aria-controls")}`);
}
tabs.forEach((t, i) => {
  t.onclick = () => showTab(t);
  t.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); showTab(tabs[(i + d + tabs.length) % tabs.length], true); }
  };
});

/* ---------- Slingshot ---------- */
{
  const canvas = $("#field"), g = canvas.getContext("2d");
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = FIELD.w * scale; canvas.height = FIELD.h * scale;
  const stars = Array.from({ length: 130 }, (_, i) => [(i * 397.3) % FIELD.w, (i * 211.7 + i * i * 3.1) % FIELD.h, 0.5 + (i % 4) * 0.35]);
  const angle = $("#angle"), speed = $("#speed"), fire = $("#fire");
  const hues = ["#e8476f", "#3aa6c9", "#8d6be0"];
  let level, probe = null, trail = [], ghost = [], tries = 0, e0 = 0, last = 0, owed = 0, dragging = false;

  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const path = (pts, c, w, dash = []) => {
    g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  };
  function draw() {
    const t = probe ? probe.t : 0;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, FIELD.w, FIELD.h);
    stars.forEach(([x, y, r]) => disc(x, y, r, "#cfc4f0"));
    path(ghost, "#6a58a8", 2);
    level.bodies.forEach((raw, i) => {
      if (raw.orbit) { g.strokeStyle = "#4a3b78"; g.lineWidth = 1.5; g.beginPath(); g.arc(raw.x, raw.y, raw.orbit, 0, 7); g.stroke(); }
      const b = bodyAt(raw, t), shade = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, 2, b.x, b.y, b.r * 1.2);
      shade.addColorStop(0, hues[i % 3]); shade.addColorStop(1, "#1b1440");
      disc(b.x, b.y, b.r, shade);
    });
    const [gx, gy] = level.goal;
    g.strokeStyle = "#ffc65c"; g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, 22, 0, 7); g.stroke(); disc(gx, gy, 6, "#ffc65c");
    if (!probe) {
      const p = launch(level, +angle.value, +speed.value), pts = [[p.x, p.y]];
      for (let i = 0; i < 110 && p.status === "flying"; i++) { step(level, p); pts.push([p.x, p.y]); }
      path(pts, "#f3f0fa", 2, [3, 8]);
    }
    path(trail, "#74e0b4", 2.5);
    const [x, y] = probe ? [probe.x, probe.y] : level.start;
    const a = probe ? Math.atan2(probe.vy, probe.vx) : (-angle.value * Math.PI) / 180;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = "#f3f0fa"; g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, 9); g.lineTo(-4, 0); g.lineTo(-9, -9); g.fill(); g.restore();
  }
  function readout() {
    $("#angle-out").textContent = `${(+angle.value).toFixed(1)}°`;
    $("#speed-out").textContent = speed.value;
    $("#r-speed").textContent = probe ? Math.hypot(probe.vx, probe.vy).toFixed(0) : speed.value;
    $("#r-time").textContent = `${(probe ? probe.t : 0).toFixed(1)} s`;
    $("#r-energy").textContent = `${probe ? (((energy(probe) - e0) / Math.abs(e0)) * 100).toFixed(1) : "0.0"}%`;
    $("#r-tries").textContent = tries;
  }
  function frame(now) {
    if (!probe || probe.status !== "flying") return;
    owed += Math.min(0.05, (now - last) / 1000); last = now;
    while (owed >= DT && probe.status === "flying") { step(level, probe); owed -= DT; trail.push([probe.x, probe.y]); }
    draw(); readout();
    probe.status === "flying" ? requestAnimationFrame(frame) : land();
  }
  function land() {
    const { status } = probe;
    fire.textContent = "Launch"; ghost = trail;
    if (status === "docked") { say("#shot-status", `Docked in ${tries} ${tries === 1 ? "launch" : "launches"}. Pick another level below.`, "good"); markDone("shot", current.shot); }
    else say("#shot-status", status === "crashed" ? "The probe hit a planet. Change the angle or speed and launch again." : "The probe drifted away. Change the angle or speed and launch again.", "bad");
  }
  const rest = () => { probe = null; trail = []; fire.textContent = "Launch"; };
  const aim = () => { if (probe?.status !== "flying") { rest(); draw(); readout(); } };
  fire.onclick = () => {
    if (probe?.status === "flying") { ghost = trail; rest(); say("#shot-status", "Launch cancelled."); draw(); readout(); return; }
    probe = launch(level, +angle.value, +speed.value);
    e0 = energy(probe); trail = [[probe.x, probe.y]]; tries++; owed = 0; last = performance.now();
    fire.textContent = "Cancel launch"; say("#shot-status", "Probe in flight.");
    if (calm) { while (probe.status === "flying") { step(level, probe); trail.push([probe.x, probe.y]); } draw(); readout(); land(); }
    else requestAnimationFrame(frame);
  };
  angle.oninput = speed.oninput = aim;
  const drag = (e) => {
    const box = canvas.getBoundingClientRect(), k = FIELD.w / box.width;
    const dx = (e.clientX - box.left) * k - level.start[0], dy = (e.clientY - box.top) * k - level.start[1];
    if (Math.hypot(dx, dy) < 12) return;
    angle.value = (Math.atan2(-dy, dx) * 180) / Math.PI;
    speed.value = 60 + (Math.hypot(dx, dy) - 12) * 0.8;
    aim();
  };
  canvas.onpointerdown = (e) => { if (probe?.status === "flying") return; dragging = true; canvas.setPointerCapture(e.pointerId); drag(e); };
  canvas.onpointermove = (e) => dragging && drag(e);
  canvas.onpointerup = canvas.onpointercancel = () => (dragging = false);
  answers.shot = {
    print: (a) => `Angle ${a.angle}°, speed ${a.speed}`,
    use: (a) => {
      if (probe?.status === "flying") fire.onclick();
      angle.value = a.angle; speed.value = a.speed; aim();
      say("#shot-status", "Angle and speed set. Press Launch to see it fly."); fire.focus();
    },
  };
  opened.shot = (l) => { level = l; tries = 0; ghost = []; rest(); say("#shot-status", ""); draw(); readout(); };
}

/* ---------- Rover ---------- */
{
  const code = $("#code"), map = $("#rover .map"), runBtn = $("#run");
  const ART = {
    rover: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="6" y="3" width="26" height="7" rx="3" fill="#c3b9e4"/><rect x="6" y="30" width="26" height="7" rx="3" fill="#c3b9e4"/><rect x="4" y="9" width="28" height="22" rx="5" fill="#f3f0fa"/><path d="M27 12L39 20 27 28Z" fill="#ff7d93"/></svg>',
    sample: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5L32 17 20 36 8 17Z" fill="#ffc65c"/><path d="M8 17H32L20 36Z" fill="#d99527"/></svg>',
  };
  let level, timer = 0;
  function draw(world) {
    map.style.gridTemplateColumns = `repeat(${world.grid[0].length},1fr)`;
    map.replaceChildren(...world.grid.flatMap((row, y) => row.map((c, x) => {
      const cell = document.createElement("div");
      cell.className = `cell ${c === "#" ? "rock" : "floor"}${c === "B" ? " base" : ""}`;
      if (x === world.x && y === world.y) { cell.innerHTML = ART.rover; cell.firstChild.style.transform = `rotate(${world.face * 90}deg)`; }
      else if (world.samples.has(`${x},${y}`)) cell.innerHTML = ART.sample;
      return cell;
    })));
    map.setAttribute("aria-label", `Rover at column ${world.x}, row ${world.y}, facing ${["right", "down", "left", "up"][world.face]}. ${world.samples.size} samples left.`);
  }
  function selectLine(n) {
    const lines = code.value.split("\n"), from = lines.slice(0, n - 1).join("\n").length + (n > 1 ? 1 : 0);
    code.focus(); code.setSelectionRange(from, from + (lines[n - 1] || "").length);
  }
  function count() {
    try { const n = parse(code.value).count; $("#count").textContent = `${n} ${n === 1 ? "statement" : "statements"}, best is ${level.par}`; }
    catch { $("#count").textContent = `best is ${level.par} statements`; }
  }
  function stop() { clearTimeout(timer); timer = 0; runBtn.textContent = "Run program"; }
  const fail = (err) => { stop(); if (!err.line) throw err; say("#rover-status", err.message, "bad"); selectLine(err.line); };
  runBtn.onclick = () => {
    if (timer) { stop(); draw(loadMap(level)); say("#rover-status", "Program stopped."); return; }
    let program;
    try { program = parse(code.value); } catch (err) { return fail(err); }
    const world = loadMap(level), it = run(level, program, world);
    let ops = 0;
    draw(world); runBtn.textContent = "Stop program";
    const tick = () => {
      let r;
      try { r = it.next(); } catch (err) { draw(world); return fail(err); }
      draw(world);
      if (!r.done) { ops++; say("#rover-status", `Line ${r.value.line}: ${r.value.op}()`); timer = setTimeout(tick, calm ? 60 : 170); return; }
      stop();
      if (r.value !== "done") return say("#rover-status", r.value, "bad");
      say("#rover-status", `Samples delivered. ${program.count} statements ran as ${ops} instructions.${program.count > level.par ? ` It can be done in ${level.par}.` : " That's the best score."}`, "good");
      markDone("rover", current.rover);
    };
    timer = setTimeout(tick, 200);
  };
  $("#reset").onclick = () => { stop(); code.value = level.code; count(); draw(loadMap(level)); say("#rover-status", level.hint); };
  code.oninput = () => { if (timer) { stop(); draw(loadMap(level)); } count(); };
  answers.rover = {
    print: (a) => a.trimEnd(),
    use: (a) => { stop(); code.value = a; count(); draw(loadMap(level)); say("#rover-status", "Program loaded. Press Run program to watch it."); runBtn.focus(); },
  };
  opened.rover = (l) => { level = l; $("#reset").onclick(); };
}

/* ---------- Regex ---------- */
{
  const input = $("#pattern");
  let level;
  const row = (r, want) => {
    const li = document.createElement("li"), text = document.createElement("span"), note = document.createElement("small");
    if (r.hit && r.len) {
      const m = document.createElement("mark");
      m.textContent = r.text.slice(r.at, r.at + r.len);
      text.append(r.text.slice(0, r.at), m, r.text.slice(r.at + r.len));
    } else text.textContent = r.text;
    li.className = input.value ? (r.hit === want ? "ok" : "wrong") : "";
    note.textContent = input.value ? (r.hit ? "matches" : "no match") : "";
    li.append(text, note);
    return li;
  };
  function check() {
    let res;
    try { res = checkRegex(level, input.value); } catch (err) { return say("#regex-status", err.message, "bad"); }
    $("#yes").replaceChildren(...res.yes.map((r) => row(r, true)));
    $("#no").replaceChildren(...res.no.map((r) => row(r, false)));
    if (!res.solved) return say("#regex-status", input.value ? "Not there yet." : "");
    const n = input.value.length;
    say("#regex-status", `Every signal sorted in ${n} characters.${n > level.par ? ` It can be done in ${level.par} or fewer.` : ""}`, "good");
    markDone("regex", current.regex);
  }
  input.oninput = check;
  answers.regex = { print: (a) => a, use: (a) => { input.value = a; check(); input.focus(); } };
  opened.regex = (l) => { level = l; input.value = ""; $("#regex-goal").textContent = l.goal; $("#regex-hint").textContent = l.hint; $("#regex-hint").parentElement.open = false; check(); };
}

for (const game of Object.keys(LISTS)) openLevel(game, Math.max(0, LISTS[game].findIndex((_, i) => !isDone(game, i))));
showTab(tabs.find((t) => `#${t.getAttribute("aria-controls")}` === location.hash) || tabs[0]);
