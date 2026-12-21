import { arenaCamera } from "./camera";
import { wreckage } from "./wreck";
import { atmospheres } from "./missions.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Mount, Turn } from "./motion";
import { tracks, prints } from "./tracks";
import { shell, contact, contactTexture } from "./particles";
import { effects } from "./effects";
import {
  rotor,
  tank,
  base,
  crate,
  ground,
  desert,
  headquartersMount,
  supply,
} from "./models";

const flat = (geo, color) =>
  new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
function ring(r, w, c, segs = 32) {
  const m = flat(new T.RingGeometry(r, r + w, segs), c);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.017;
  return m;
}
function buildGemGeometry() {
  const inner = new T.OctahedronGeometry(0.151).toNonIndexed();
  inner.deleteAttribute("uv");
  const ic = new T.Color(0x04efda);
  const iColors = new Float32Array(inner.attributes.position.count * 3);
  for (let i = 0; i < iColors.length; i += 3) ic.toArray(iColors, i);
  inner.setAttribute("color", new T.BufferAttribute(iColors, 3));

  const outer = new T.OctahedronGeometry(0.174).toNonIndexed();
  outer.deleteAttribute("uv");
  // Flip triangle winding so BackSide silhouette draws in the same FrontSide call.
  const pos = outer.attributes.position;
  for (let i = 0; i < pos.count; i += 3) {
    const x1 = pos.getX(i + 1),
      y1 = pos.getY(i + 1),
      z1 = pos.getZ(i + 1);
    pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    pos.setXYZ(i + 2, x1, y1, z1);
  }
  outer.computeVertexNormals();
  const oc = new T.Color(0x004554);
  const oColors = new Float32Array(outer.attributes.position.count * 3);
  for (let i = 0; i < oColors.length; i += 3) oc.toArray(oColors, i);
  outer.setAttribute("color", new T.BufferAttribute(oColors, 3));

  return mergeGeometries([inner, outer]);
}

const CACTI = [
  [-6.8, 2, 0.68],
  [6.95, -1, 0.51],
  [3.86, 3.45, 0.83],
  [-4.5, -3.37, 0.77],
];
const CRATE_POSITIONS = [
  [-5, 1.6],
  [3.8, -2.4],
  [-3.7, -2],
  [5.4, 2.1],
  [-2.6, 2.65],
];

export function view(canvas) {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    depth: true,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: false });
  const titleBg = new T.Color(0xffa871),
    arenaBg = new T.Color(0xee9254);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 2, 0.05, 60);
  scene.background = titleBg;
  const arenaView = arenaCamera(),
    ortho = arenaView.camera;

  const sun = new T.DirectionalLight(0xffedd0, 2.65);
  const hemi = new T.HemisphereLight(0xe0f4ff, 0xffb488, 1.5);
  scene.add(sun, hemi, ground());
  const targetBg = new T.Color(0xee9254);
  const targetSun = new T.Color(0xffedd0);
  const targetGround = new T.Color(0xffb488);
  const stormTint = new T.Color(0xd99b52);
  const rim = new T.DirectionalLight(0xc0faff, 1.3);
  rim.position.set(4, 4, -6);
  scene.add(rim);

  const menu = desert(true),
    arena = desert(false),
    hero = tank(),
    hq = base();
  const belts = tracks(),
    marks = prints(scene);
  hero.add(tracks().mesh);
  const heroShadow = contact(1.52);
  heroShadow.position.set(0.14, 0.006, 0.1);
  hero.add(heroShadow);
  hero.position.set(1.45, 0, 0.12);

  const haze = new T.FogExp2(0xffbd89, 0.072);
  const halo = ring(0.438, 0.037, 0xfff4b6),
    shield = new T.Group();
  const dome = new T.Mesh(
    new T.SphereGeometry(0.66, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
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
    new T.RingGeometry(0.665, 0.732, 64, 1, Math.PI / 2),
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

  scene.add(menu, hero, arena, hq, halo, shield, sight);

  const playerModels = [0, 1, 2, 3].map((l) => {
    const m = tank(-1, l, { low: true });
    m.visible = false;
    scene.add(m);
    return m;
  });
  let activePlayerLevel = -1;

  const ENEMY_TYPES = [0, 1, 2, 3, 5, 6, 7];
  const ENEMY_SCALES = [0.84, 1.09, 0.97, 1.13, 1.04, 0.78, 1.18];
  const enemyTemplates = ENEMY_TYPES.map((t, i) => {
    const m = tank(t, 0, { low: true, merged: true });
    m.scale.setScalar(ENEMY_SCALES[i]);
    return m;
  });
  const enemySlot = (e) => (e.boss ? 3 : e.type >= 5 ? e.type - 1 : e.type);

  const oneColor = new T.Color(1, 1, 1);
  const flashColor = new T.Color(6, 6, 6);
  const MAX_ENEMIES = 64;
  const enemyInst = enemyTemplates.map((tpl) => {
    const inst = new T.InstancedMesh(tpl.geometry, tpl.material, MAX_ENEMIES);
    inst.frustumCulled = false;
    inst.setColorAt(0, oneColor);
    inst.count = 0;
    scene.add(inst);
    return inst;
  });

  const MAX_SHADOWS = 160;
  const shadowInst = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: contactTexture(),
      transparent: true,
      depthWrite: false,
    }),
    MAX_SHADOWS,
  );
  shadowInst.frustumCulled = false;
  shadowInst.renderOrder = 1;
  shadowInst.count = 0;
  scene.add(shadowInst);

  const crateProto = crate();
  const crateInst = new T.InstancedMesh(
    crateProto.geometry,
    crateProto.material,
    CRATE_POSITIONS.length,
  );
  crateInst.frustumCulled = false;
  crateInst.count = 0;
  scene.add(crateInst);
  const props = CRATE_POSITIONS.map(([x, z]) => ({ x, z, visible: true }));

  const MAX_SHOTS = 128;
  const friendlyProto = shell(0x46faee, false),
    hostileProto = shell(0xff183d, true);
  const friendlyInst = new T.InstancedMesh(
    friendlyProto.geometry,
    friendlyProto.material,
    MAX_SHOTS,
  );
  const hostileInst = new T.InstancedMesh(
    hostileProto.geometry,
    hostileProto.material,
    MAX_SHOTS,
  );
  for (const s of [friendlyInst, hostileInst]) {
    s.frustumCulled = false;
    s.renderOrder = 3;
    s.count = 0;
    scene.add(s);
  }

  const MAX_GEMS = 160;
  const gemInst = new T.InstancedMesh(
    buildGemGeometry(),
    new T.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      emissive: 0x004038,
    }),
    MAX_GEMS,
  );
  gemInst.frustumCulled = false;
  gemInst.count = 0;
  scene.add(gemInst);

  const bladeProto = rotor();
  const sawInst = new T.InstancedMesh(
    bladeProto.geometry,
    bladeProto.material,
    8,
  );
  sawInst.frustumCulled = false;
  sawInst.count = 0;
  scene.add(sawInst);

  const zone = ring(2.22, 0.038, 0x52ffdf),
    pulse = ring(1, 0.08, 0xfffadc);
  const barrel = headquartersMount();
  scene.add(zone, pulse, barrel);

  const supplyTemplates = {
    gold: supply("gold"),
    chest: supply("chest"),
    rescue: supply("rescue"),
  };
  const supplyAuraColor = {
    gold: 0xffce28,
    chest: 0xbb44ff,
    rescue: 0x36ff86,
  };
  const supplyObjects = new Map(),
    supplyPools = new Map();

  let playerGun, baseGun, hull, travel, lastX, lastZ, lean, lift;
  const wreck = wreckage(scene);
  const fx = effects(scene, ortho);
  let shake = 0,
    prevRun,
    tankBlown = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const _pos = new T.Vector3();
  const _scale = new T.Vector3();
  const _quat = new T.Quaternion();
  const _euler = new T.Euler();
  const _mat = new T.Matrix4();
  const _yAxis = new T.Vector3(0, 1, 0);

  function releaseSupply(obj) {
    obj.visible = false;
    const key = obj.userData.kind;
    let bucket = supplyPools.get(key);
    if (!bucket) {
      bucket = [];
      supplyPools.set(key, bucket);
    }
    bucket.push(obj);
  }

  function setGameplayCountsZero() {
    for (const inst of enemyInst) inst.count = 0;
    shadowInst.count = 0;
    crateInst.count = 0;
    friendlyInst.count = 0;
    hostileInst.count = 0;
    gemInst.count = 0;
    sawInst.count = 0;
    for (const m of playerModels) m.visible = false;
    activePlayerLevel = -1;
  }

  function warmup() {
    const holder = new T.Group();
    for (const s of [
      supplyTemplates.gold,
      supplyTemplates.chest,
      supplyTemplates.rescue,
      ...fx.warmup,
    ]) {
      const copy = s.clone();
      copy.visible = true;
      holder.add(copy);
    }
    _mat.identity();
    const instList = [
      ...enemyInst,
      shadowInst,
      crateInst,
      friendlyInst,
      hostileInst,
      gemInst,
      sawInst,
      marks.mesh,
    ];
    for (const inst of instList) {
      inst.setMatrixAt(0, _mat);
      inst.instanceMatrix.needsUpdate = true;
      inst.count = 1;
    }
    playerModels[0].visible = true;
    fx.setWarmup(true);
    arena.visible =
      hq.visible =
      halo.visible =
      shield.visible =
      sight.visible =
      zone.visible =
      pulse.visible =
      barrel.visible =
        true;
    menu.visible = hero.visible = false;
    scene.fog = null;
    scene.background = arenaBg;
    sun.position.set(-7, 12, -5);
    scene.add(holder);
    renderer.render(scene, ortho);
    scene.remove(holder);

    fx.setWarmup(false);
    setGameplayCountsZero();
    marks.reset();
    arena.visible =
      hq.visible =
      halo.visible =
      shield.visible =
      sight.visible =
      zone.visible =
      pulse.visible =
      barrel.visible =
        false;
    menu.visible = hero.visible = true;
    scene.fog = haze;
    scene.background = titleBg;
    sun.position.set(-7, 12, 6);
    renderer.render(scene, camera);
  }

  function burst(kind, point) {
    if (kind === "fire") return;
    if (kind === "xp") {
      fx.collect(point);
      return;
    }
    if (kind === "tankBoom") {
      tankBlown = true;
      if (activePlayerLevel >= 0) {
        const pm = playerModels[activePlayerLevel];
        pm.visible = false;
        if (!reduced) fx.destroy(pm, point, 1.12);
        activePlayerLevel = -1;
      }
      sawInst.count = 0;
      shake = 0.22;
      fx.burst("collapse", point);
      return;
    }
    if (kind === "strike") {
      shake = 0.16;
      fx.burst("boom", point);
      return;
    }
    if (kind === "laser") {
      shake = 0.14;
      return;
    }
    if (kind === "boom" && point !== prevRun?.base && !reduced) {
      if (point === prevRun?.p) {
        const pm = playerModels[prevRun.p.level];
        fx.destroy(pm, point, 1);
      } else if (point.type != null) {
        const tpl = enemyTemplates[enemySlot(point)];
        fx.destroy(tpl, point, point.boss ? 1.65 : tpl.scale.x);
      }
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
      tankBlown = false;
      for (const m of props) m.visible = true;
      for (const m of supplyObjects.values()) releaseSupply(m);
      supplyObjects.clear();
      setGameplayCountsZero();
      menu.visible = hero.visible = title;
      arena.visible =
        hq.visible =
        halo.visible =
        shield.visible =
        sight.visible =
          !title;
      scene.background = title ? titleBg : arenaBg;
      scene.fog = title ? haze : null;
      sun.position.set(-7, 12, title ? 6 : -5);
    }
    zone.visible = barrel.visible = !title && hq.visible;
    pulse.visible = false;
    if (title) {
      sun.color.setHex(0xffedd0);
      hemi.groundColor.setHex(0xffb488);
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

    fx.beginFrame();
    const atm = atmospheres[run.threatLevel] || atmospheres[1];
    targetBg.setHex(atm.bg);
    targetSun.setHex(atm.sun);
    targetGround.setHex(atm.ground);
    if (run.wind) {
      targetBg.lerp(stormTint, 0.35);
      targetSun.lerp(stormTint, 0.25);
    }
    const blend = Math.min(1, dt * 1.8 || 1);
    scene.background.lerp(targetBg, blend);
    sun.color.lerp(targetSun, blend);
    hemi.groundColor.lerp(targetGround, blend);
    const p = run.p;
    let shadowN = 0;
    function pushShadow(x, z, sx, sz = sx, ry = 0) {
      if (shadowN >= MAX_SHADOWS) return;
      _pos.set(x, 0.006, z);
      if (ry) _quat.setFromAxisAngle(_yAxis, ry);
      else _quat.identity();
      _scale.set(sx, 1, sz);
      _mat.compose(_pos, _quat, _scale);
      shadowInst.setMatrixAt(shadowN++, _mat);
    }

    // Static arena shadows (HQ + cacti)
    if (hq.visible) pushShadow(0.24, 0.18, 2.25);
    for (const [cx, cz, ch] of CACTI)
      pushShadow(cx + ch * 0.28, cz + ch * 0.2, ch * 0.85, ch * 0.42, -0.62);

    // Destructible crates (single InstancedMesh)
    let crateN = 0;
    for (const m of props) {
      if (!m.visible) continue;
      if (
        (!p.respawn && Math.hypot(p.x - m.x, p.z - m.z) < 0.47) ||
        run.enemies.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 0.47) ||
        run.shots.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 0.21)
      ) {
        m.visible = false;
        burst("impact", m);
        continue;
      }
      _pos.set(m.x, 0.15, m.z);
      _quat.setFromAxisAngle(_yAxis, m.x);
      _scale.set(1, 1, 1);
      _mat.compose(_pos, _quat, _scale);
      crateInst.setMatrixAt(crateN++, _mat);
      pushShadow(m.x + 0.11, m.z + 0.08, 0.72);
    }
    crateInst.count = crateN;
    if (crateN) crateInst.instanceMatrix.needsUpdate = true;

    // Player tank
    const tankAlive = p.health > 0;
    const tankVisible = tankAlive || !tankBlown;
    halo.visible = sight.visible = tankAlive;
    shield.visible = tankAlive && !p.respawn && p.shield > 0;
    if (tankVisible) {
      if (activePlayerLevel !== p.level) {
        if (activePlayerLevel >= 0) playerModels[activePlayerLevel].visible = false;
        activePlayerLevel = p.level;
        playerModels[activePlayerLevel].visible = true;
      }
      const body = playerModels[activePlayerLevel];
      if (!tankAlive) {
        // Shudder violently during pre-explosion chain ruptures
        const jitter = reduced ? 0 : 0.055;
        body.position.set(
          p.x + Math.sin(time * 95) * jitter,
          0.02 + Math.abs(Math.cos(time * 70)) * jitter,
          p.z + Math.cos(time * 83) * jitter,
        );
        pushShadow(p.x + 0.15, p.z + 0.11, 1.46);
      } else {
      body.position.set(p.x, 0, p.z);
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
      pushShadow(p.x + 0.15, p.z + 0.11, 1.46);

      if (run.boosted) {
        const hs = 1.42 + 0.12 * Math.sin(run.t * 12);
        fx.pushGlow(p.x, 0.2, p.z, hs, hs, 0x67fff1, 1);
      }
      zone.material.color.setHex(run.charged ? 0x29ffdb : 0xffedaa);
      if (run.t - run.pulse < 0.44) {
        pulse.visible = true;
        pulse.scale.setScalar((run.t - run.pulse) * (run.won ? 18 : 5));
      }
      for (const f of run.trails) {
        const s =
          (0.74 + 0.15 * Math.sin(17 * run.t + f.x * 9)) *
          Math.min(1, f.end - run.t);
        fx.pushCloud(f.x, 0.16, f.z, s, s, 0xff9616);
      }
      let sawN = 0;
      for (const f of run.saws) {
        if (sawN >= 8) break;
        _pos.set(f.x, 0.42, f.z);
        _quat.setFromAxisAngle(_yAxis, run.t * 13);
        _scale.set(1, 1, 1);
        _mat.compose(_pos, _quat, _scale);
        sawInst.setMatrixAt(sawN++, _mat);
      }
      sawInst.count = sawN;
      if (sawN) sawInst.instanceMatrix.needsUpdate = true;

      sight.material.color.setHex(run.charged ? 0xffb621 : 0xffffff);
      halo.position.set(p.x, 0.02, p.z);
      shield.position.copy(halo.position);
      if (shield.visible) {
        const urgent = p.shield <= 1;
        const pVal =
          urgent && !reduced ? 0.67 + 0.33 * Math.cos(run.t * 4 * Math.PI) : 1;
        timer.geometry.setDrawRange(
          0,
          6 * Math.ceil((64 * p.shield) / p.shieldDuration),
        );
        timer.material.color
          .setHex(urgent ? 0xffb338 : 0x60ffff)
          .multiplyScalar(pVal);
        dome.material.uniforms.tint.value.copy(timer.material.color);
        dome.material.uniforms.pulse.value = pVal;
      }
      sight.position.set(
        p.x + Math.cos(turn) * 0.97,
        0.39,
        p.z + Math.sin(turn) * 0.97,
      );
      sight.rotation.y = -turn;
      sight.scale.setScalar(1 - 0.34 * playerGun.recoil);
      }
    } else if (activePlayerLevel >= 0) {
      playerModels[activePlayerLevel].visible = false;
      activePlayerLevel = -1;
      sawInst.count = 0;
    }

    // All enemies batched into InstancedMeshes
    const eCounts = new Array(enemyInst.length).fill(0);
    for (const e of run.enemies) {
      const idx = enemySlot(e);
      const n = eCounts[idx];
      if (n >= MAX_ENEMIES) continue;
      const inst = enemyInst[idx];
      const s = e.boss ? 1.65 : enemyTemplates[idx].scale.x;
      _pos.set(e.x, 0, e.z);
      _quat.setFromAxisAngle(_yAxis, -e.a || 0);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);
      inst.setMatrixAt(n, _mat);
      inst.setColorAt(n, e.flash ? flashColor : oneColor);
      e.flash = false;
      eCounts[idx] = n + 1;
      pushShadow(e.x + 0.15 * s, e.z + 0.11 * s, 1.46 * s);
    }
    for (let t = 0; t < enemyInst.length; t++) {
      enemyInst[t].count = eCounts[t];
      if (eCounts[t]) {
        enemyInst[t].instanceMatrix.needsUpdate = true;
        enemyInst[t].instanceColor.needsUpdate = true;
      }
    }

    shadowInst.count = shadowN;
    if (shadowN) shadowInst.instanceMatrix.needsUpdate = true;

    // All projectiles batched into 2 InstancedMeshes
    let fN = 0,
      hN = 0;
    for (const b of run.shots) {
      const age = run.t - b.born;
      let sx = 1,
        x = b.x,
        z = b.z;
      if (b.type < 0) {
        const offset = b.seen.length
          ? 0
          : (b.fromHQ ? 0.82 : 0.72) * Math.max(0, 1 - age / 0.2) ** 2;
        x += offset * Math.cos(b.a);
        z += offset * Math.sin(b.a);
        sx = Math.min(1, 0.25 + age * 6);
        if (fN < MAX_SHOTS) {
          _pos.set(x, b.fromHQ ? 0.76 : 0.425, z);
          _quat.setFromAxisAngle(_yAxis, -b.a || 0);
          _scale.set(sx, 1, 1);
          _mat.compose(_pos, _quat, _scale);
          friendlyInst.setMatrixAt(fN++, _mat);
        }
      } else if (hN < MAX_SHOTS) {
        _pos.set(x, 0.425, z);
        _quat.setFromAxisAngle(_yAxis, -b.a || 0);
        _scale.set(1, 1, 1);
        _mat.compose(_pos, _quat, _scale);
        hostileInst.setMatrixAt(hN++, _mat);
      }
    }
    friendlyInst.count = fN;
    if (fN) friendlyInst.instanceMatrix.needsUpdate = true;
    hostileInst.count = hN;
    if (hN) hostileInst.instanceMatrix.needsUpdate = true;

    // XP gems in 1 InstancedMesh; rare supply crates pooled
    let gemN = 0;
    const liveSupplies = new Set();
    for (const i of run.items) {
      const phase = run.t * 3 + (i.born || 0);
      const y = 0.32 + 0.065 * Math.sin(phase) + (i.pull ? 0.12 : 0);
      if (i.kind === "xp") {
        if (gemN < MAX_GEMS) {
          const s = i.pull ? 1.2 : Math.min(1.35, 1 + 0.09 * (i.value - 1));
          _pos.set(i.x, y, i.z);
          _euler.set(0, phase * 0.65, 0.26 * Math.sin(phase));
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat.compose(_pos, _quat, _scale);
          gemInst.setMatrixAt(gemN++, _mat);
        }
      } else {
        liveSupplies.add(i);
        let obj = supplyObjects.get(i);
        if (!obj) {
          const bucket = supplyPools.get(i.kind);
          obj = bucket?.pop();
          if (!obj) {
            obj = supplyTemplates[i.kind].clone();
            obj.userData.kind = i.kind;
            scene.add(obj);
          } else {
            obj.visible = true;
          }
          supplyObjects.set(i, obj);
        }
        obj.position.set(i.x, y, i.z);
        obj.rotation.set(0, phase * 0.65, 0);
        fx.pushGlow(i.x, y - 0.18, i.z, 1.17, 1.17, supplyAuraColor[i.kind], 1);
      }
    }
    gemInst.count = gemN;
    if (gemN) gemInst.instanceMatrix.needsUpdate = true;
    for (const [unit, obj] of supplyObjects)
      if (!liveSupplies.has(unit)) {
        releaseSupply(obj);
        supplyObjects.delete(unit);
      }

    fx.update(dt);
    fx.flush();
    wreck.update(dt, reduced);
    shake = reduced ? 0 : Math.max(0, shake - dt * 0.55);
    arenaView.shake(shake * Math.sin(time * 120), shake * Math.cos(time * 155));

    renderer.render(scene, ortho);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    arenaView.resize(w, h);
    camera.aspect = w / h;
    if (h > w)
      camera.fov = Math.min(
        62,
        (2 * Math.atan((0.21 * h) / w) * 180) / Math.PI,
      );
    else camera.fov = 39;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
  }
  resize();
  warmup();
  new ResizeObserver(resize).observe(canvas);
  return { burst, draw, arenaView };
}
