import { arenaCamera } from "./camera";
import { wreckage } from "./wreck";
import * as T from "three";
import { effects, pickups as makePickups } from "./effects";
import { tank, base, ground, desert } from "./models";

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
  const sun = new T.DirectionalLight(0xffebcc, 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    bottom: -10,
    top: 10,
    near: 1,
    far: 38,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, new T.HemisphereLight(0xfff8ee, 0xffb19d, 1.78), ground());
  const menu = desert(true),
    arena = desert(false),
    hero = tank(),
    hq = base();
  hero.scale.setScalar(2.65);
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
  const sight = flat(new T.BoxGeometry(0.47, 0.009, 0.026), 0xffffff);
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
  const pickups = makePickups();
  const bullets = [0x93ffff, 0xff3421, 0, 0x9c32ff, 0xff5900].map((c) => {
    const b = flat(new T.BoxGeometry(0.24, 0.075, 0.088), c);
    const core = flat(new T.BoxGeometry(0.126, 0.086, 0.053), 0xfffccc);
    core.position.x = 0.043;
    const trail = flat(new T.ConeGeometry(0.055, 0.58, 6), c);
    trail.rotation.z = Math.PI / 2;
    trail.position.x = -0.39;
    Object.assign(trail.material, {
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const glow = flat(new T.SphereGeometry(0.16, 8, 5), c);
    Object.assign(glow.material, {
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    b.add(core, trail, glow);
    return b;
  });
  const wreck = wreckage(scene);
  const fx = effects(scene),
    objects = new Map();
  let shake = 0,
    prevRun;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function burst(kind, point) {
    if (kind === "collapse") {
      hq.visible = false;
      wreck.ignite();
      shake = 0.2;
    } else if (kind === "rupture") shake = 0.06;
    else if (kind === "boom") shake = 0.09;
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
    if (title) {
      const center = arenaView.portrait ? 1.32 : 0;
      camera.position.set(center, 1.57, arenaView.portrait ? 6.75 : 4.47);
      camera.lookAt(center, 0.84, 0);
      hero.rotation.y = -2.5 + (reduced ? 0 : Math.sin(time * 0.55) * 0.085);
      renderer.render(scene, camera);
      return;
    }
    const p = run.p;
    const live = new Set();
    function place(unit, template, y) {
      live.add(unit);
      let obj = objects.get(unit);
      if (obj?.geometry !== template.geometry || !obj) {
        if (obj) scene.remove(obj);
        obj = template.clone();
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
      place(p, playerModels[p.level], 0);
      sight.material.color.setHex(p.queued ? 0xffb621 : 0xffffff);
      halo.position.set(p.x, 0.02, p.z);
      shield.position.copy(halo.position);
      if (shield.visible) {
        const urgent = p.shieldDuration === 10 && p.shield <= 3;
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
        p.x + Math.cos(p.a) * 0.97,
        0.39,
        p.z + Math.sin(p.a) * 0.97,
      );
      sight.rotation.y = -p.a;
      sight.scale.x = Math.max(0.05, 1 - Math.max(0, p.cool));
    }
    for (const e of run.enemies) if (e.health > 0) place(e, enemies[e.type], 0);
    for (const b of run.shots) place(b, bullets[b.type + 1], 0.25);
    for (const i of run.items) {
      const badge = place(
        i,
        pickups[i.type],
        0.72 + 0.09 * Math.sin(run.t * 4),
      );
      badge.rotation.y = arenaView.heading(0);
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
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  return { burst, draw, collect: fx.collect, arenaView };
}
