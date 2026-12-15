import { arenaCamera } from "./camera";
import { wreckage } from "./wreck";
import * as T from "three";
import { Mount, Turn } from "./motion";
import { tracks, prints } from "./tracks";
import { shell, cloud, contact } from "./particles";
import { effects, glow } from "./effects";
import {
  rotor,
  tank,
  base,
  ground,
  desert,
  headquartersMount,
  supply,
} from "./models";

const flat = (geo, color) =>
  new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
function ring(r, w, c) {
  const m = flat(new T.RingGeometry(r, r + w, 48), c);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.017;
  return m;
}
export function view(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 2, 0.05, 60);
  const arenaView = arenaCamera(),
    ortho = arenaView.camera;
  const sun = new T.DirectionalLight(0xffedd0, 2.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.009;
  sun.shadow.radius = 2.1;
  sun.shadow.bias = -0.00015;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    bottom: -10,
    top: 10,
    near: 1,
    far: 38,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, new T.HemisphereLight(0xe0f4ff, 0xffb488, 1.68), ground());
  const menu = desert(true),
    arena = desert(false),
    hero = tank(),
    hq = base();

  const belts = tracks(),
    marks = prints(scene);
  hero.add(tracks().mesh);
  const rim = new T.DirectionalLight(0xc0faff, 1.3);
  rim.position.set(4, 4, -6);
  scene.add(rim);
  hero.position.set(1.45, 0, 0.12);
  const haze = new T.FogExp2(0xffbd89, 0.072);
  const halo = ring(0.438, 0.037, 0xfff4b6),
    shield = new T.Group();
  const dome = new T.Mesh(
    new T.SphereGeometry(0.66, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tint: { value: new T.Color(0x44ffff) }, pulse: { value: 1 } },
      vertexShader: `varying float edge;
      void main(){
        edge=1.0-abs((normalMatrix*normal).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform vec3 tint;uniform float pulse;varying float edge;
      void main(){gl_FragColor=vec4(tint,(.12+.88*pow(edge,1.65))*pulse);}`,
    }),
  );
  const timer = flat(
    new T.RingGeometry(0.665, 0.732, 100, 1, Math.PI / 2),
    0x60ffff,
  );
  timer.rotation.x = -Math.PI / 2;
  timer.position.y = 0.08;
  const track = ring(0.65, 0.096, 0x194451);
  shield.add(track, dome, timer);
  const tip = new T.Shape();
  tip.moveTo(0.14, 0);
  tip.lineTo(-0.075, 0.095);
  tip.lineTo(-0.023, 0);
  tip.lineTo(-0.075, -0.095);
  tip.closePath();
  const sight = flat(new T.ShapeGeometry(tip).rotateX(-Math.PI / 2), 0xffffff);
  sight.material.side = T.DoubleSide;
  const props = [];
  for (const [x, z] of [
    [-5, 1.6],
    [3.8, -2.4],
    [-3.7, -2],
    [5.4, 2.1],
    [-2.6, 2.65],
  ]) {
    const crate = new T.Group();
    const cube = flat(new T.BoxGeometry(0.32, 0.3, 0.32), 0x915133);
    cube.castShadow = true;
    crate.add(cube);
    for (const s of [-1, 1]) {
      const band = flat(new T.BoxGeometry(0.048, 0.32, 0.33), 0xc98d56);
      band.position.x = s * 0.11;
      crate.add(band);
    }
    crate.position.set(x, 0.15, z);
    crate.rotation.y = x;
    props.push(crate);
    arena.add(crate);
  }
  scene.add(menu, hero, arena, hq, halo, shield, sight);
  const playerModels = [0, 1, 2, 3].map((l) => tank(-1, l));
  const enemies = [0, 1, 2, 3].map((t) => {
    const m = tank(t);
    m.scale.setScalar([0.84, 1.09, 0.97, 1.13][t]);
    return m;
  });
  const white = new T.MeshBasicMaterial({ color: 0xffffff });
  const zone = ring(2.22, 0.038, 0x52ffdf),
    pulse = ring(1, 0.08, 0xfffadc);
  const barrel = headquartersMount();
  scene.add(zone, pulse, barrel);
  const gem = new T.Mesh(
    new T.OctahedronGeometry(0.151),
    new T.MeshStandardMaterial({
      color: 0x04efda,
      flatShading: true,
      emissive: 0x00574a,
      metalness: 0.33,
      roughness: 0.24,
    }),
  );
  const outline = flat(new T.OctahedronGeometry(0.171), 0x004554);
  outline.material.side = T.BackSide;
  const shine = glow(0x4efff4);
  shine.scale.setScalar(0.44);
  gem.add(outline, shine);
  const flame = cloud(0xff9616, 0.86, true);
  const gold = supply("gold"),
    chest = supply("chest"),
    rescue = supply("rescue");
  for (const m of [gold, chest, rescue]) {
    const aura = glow(
      m === gold ? 0xffce28 : m === chest ? 0xbb44ff : 0x36ff86,
    );
    aura.scale.setScalar(1.17);
    aura.position.y = -0.18;
    m.add(aura);
  }
  const blade = rotor();
  const shadow = contact(1.42);
  shadow.position.y = 0.006;
  hero.add(shadow.clone());
  hq.add(shadow.clone());
  hq.children[0].scale.setScalar(1.57);
  for (const model of [...playerModels, ...enemies]) model.add(shadow.clone());
  const items = { gold, chest, rescue, xp: gem };
  const friendly = shell(0x46faee, false),
    hostile = shell(0xff183d, true);
  const playerHalo = glow(0x67fff1);
  scene.add(playerHalo);
  let playerGun, baseGun, hull, travel, lastX, lastZ, lean, lift;
  const wreck = wreckage(scene);
  const fx = effects(scene),
    objects = new Map();
  let shake = 0,
    prevRun;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function burst(kind, point) {
    if (kind === "fire") return;
    if (kind === "xp") {
      fx.collect(point);
      return;
    }
    if (kind === "boom" && point !== prevRun?.base && !reduced) {
      fx.destroy(objects.get(point), point);
    }
    if (kind === "slam") {
      shake = 0.08;
      return;
    }
    if (kind === "collapse") {
      hq.visible = false;
      wreck.ignite();
      shake = 0.2;
    } else if (kind === "rupture") shake = 0.06;

    if (kind === "hit") {
      shake = 0.04;
      return;
    }
    fx.burst(kind, point);
  }
  function draw(run, time, dt) {
    const title = !run;
    if (prevRun !== run) {
      prevRun = run;
      marks.reset();
      if (run) {
        playerGun = new Mount();
        baseGun = new Mount();
        hull = new Turn(run.p.hull);
        travel = lean = lift = 0;
        lastX = run.p.x;
        lastZ = run.p.z;
      }
      fx.clear();
      wreck.reset();
      shake = 0;
      for (const m of props) m.visible = true;
      for (const m of objects.values()) scene.remove(m);
      objects.clear();
      menu.visible = hero.visible = title;
      arena.visible =
        hq.visible =
        halo.visible =
        shield.visible =
        sight.visible =
          !title;
      scene.fog = title ? haze : null;
      sun.position.set(-7, 12, title ? 6 : -5);
    }
    zone.visible = barrel.visible = !title && hq.visible;
    playerHalo.visible = false;
    pulse.visible = false;
    if (title) {
      hero.scale.setScalar(
        arenaView.portrait ? Math.min(2.25, camera.aspect * 4.2) : 2.65,
      );
      const center = arenaView.portrait ? 1.23 : 0;
      camera.position.set(center, 1.57, arenaView.portrait ? 6.75 : 4.47);
      camera.lookAt(center, arenaView.portrait ? 0.77 : 0.84, 0);
      hero.rotation.y = -2.5 + (reduced ? 0 : Math.sin(time * 0.55) * 0.085);
      hero.children[0].rotation.y = reduced ? 0 : Math.sin(time * 0.73) * 0.16;
      hero.position.y = reduced ? 0 : 0.009 * Math.sin(time * 2.8);
      renderer.render(scene, camera);
      return;
    }
    const p = run.p;
    const live = new Set();
    function place(unit, template, y) {
      live.add(unit);
      let obj = objects.get(unit);
      if (!obj || obj.userData.templateId !== template.id) {
        if (obj) scene.remove(obj);
        obj = template.clone();
        obj.userData.templateId = template.id;
        objects.set(unit, obj);
        scene.add(obj);
      }
      obj.position.set(unit.x, y, unit.z);
      obj.rotation.y = -unit.a || 0;
      return obj;
    }
    halo.visible = sight.visible = p.health > 0;
    shield.visible = !p.respawn && p.shield > 0;
    if (p.health > 0) {
      const body = place(p, playerModels[p.level], 0);
      const heading = hull.follow(p.hull, dt, 24);
      const distance = Math.hypot(p.x - lastX, p.z - lastZ);
      lastX = p.x;
      lastZ = p.z;
      travel += distance;
      if (belts.mesh.parent !== body) body.add(belts.mesh);
      if (!reduced && (distance || Math.abs(hull.velocity) > 0.001)) {
        belts.roll(travel, heading);
        if (distance > 0 && marks.stamp(p, heading))
          fx.trail(p.x, p.z, heading);
      }
      const turn = playerGun.update(p, run.t, (a) =>
        fx.burst("fire", { x: p.x, z: p.z, a }),
      );
      const guard = baseGun.update(run.base, run.t, (a) =>
        fx.burst("hqFire", { x: 0, z: 0, a }),
      );
      const damping = 1 - Math.exp(-dt * 13);
      lean +=
        ((p.health && run.moving
          ? Math.tanh(hull.velocity * 0.11) * 0.135
          : 0) -
          lean) *
        damping;
      lift +=
        ((run.moving ? 0.014 * Math.sin(travel * 28) : 0) - lift) * damping;
      body.rotation.order = "YXZ";
      body.rotation.y = -heading;
      body.position.y = reduced ? 0 : lift;
      body.rotation.x = reduced ? 0 : lean;
      body.rotation.z = reduced
        ? 0
        : lift * 1.4 - 0.055 * playerGun.recoil * Math.cos(turn - heading);
      const turret = body.children[0];
      turret.rotation.y = heading - turn;
      turret.children[0].position.x = -0.117 * playerGun.recoil;
      barrel.rotation.y = -guard;
      barrel.children[0].position.x = -0.135 * baseGun.recoil;
      playerHalo.visible = run.boosted;
      playerHalo.position.set(p.x, 0.2, p.z);
      playerHalo.scale.setScalar(1.42 + 0.12 * Math.sin(run.t * 12));

      zone.material.color.setHex(run.charged ? 0x29ffdb : 0xffedaa);
      if (run.t - run.pulse < 0.44) {
        pulse.visible = true;
        pulse.scale.setScalar((run.t - run.pulse) * (run.won ? 18 : 5));
      }
      for (const f of run.trails)
        place(f, flame, 0.16).scale.setScalar(
          (0.74 + 0.15 * Math.sin(17 * run.t + f.x * 9)) *
            Math.min(1, f.end - run.t),
        );
      for (const f of run.saws) place(f, blade, 0.42).rotation.y = run.t * 13;
      sight.material.color.setHex(run.charged ? 0xffb621 : 0xffffff);
      halo.position.set(p.x, 0.02, p.z);
      shield.position.copy(halo.position);
      if (shield.visible) {
        const urgent = p.shield <= 1;
        const pulse =
          urgent && !reduced ? 0.67 + 0.33 * Math.cos(run.t * 4 * Math.PI) : 1;
        timer.geometry.setDrawRange(
          0,
          6 * Math.ceil((100 * p.shield) / p.shieldDuration),
        );
        timer.material.color
          .setHex(urgent ? 0xffb338 : 0x60ffff)
          .multiplyScalar(pulse);
        dome.material.uniforms.tint.value.copy(timer.material.color);
        dome.material.uniforms.pulse.value = pulse;
      }
      sight.position.set(
        p.x + Math.cos(turn) * 0.97,
        0.39,
        p.z + Math.sin(turn) * 0.97,
      );
      sight.rotation.y = -turn;
      sight.scale.setScalar(1 - 0.34 * playerGun.recoil);
    }
    for (const e of run.enemies) {
      const template = enemies[e.boss ? 3 : e.type];
      const body = place(e, template, 0);
      if (e.boss) body.scale.setScalar(1.65);
      body.material =
        body.children[0].material =
        body.children[0].children[0].material =
          e.flash ? white : template.material;
      e.flash = false;
    }
    for (const b of run.shots) {
      const age = run.t - b.born;
      const mesh = place(
        b,
        b.type < 0 ? friendly : hostile,
        b.fromHQ ? 0.76 : 0.425,
      );
      if (b.type < 0) {
        // Let the visible trail clear the barrel while collision checks cover close hits.
        const offset = b.seen.length
          ? 0
          : (b.fromHQ ? 0.82 : 0.72) * Math.max(0, 1 - age / 0.2) ** 2;
        mesh.position.x += offset * Math.cos(b.a);
        mesh.position.z += offset * Math.sin(b.a);
        mesh.scale.x = Math.min(1, 0.25 + age * 6);
      }
    }
    for (const i of run.items) {
      const phase = run.t * 3 + (i.born || 0);
      const obj = place(
        i,
        items[i.kind],
        0.32 + 0.065 * Math.sin(phase) + (i.pull ? 0.12 : 0),
      );
      obj.rotation.y = phase * 0.65;
      if (i.kind === "xp") {
        obj.rotation.z = 0.26 * Math.sin(phase);
        obj.scale.setScalar(
          i.pull ? 1.2 : Math.min(1.35, 1 + 0.09 * (i.value - 1)),
        );
      }
    }
    for (const [unit, obj] of objects)
      if (!live.has(unit)) {
        scene.remove(obj);
        objects.delete(unit);
      }
    for (const m of props) {
      if (!m.visible) continue;
      const { x, z } = m.position;
      if (
        (!p.respawn && Math.hypot(p.x - x, p.z - z) < 0.47) ||
        run.enemies.some((o) => Math.hypot(o.x - x, o.z - z) < 0.47) ||
        run.shots.some((o) => Math.hypot(o.x - x, o.z - z) < 0.21)
      ) {
        m.visible = false;
        burst("impact", { x, z });
      }
    }
    fx.update(dt);
    wreck.update(dt, reduced);
    shake = reduced ? 0 : Math.max(0, shake - dt * 0.55);
    arenaView.shake(shake * Math.sin(time * 120), shake * Math.cos(time * 155));

    renderer.render(scene, ortho);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    arenaView.resize(h > w);
    camera.aspect = w / h;
    if (h > w)
      camera.fov = Math.min(
        62,
        (2 * Math.atan((0.21 * h) / w) * 180) / Math.PI,
      );
    else camera.fov = 39;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(w, h, false);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  return { burst, draw, arenaView };
}
