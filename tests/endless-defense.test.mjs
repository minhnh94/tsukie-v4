import test from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/game/simulation.js";
import { collapse } from "../src/game/collapse.js";
import { wreckage } from "../src/game/wreck.js";
import { Scene } from "three";
test("four corner blasts precede one core blast, slow motion and results", () => {
  for (const dt of [1 / 120, 1 / 30, 0.1]) {
    const events = [];
    const step = collapse((kind) => events.push(kind));
    let t = 0,
      finished = false,
      slow = false;
    while (t < 3 && !finished) {
      const state = step(dt);
      t += dt;
      if (state.slow) {
        assert.equal(events.at(-1), "collapse");
        slow = true;
      }
      finished = state.finished;
    }
    assert.ok(finished && slow);
    assert.ok(t >= 2.35 && t < 2.46);
    assert.deepEqual(events, [
      "rupture",
      "rupture",
      "rupture",
      "rupture",
      "collapse",
    ]);
    step(1);
    assert.equal(events.length, 5);
  }
});
test("wreckage settles, keeps burning and resets for a clean retry", () => {
  const scene = new Scene();
  const wreck = wreckage(scene);
  const group = scene.children[0];
  assert.equal(group.visible, false);
  wreck.ignite();
  wreck.update(0.35, false);
  assert.equal(group.visible, true);
  const fragment = group.children[1],
    fire = group.children.at(-1);
  assert.ok(fragment.position.y > 0.5);
  wreck.update(1.5, false);
  assert.ok(fragment.position.y < 0.2);
  const height = fire.scale.y;
  wreck.update(0.12, false);
  assert.notEqual(height, fire.scale.y);
  wreck.reset();
  assert.equal(group.visible, false);
});

import { arenaCamera } from "../src/game/camera.js";
import { X, Z } from "../src/game/simulation.js";

test("portrait keeps the HQ centered and all arena edges in view", () => {
  const view = arenaCamera();
  const run = new Run();
  for (const tall of [false, true, false]) {
    view.resize(tall);
    const center = view.project(run.base);
    assert.ok(
      Math.abs(center.x - 50) < 0.001 && Math.abs(center.y - 50) < 0.001,
    );
    for (const x of [-X, X])
      for (const z of [-Z, Z]) {
        const point = view.project({ x, z });
        assert.ok(point.x > 0 && point.x < 100 && point.y > 0 && point.y < 100);
      }
    const player = view.project(run.p);
    if (tall) assert.ok(player.y < 50 && Math.abs(player.x - 50) < 0.001);
    else assert.ok(player.x > 50 && Math.abs(player.y - 50) < 0.001);
  }
});
import { controls, movement, followCursor } from "../src/game/touch.js";
import { cards, draw, pairs } from "../src/game/upgrades.js";
function advance(run, seconds) {
  for (let i = 0; i < seconds * 120; i++) run.tick(1 / 120);
}
test("eight-way movement follows screen axes without steering or diagonal boost", () => {
  const view = arenaCamera();
  for (const portrait of [true, false]) {
    view.resize(portrait);
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        if (!x && !y) continue;
        const run = new Run(),
          dir = movement(x, y, portrait);
        assert.ok(Math.abs(Math.hypot(dir.x, dir.z) - 1) < 0.001);
        const start = view.project(run.p);
        run.tick(1 / 120, dir);
        const end = view.project(run.p);
        assert.ok((end.x - start.x) * x + (end.y - start.y) * y > 0);
        assert.equal(run.volleys, 1);
      }
  }
});
test("automatic aim is independent, charge ring boosts reload", () => {
  const r = new Run();
  r.enemies = [{ x: 1.3, z: 3, type: 0, health: 2, cool: 1 }];
  r.tick(0.01, { x: 1, z: 0 });
  assert.ok(Math.abs(r.p.a - (Math.PI * 0.01) / 0.8) < 1e-10);
  assert.equal(r.p.hull, 0);
  const boosted = r.p.cool;
  r.p.x = 4;
  r.p.cool = 0;
  r.tick(0.01);
  assert.ok(Math.abs(r.p.cool / boosted - 1.3) < 0.001);
});
test("kills score once, drop XP, build a short-lived streak and freeze for a draft", () => {
  const r = new Run(() => {}, { reroll: 1 });
  r.nextSpawn = Infinity;
  r.need = 4;
  r.spawn(0, 0);
  r.spawn(1, 0);
  for (const e of r.enemies) {
    r.hit(e, 10, r.p);
    r.hit(e, 10, r.p);
  }
  assert.equal(r.score, 4);
  assert.equal(
    r.items.reduce((n, i) => n + i.value, 0),
    4,
  );
  advance(r, 5);
  assert.equal(r.streak, 0);
  assert.equal(r.xp, 0);
  for (const i of r.items) {
    i.x = r.p.x;
    i.z = r.p.z;
  }
  advance(r, 1);
  assert.equal(r.xp, 4);
  assert.ok(!r.draft);
  advance(r, 20);

  assert.equal(new Set(r.draft).size, 3);
  const t = r.t;
  advance(r, 1);
  assert.equal(r.t, t);
  const previous = r.draft;
  r.reroll();
  assert.ok(r.draft.every((k) => !previous.includes(k)));
  assert.equal(r.rerolls, 0);
  const k = r.draft[0];
  r.choose(k);
  assert.equal(r.skills[k], 1);
  r.tick(0.01);
  assert.ok(r.t > t);
});
test("paired upgrades evolve once, and maxed builds still draft three rewards", () => {
  const run = new Run();
  for (const k of Object.keys(cards))
    for (let i = 0; i < 4; i++) run.upgrade(k);
  assert.equal(Object.keys(run.skills).length, 4);
  assert.equal(run.fusions.size, 2);
  for (const [a, b, name] of pairs) {
    const other = new Run();
    for (let i = 0; i < 3; i++) {
      other.upgrade(a);
      other.upgrade(b);
    }
    assert.ok(other.fusions.has(name));
  }
  assert.deepEqual(draw(run.skills).sort(), ["blitz", "repair", "rush"]);
  run.upgrade("rush");
  assert.equal(run.p.shield, 5);
  run.upgrade("blitz");
  assert.equal(run.blitz, 10);
  run.base.health = 1;
  run.upgrade("repair");
  assert.equal(run.base.health, 41);
});
test("boss warns for 2.5 seconds and chest upgrades an equipped weapon without pausing", () => {
  const r = new Run();
  r.enemies = [];
  r.t = 44.999;
  r.nextSpawn = Infinity;
  r.nextCrate = Infinity;
  r.tick(0.01);
  const boss = r.enemies.find((e) => e.boss);
  assert.ok(boss);
  boss.cool = 0;
  r.tick(0.01);
  assert.equal(boss.beam.end - r.t, 2.5);
  const a = boss.beam.a;
  r.p.z += 1;
  r.tick(0.01);
  assert.equal(boss.beam.a, a);
  r.hit(boss, 1000, r.p);
  const chest = r.items.find((i) => i.kind === "chest");
  r.upgrade("saw");
  r.p.x = chest.x;
  r.p.z = chest.z;
  r.tick(0.01);
  assert.deepEqual(r.skills, { saw: 2 });
  const t = r.t;
  advance(r, 1);
  assert.ok(r.t > t);
});
test("workshop bonuses apply on a fresh run and either loss ends simulation", () => {
  for (const key of ["base", "p"]) {
    const r = new Run(() => {}, { chassis: "brute", armor: 2, reroll: 2 });
    assert.equal(r.base.max, 124);
    assert.equal(new Run(() => {}, { tier: 0, armor: 2 }).base.max, 210);
    assert.equal(r.p.max, 32);
    assert.equal(r.rerolls, 2);
    r.p.shield = 0;
    r.damage(r[key], 999);
    advance(r, 2);
    assert.ok(r.over);
    assert.equal(r.t, 0);
    assert.equal(new Run().score, 0);
  }
});
test("stationary players cannot charge a ram shield, moving kills can", () => {
  const r = new Run();
  r.nextSpawn = Infinity;
  r.enemies = [];
  r.upgrade("ram");
  advance(r, 16);
  assert.equal(r.p.shield, 0);
  for (const moving of [false, true]) {
    r.moving = moving;
    for (let i = 0; i < 6; i++) {
      r.spawn(1, 0);
      r.hit(r.enemies.at(-1), 5, r.p);
    }
    assert.equal(r.p.shield > 0, moving);
  }
});
test("full loadouts only offer owned upgrades and consumables", () => {
  const r = new Run();
  for (const k of ["turret", "arc", "fan", "saw"]) r.upgrade(k);
  r.upgrade("flame");
  assert.equal(r.skills.flame, undefined);
  assert.ok(draw(r.skills).every((k) => r.skills[k]));
});
test("ranged shots reach stationary tanks even with a maxed build at the edge", () => {
  for (const x of [1.3, 5]) {
    const r = new Run(() => {}, {
      tier: 0,
      rate: 5,
      chassis: "twin",
      armor: 5,
      magnet: 5,
    });
    r.p.x = x;
    for (const k of ["fan", "turret", "bounce", "arc"])
      for (let i = 0; i < 3; i++) r.upgrade(k);
    for (let i = 0; i < 60 * 45 && !r.over; i++) {
      r.tick(1 / 60);
      if (r.draft) r.choose("blitz");
    }
    assert.ok(r.over);
    assert.ok(r.t >= 30);
  }
});

import { settle } from "../src/game/missions.js";
function quietRun(tier = 1) {
  const r = new Run(() => {}, { tier });
  r.enemies = [];
  r.nextSpawn = r.nextStrike = r.nextBoss = r.nextCrate = Infinity;
  return r;
}
test("three-minute win pays the mission bonus, unlocks the next level, and freezes play", () => {
  const meta = { scrap: 9, best: 88 };
  const r = quietRun();
  advance(r, 179);
  assert.ok(!r.over);
  advance(r, 2);
  assert.ok(r.won && r.over);
  assert.equal(r.t, 180);
  settle(r, meta);
  assert.deepEqual(meta, { scrap: 59, best: 88, cleared: 1 });
});
test("an impact at the buzzer is a loss and quitting cannot unlock a mission", () => {
  const meta = { scrap: 0, best: 0 };
  const r = quietRun();
  r.t = 179.999;
  r.relief = true;
  r.p.health = 1;
  r.fire(r.p, 0, 2);
  r.tick(0.01);
  assert.ok(r.over && !r.won);
  settle(r, meta);
  settle(quietRun(), meta);
  assert.deepEqual(meta, { scrap: 1, best: 0 });
});
test("Endless keeps running past three minutes and records time separately", () => {
  const r = quietRun(0);
  advance(r, 181);
  assert.ok(!r.over);
  const meta = { scrap: 0, best: 95, cleared: 2 };
  settle(r, meta);
  assert.equal(Math.round(meta.best), 181);
  assert.equal(meta.cleared, 2);
});
test("a moving near miss gives temporary rapid fire, not immunity", () => {
  const r = quietRun();
  r.fire({ x: r.p.x - 0.1, z: 0.53 }, 0, 2);
  for (let i = 0; i < 15; i++) r.tick(1 / 120, { x: 0, z: -0.2 });
  assert.ok(r.boosted);
  r.damage(r.p, 1);
  assert.equal(r.p.health, 15);
  advance(r, 2);
  assert.ok(!r.boosted);
});
test("low health triggers a single last stand and reachable rescue", () => {
  const r = quietRun();
  r.damage(r.p, 14);
  assert.ok(r.boosted);
  const rescue = r.items.find((i) => i.kind === "rescue");
  assert.ok(rescue.x < 0);
  r.p.x = rescue.x;
  r.p.z = rescue.z;
  advance(r, 7);
  assert.equal(r.p.health, 9);
  r.damage(r.p, 7);
  assert.equal(r.items.length, 0);
  assert.ok(!r.boosted);
});
test("mission strikes stay marked and a turn escapes the blast", () => {
  const r = quietRun();
  r.nextStrike = 19;
  r.t = 19;
  r.tick(0.01);
  const x = r.strike.x;
  for (let i = 0; i < 120; i++) r.tick(1 / 120, { x: 1, z: 0 });
  assert.equal(r.strike.x, x);
  advance(r, 1);
  assert.equal(r.p.health, r.p.max);
  assert.equal(r.strike, null);
});

import { Turn, Mount, kick, delta, traverse } from "../src/game/motion.js";
import { tracks, prints } from "../src/game/tracks.js";
import { tank, headquartersMount, rotor } from "../src/game/models.js";

test("mounts turn two degrees across the seam and settle without overshooting", () => {
  const rad = Math.PI / 180;
  const turn = new Turn(179 * rad);
  let prev = turn.angle;
  for (let i = 0; i < 60; i++) {
    const a = turn.follow(-179 * rad, 1 / 60);
    assert.ok(a >= prev - 1e-12 && a <= 181 * rad + 1e-12);
    if (i === 0) assert.ok(a > prev && a < 180 * rad);
    prev = a;
  }
  assert.ok(Math.abs(delta(prev, -179 * rad)) < 1e-8);
});
test("damped turn is frame-rate independent at 30, 60 and 120 Hz", () => {
  const angles = [30, 60, 120].map((hz) => {
    const turn = new Turn();
    for (let i = 0; i < hz / 10; i++) turn.follow(2, 1 / hz);
    return turn.angle;
  });
  assert.ok(angles[0] > 1 && angles[0] < 2);
  assert.ok(Math.max(...angles) - Math.min(...angles) < 1e-10);
});
test("an abrupt retarget fires one visual burst, with recoil and recovery", () => {
  const m = new Mount();
  const unit = { a: 0, firedAt: 0, firedAngle: 0 };
  let flashes = 0,
    max = 0;
  for (let i = 1; i <= 60; i++) {
    unit.a = traverse(unit.a, 2.9, 1 / 60, 0.8);
    const angle = m.update(unit, i / 60, (a) => {
      assert.equal(a, unit.firedAngle);
      flashes++;
    });
    if (i === 1) assert.ok(angle > 0 && angle < 1);
    max = Math.max(max, m.recoil);
  }
  assert.equal(flashes, 1);
  assert.ok(max > 0.9 && m.recoil < 0.001);
  assert.equal(kick(0), 0);
});
test("both mounts articulate separately and tread impressions stay bounded", () => {
  const hull = tank(),
    hq = headquartersMount();
  assert.ok(hull.children[0].children[0].isMesh && hq.children[0].isMesh);
  assert.ok(rotor().geometry.attributes.position.count > 0);
  const belt = tracks(),
    before = belt.mesh.instanceMatrix.array.slice();
  belt.roll(1, 0.7);
  assert.notDeepEqual(belt.mesh.instanceMatrix.array, before);
  const scene = new Scene(),
    marks = prints(scene);
  for (let i = 0; i < 900; i++) marks.stamp({ x: i / 10, z: 1 }, 0);
  assert.equal(scene.children[0].count, 240);
  marks.reset();
  assert.equal(scene.children[0].count, 0);
});

test("tank and HQ shoot during a half turn, at the barrel angle, without redirecting shots", () => {
  const r = quietRun();
  r.spawn(0, 0);
  const target = r.enemies[0];
  target.x = -2;
  target.z = 0;
  r.base.cool = 0;
  const dt = 1 / 120;
  r.weapons(dt, {});
  const [shell, hq] = r.shots;
  assert.equal(shell.a, r.p.a);
  assert.equal(hq.a, r.base.a);
  assert.ok(shell.a > 0 && shell.a < 0.04 && hq.a < shell.a);
  for (let i = 1; i < 96; i++) r.weapons(dt, {});
  assert.ok(Math.abs(r.p.a - Math.PI) < 1e-8);
  assert.ok(Math.abs(r.base.a - (2 * Math.PI) / 3) < 1e-8);
  assert.equal(r.volleys, 2);
  assert.ok(Math.abs(r.shots[2].a - Math.PI / 2) < 0.05);
  for (let i = 96; i < 144; i++) r.weapons(dt, {});
  assert.ok(Math.abs(r.base.a - Math.PI) < 1e-8);
  assert.ok(shell.a < 0.04 && hq.a < 0.04);
  assert.ok(traverse(3.1, -3.1, dt, 0.8) > 3.1);
});
test("every projectile contact emits its own explosion at the point of impact", () => {
  const r = quietRun();
  const events = [];
  r.effect = (kind, q) => events.push([kind, q.x]);
  r.spawn(0, 1);
  const e = r.enemies[0];
  Object.assign(e, { x: 2, z: 0, health: 10 });
  r.fire(r.p, 0);
  r.projectiles(0.05);
  assert.equal(events.filter(([k]) => k === "shellImpact").length, 1);
  assert.ok(events[0][1] < 2);
  e.health = 1;
  r.fire(r.p, 0);
  r.projectiles(0.05);
  assert.deepEqual(
    events.filter(([k]) => k === "boom" || k === "shellImpact").map(([k]) => k),
    ["shellImpact", "shellImpact", "boom"],
  );
  r.fire(r.p, 0, 2);
  r.fire({ x: X - 0.01, z: 1, a: 0 }, 0);
  r.projectiles(0.01);
  assert.equal(events.filter(([k]) => k === "shellImpact").length, 3);
  assert.equal(events.at(-1)[0], "edge");
});

test("mouse destinations match the arena in both orientations, even during shake", () => {
  const camera = arenaCamera();
  for (const portrait of [false, true]) {
    camera.resize(portrait);
    const p = { x: 4.2, z: -2.1 };
    const screen = camera.project(p);
    camera.shake(0.07, 0.02);
    const goal = camera.ground(screen.x / 100, screen.y / 100);
    assert.ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 1e-6);
  }
});
test("cursor steering rounds HQ, reaches a stationary pointer and stops", () => {
  const r = quietRun();
  const goal = { x: -3, z: 0 };
  for (let i = 0; i < 240; i++) {
    r.tick(1 / 60, followCursor(r.p, goal));
    assert.ok(Math.hypot(r.p.x, r.p.z) >= 0.95 - 1e-6);
  }
  assert.ok(Math.hypot(r.p.x - goal.x, r.p.z - goal.z) < 0.04);
  assert.deepEqual(followCursor(r.p, goal), { x: 0, z: 0 });
});

test("cursor steering stays straight when the destination is before HQ", () => {
  const input = followCursor({ x: 4, z: 0 }, { x: 1.5, z: 0 });
  assert.deepEqual(input, { x: -1, z: 0 });
});

test("desktop drives only while left is held, touch still uses relative drag", () => {
  const root = new EventTarget();
  root.dataset = { mode: "playing" };
  root.closest = () => null;
  const captures = [];
  root.setPointerCapture = (id) => captures.push(id);
  const pad = controls(
    root,
    {
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 400,
      }),
    },
    arenaCamera(),
  );
  const read = () => pad.read({ x: 1.3, z: 0 });
  const idle = { x: 0, z: 0 };
  function send(type, props = {}) {
    root.dispatchEvent(
      Object.assign(new Event(type), {
        pointerType: "mouse",
        pointerId: 1,
        clientX: 750,
        clientY: 200,
        button: 0,
        buttons: 1,
        ...props,
      }),
    );
  }
  send("pointermove", { buttons: 0 });
  send("pointerdown", { button: 2, buttons: 2 });
  assert.deepEqual(read(), idle);
  assert.deepEqual(captures, []);
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
    send("pointerdown");
    assert.deepEqual(read(), { x: 1, z: 0 });
    send("pointermove", { clientY: 380 });
    assert.ok(read().z > 0);
    send(end, { clientX: 950, buttons: 0 });
    assert.deepEqual(read(), idle);
  }
  send("pointerdown");
  send("pointermove", { buttons: 2 });
  assert.deepEqual(read(), idle);
  send("pointerdown");
  pad.reset();
  send("pointermove");
  assert.deepEqual(read(), idle);
  send("pointerdown", { pointerType: "touch" });
  assert.deepEqual(read(), idle);
  send("pointermove", { pointerType: "touch", clientX: 680 });
  assert.deepEqual(read(), { x: -1, z: 0 });
  send("pointerup", { pointerType: "touch" });
  assert.deepEqual(read(), idle);
});
