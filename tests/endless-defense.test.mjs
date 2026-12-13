import test from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/game/simulation.js";
function advance(run, seconds, fire = false) {
  for (let i = 0; i < seconds * 120; i++)
    run.tick(1 / 120, { drive: 0, turn: 0, fire });
}
test("opening enemies use the original level clock", () => {
  const run = new Run();
  for (const e of run.enemies) assert.ok(e.cool >= 11 && e.cool <= 20);
  advance(run, 8);
  assert.equal(run.shots.length, 0);
  assert.equal(run.base.health, 200);
  run.t = 30;
  run.spawn(0, 0, 0);
  assert.equal(run.enemies.at(-1).cool, 0);
});
test("a direct hit scores once, with a cooldown", () => {
  const run = new Run();
  advance(run, 0.6, true);
  assert.equal(run.score, 1);
  assert.equal(run.shots.length, 0);
});
test("drops every 20 seconds with guaranteed upgrades every minute", () => {
  const drops = [];
  const run = new Run((kind, item) => {
    if (kind === "drop") drops.push(item.type);
  });
  run.spawns = [];
  run.enemies = [];
  advance(run, 121);
  assert.equal(drops.length, 6);
  assert.deepEqual(
    drops.filter((_, i) => i % 3 === 2),
    [0, 0],
  );
});
test("upgrade spreads, healing, armor, repair and shield", () => {
  const run = new Run();
  for (const n of [1, 2, 3, 5]) {
    run.shots = [];
    run.p.cool = 0;
    advance(run, 1 / 120, true);
    assert.equal(run.shots.length, n);
    if (n !== 5) run.collect(0);
  }
  run.p.shield = 0;
  run.damage(run.p, 3);
  assert.equal(run.p.health, 23);
  run.collect(2);
  run.damage(run.p, 10, true);
  assert.equal(run.p.slow, 0);
  assert.equal(run.p.health, 23);
  run.damage(run.base, 30);
  run.collect(1);
  assert.equal(run.base.health, 195);
});
test("a spare life respawns a basic tank, then final loss ends play", () => {
  const run = new Run();
  run.collect(3);
  run.collect(0);
  run.p.shield = 0;
  run.damage(run.p, 100);
  advance(run, 2.1);
  assert.equal(run.p.level, 0);
  assert.equal(run.lives, 1);
  run.p.shield = 0;
  run.damage(run.p, 100);
  assert.equal(run.over, "Last tank lost");
});
test("HQ loss freezes time, and a new run resets the field", () => {
  const run = new Run();
  run.damage(run.base, 200);
  advance(run, 1);
  assert.equal(run.t, 0);
  assert.equal(run.over, "HQ destroyed");
  assert.equal(new Run().base.health, 200);
});
test("quick taps survive frame boundaries and queue one shot through reload", () => {
  const fires = [];
  const run = new Run((kind) => {
    if (kind === "fire") fires.push(run.t);
  });
  run.queueFire();
  advance(run, 0.95);
  run.queueFire();
  run.queueFire();
  advance(run, 0.04);
  assert.equal(fires.length, 1);
  advance(run, 1.2);
  assert.equal(fires.length, 2);
  assert.ok(fires[1] - fires[0] >= 1 - 1e-9);
});
test("holding fire repeats without queuing a shot after release", () => {
  let shots = 0;
  const run = new Run((kind) => {
    if (kind === "fire") shots++;
  });
  advance(run, 2.2, true);
  advance(run, 1.1);
  assert.equal(shots, 3);
});
test("armored hits emit impacts at contact, then a separate kill blast", () => {
  const effects = [];
  const run = new Run((kind, point) => effects.push([kind, point.x]));
  run.enemies[1].health = 2;
  advance(run, 1.5, true);
  assert.deepEqual(
    effects.map(([k]) => k),
    ["fire", "impact", "fire", "impact", "boom"],
  );
  assert.ok(effects[3][1] < effects[4][1]);
});
test("enemy shots burst against shields, HQ and the edge", () => {
  const events = [];
  const run = new Run((k) => events.push(k));
  run.shots = [1.3, 0.4, 6.79].map((x) => ({ x, z: 0, a: 0, type: 0 }));
  advance(run, 1 / 120);
  assert.equal(events.filter((k) => k === "impact").length, 3);
  assert.equal(run.p.health, 14);
  assert.equal(run.base.health, 198);
});

import { mobileControls, steer } from "../src/game/touch.js";
function padFixture() {
  const button = () => ({
    style: { setProperty() {} },
    firstElementChild: { style: {} },
    setPointerCapture() {},
    setAttribute() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  });
  const stick = button(),
    fire = button(),
    hint = {};
  const press = { pointerId: 2, type: "pointerdown", preventDefault() {} };
  const up = { pointerId: 2, type: "pointerup" };
  const run = new Run();
  let locks = 0;
  const pad = mobileControls(
    stick,
    fire,
    hint,
    () => run.queueFire(),
    () => locks++,
  );
  return { stick, fire, press, up, pad, run, locks: () => locks };
}
test("steering has a dead zone, aim-only range and shortest turn across 180 degrees", () => {
  assert.deepEqual(steer(0.01, 0.01, 0), { turn: 0, drive: 0 });
  assert.deepEqual(steer(0, -0.25, 0), { turn: -1, drive: 0 });
  assert.equal(steer(-1, -0.01, Math.PI - 0.05).turn > 0, true);
  assert.equal(steer(-1, 0, 0).drive, 0);
});
test("simultaneous drag and fire, lock through release, tap to stop", () => {
  const { stick, fire, press, up, pad, run, locks } = padFixture();
  stick.onpointerdown({ ...press, pointerId: 1, clientX: 90, clientY: 50 });
  const before = performance.now();
  fire.onpointerdown(press);
  const after = performance.now();
  assert.deepEqual(pad.read(before + 2999, 0), {
    fire: true,
    movement: { turn: 0, drive: 1 },
  });
  assert.equal(locks(), 0);
  pad.read(after + 3000, 0);
  fire.onpointerup(up);
  assert.equal(locks(), 1);
  assert.equal(fire.textContent, "AUTO");
  assert.equal(pad.read(after + 8000, 0).fire, true);
  assert.equal(pad.read(after + 8000, 0).movement.drive, 1);
  advance(run, 2.25, pad.read(after + 8000, 0).fire);
  run.p.queued = false;
  fire.onpointerdown(press);
  assert.equal(run.p.queued, false);
  assert.equal(pad.read(after + 8100, 0).fire, false);
  stick.onpointercancel({ pointerId: 1 });
  assert.equal(pad.read(after + 8100, 0).movement, null);
});
test("short presses, cancelled holds and reset leave auto-fire off", () => {
  const { fire, press, up, pad, run, locks } = padFixture();
  fire.onpointerdown(press);
  fire.onpointerup(up);
  assert.ok(run.p.queued);
  assert.equal(pad.read(performance.now() + 5000, 0).fire, false);
  fire.onpointerdown(press);
  fire.onpointercancel({ ...up, type: "pointercancel" });
  assert.equal(pad.read(performance.now() + 5000, 0).fire, false);
  assert.equal(locks(), 0);
  fire.onpointerdown(press);
  pad.read(performance.now() + 3001, 0);
  pad.reset();
  assert.equal(pad.read(performance.now() + 5000, 0).fire, false);
});
test("all pickups identify their effect, shield lasts ten seconds and does not reset on hits", () => {
  const collected = [];
  const run = new Run((kind, point, type) => {
    if (kind === "pickup") collected.push(type);
  });
  run.enemies = [];
  run.spawns = [];
  for (const i of [0, 1, 2, 3]) run.collect(i);
  assert.deepEqual(collected, [0, 1, 2, 3]);
  assert.equal(run.p.shieldDuration, 10);
  advance(run, 7.1);
  assert.ok(run.p.shield < 3 && run.p.shield > 2.8);
  run.damage(run.p, 3);
  assert.equal(run.p.health, 18);
  advance(run, 3);
  assert.equal(run.p.shield, 0);
  run.damage(run.p, 3);
  assert.equal(run.p.health, 15);
});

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
test("screen directions match joystick driving after rotation during a run", () => {
  const view = arenaCamera(),
    run = new Run();
  run.enemies = [];
  run.spawns = [];
  run.p.x = 3;
  run.p.z = 1.5;
  for (const tall of [false, true, false]) {
    view.resize(tall);
    for (const [x, y] of [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ]) {
      for (let n = 0; n < 240; n++)
        run.tick(1 / 120, steer(0.25 * x, 0.25 * y, view.heading(run.p.a)));
      const start = view.project(run.p);
      for (let n = 0; n < 10; n++)
        run.tick(1 / 120, steer(x, y, view.heading(run.p.a)));
      const end = view.project(run.p);
      assert.ok((end.x - start.x) * x + (end.y - start.y) * y > 0);
    }
  }
  assert.ok(run.t > 24);
});
