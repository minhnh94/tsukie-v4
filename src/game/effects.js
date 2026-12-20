import { cloudTexture } from "./particles";
import * as T from "three";

const tau = Math.PI * 2;
const FIRE_COLORS = [0xff4613, 0xff8125, 0xffc659, 0xfffee5];
const SMOKE_COLORS = [0x50454c, 0x776363, 0x413745];
const DUST_COLOR = 0xffd595;
const EMBER_COLOR = 0xff6600;
const SPARK_COLOR = 0x47ffeb;
const FLASH_COLOR = 0xff9933;
const SHARD_COLOR = 0x292632;
const STREAK_COLOR = 0xfff699;

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  const ramp = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  ramp.addColorStop(0, "#fff");
  ramp.addColorStop(0.4, "#ffffff88");
  ramp.addColorStop(1, "#ffffff00");
  g.fillStyle = ramp;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}

const glowMap = glowTexture();
export function glow(color) {
  return new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
}

// Batched instanced particle system: 4 GPU draw calls total regardless of particle count.
export function effects(scene, camera) {
  const MAX_GLOW = 128;
  const MAX_CLOUD = 128;
  const MAX_BOX = 128;
  const MAX_WAVE = 32;

  const quadGeo = new T.PlaneGeometry(1, 1);
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const waveGeo = new T.RingGeometry(0.94, 1, 24).rotateX(-Math.PI / 2);

  const initColor = new T.Color(1, 1, 1);
  function makeInst(geo, mat, max, renderOrder = 0) {
    const mesh = new T.InstancedMesh(geo, mat, max);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.setColorAt(0, initColor);
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }

  const glowInst = makeInst(
    quadGeo,
    new T.MeshBasicMaterial({
      map: glowMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    MAX_GLOW,
    5,
  );
  const cloudInst = makeInst(
    quadGeo,
    new T.MeshBasicMaterial({
      map: cloudTexture(true),
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
    MAX_CLOUD,
    4,
  );
  const boxInst = makeInst(
    boxGeo,
    new T.MeshBasicMaterial({ color: 0xffffff }),
    MAX_BOX,
    0,
  );
  const waveInst = makeInst(
    waveGeo,
    new T.MeshBasicMaterial({ color: 0xffefa7 }),
    MAX_WAVE,
    0,
  );
  const ash = new T.MeshLambertMaterial({ color: 0x3c2e35 });
  const ashWarmup = new T.Mesh(boxGeo, ash);

  const active = [];
  const wrecks = [];
  const wreckPools = new Map();

  const _pos = new T.Vector3();
  const _scale = new T.Vector3();
  const _quat = new T.Quaternion();
  const _spin = new T.Quaternion();
  const _euler = new T.Euler();
  const _mat = new T.Matrix4();
  const _color = new T.Color();
  const _zAxis = new T.Vector3(0, 0, 1);

  let glowN = 0,
    cloudN = 0,
    boxN = 0,
    waveN = 0;

  function pushGlow(x, y, z, sx, sy, hex, intensity = 1) {
    if (glowN >= MAX_GLOW || sx <= 0.002) return;
    _pos.set(x, y, z);
    _scale.set(sx, sy, 1);
    _mat.compose(_pos, camera.quaternion, _scale);
    glowInst.setMatrixAt(glowN, _mat);
    _color.setHex(hex).multiplyScalar(intensity);
    glowInst.setColorAt(glowN, _color);
    glowN++;
  }

  function pushCloud(x, y, z, sx, sy, hex, spin = 0) {
    if (cloudN >= MAX_CLOUD || sx <= 0.002) return;
    _pos.set(x, y, z);
    _scale.set(sx, sy, 1);
    if (spin) {
      _spin.setFromAxisAngle(_zAxis, spin);
      _quat.copy(camera.quaternion).multiply(_spin);
      _mat.compose(_pos, _quat, _scale);
    } else {
      _mat.compose(_pos, camera.quaternion, _scale);
    }
    cloudInst.setMatrixAt(cloudN, _mat);
    _color.setHex(hex);
    cloudInst.setColorAt(cloudN, _color);
    cloudN++;
  }

  function pushBox(x, y, z, rx, ry, rz, sx, sy, sz, hex) {
    if (boxN >= MAX_BOX || sx <= 0.001) return;
    _pos.set(x, y, z);
    _euler.set(rx, ry, rz);
    _quat.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _mat.compose(_pos, _quat, _scale);
    boxInst.setMatrixAt(boxN, _mat);
    _color.setHex(hex);
    boxInst.setColorAt(boxN, _color);
    boxN++;
  }

  function pushWave(x, y, z, s) {
    if (waveN >= MAX_WAVE || s <= 0.002) return;
    _pos.set(x, y, z);
    _quat.identity();
    _scale.set(s, 1, s);
    _mat.compose(_pos, _quat, _scale);
    waveInst.setMatrixAt(waveN, _mat);
    waveN++;
  }

  function add(duration, fn, soft = false) {
    if (soft && active.length >= 96) return;
    if (active.length >= 140) return;
    active.push({ duration, age: 0, fn });
  }

  function trail(x, z, a) {
    const side = Math.random() < 0.5 ? -0.25 : 0.25;
    const px = x - 0.34 * Math.cos(a) - side * Math.sin(a),
      pz = z - 0.34 * Math.sin(a) + side * Math.cos(a);
    const ca = Math.cos(a),
      sa = Math.sin(a);
    add(
      0.4,
      (t) => {
        const s = 0.48 * Math.sin(Math.PI * t) ** 0.65;
        pushCloud(px - 0.22 * t * ca, 0.1 + 0.19 * t, pz - 0.22 * t * sa + side * t * 0.7, s, s, DUST_COLOR);
      },
      true,
    );
  }

  function collect(p) {
    const px = p.x,
      pz = p.z;
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3,
        ca = Math.cos(a),
        sa = Math.sin(a);
      add(
        0.26,
        (t) => {
          const s = 0.26 * (1 - t);
          pushGlow(px + 0.5 * t * ca, 0.55 + t * 0.4, pz + 0.5 * t * sa, s, s, SPARK_COLOR, 1 - t);
        },
        true,
      );
    }
  }

  function destroy(template, unit, scaleScalar = 1) {
    if (!template) return;
    const { x, z } = unit;
    const life = unit.boss ? 2.4 : 1.25;
    const key = template.id;
    let bucket = wreckPools.get(key);
    if (!bucket) {
      bucket = [];
      wreckPools.set(key, bucket);
    }
    let body = bucket.pop();
    if (!body) {
      body = template.clone(false);
      body.material = ash;
      scene.add(body);
    } else {
      body.visible = true;
    }
    body.position.set(x, 0, z);
    body.rotation.set(0, -unit.a || 0, 0);
    body.scale.setScalar(scaleScalar);
    wrecks.push({ mesh: body, key, baseScale: scaleScalar, duration: life, age: 0 });

    add(life, (t, age) => {
      const s = (0.72 + 0.18 * Math.sin(age * 28)) * (1 - t);
      pushGlow(x, 0.32, z, s, s, EMBER_COLOR, 1 - t);
    });
    for (let i = 0; i < 2; i++) {
      const idx = i;
      add(
        life * 0.8,
        (t, age) => {
          const u = (age * 2.6 + idx / 2) % 1;
          const k = (1 - u) * (1 - t);
          pushCloud(
            x + 0.12 * Math.sin(idx * 4 + age * 5),
            0.32 + 0.38 * u,
            z + 0.15 * Math.cos(idx * 4),
            0.32 * k,
            0.6 * k,
            FIRE_COLORS[idx],
          );
        },
        true,
      );
    }
  }

  function shellImpact({ x, z, a, fromHQ }, edge) {
    const y = fromHQ ? 0.78 : 0.6;
    const size = edge ? 0.42 : 0.85;
    add(0.16, (t) => {
      const s = size * 1.55 * (1 - t);
      pushGlow(x, y, z, s, s, FLASH_COLOR, 1 - t);
    });
    add(0.22, (t) => {
      if (t < 0.85) pushWave(x, y, z, size * (0.12 + 0.68 * (1 - (1 - t) ** 3)));
    });
    add(0.28, (t) => {
      const s = size * (0.35 + Math.sin(Math.PI * t ** 0.65)) * (1 - t ** 3);
      pushCloud(x, y + t * 0.22, z, s, s, FIRE_COLORS[3 - Math.floor(4 * t)]);
    });
    for (let i = 0; i < (edge ? 1 : 3); i++) {
      const angle = a + Math.PI + Math.sin(i * 2.4) * 1.52;
      const ca = Math.cos(angle),
        sa = Math.sin(angle);
      const ry = Math.PI / 2 - angle;
      add(
        0.22 + 0.03 * i,
        (t) => {
          const r = size * (0.14 + 0.96 * (1 - (1 - t) ** 2));
          const k = (1 - t * t) * size;
          pushBox(x + r * ca, y + 0.29 * Math.sin(t * Math.PI), z + r * sa, 0, ry, 0, 0.032 * k, 0.028 * k, 0.28 * k, STREAK_COLOR);
        },
        true,
      );
    }
    if (!edge)
      add(
        0.5,
        (t) => {
          const s = size * 0.72 * Math.sin(Math.PI * t);
          pushCloud(x + 0.24 * t, y + 0.5 * t, z, s, s, SMOKE_COLORS[1]);
        },
        true,
      );
  }

  function burst(kind, point) {
    if (kind === "shellImpact" || kind === "edge")
      return shellImpact(point, kind === "edge");
    const collapse = kind === "collapse";
    const big = kind === "boom" || collapse;
    const muzzle = kind === "fire" || kind === "enemyFire" || kind === "hqFire";
    const offset = muzzle ? (kind === "hqFire" ? 0.82 : 0.72) : 0;
    const x = point.x + (offset ? Math.cos(point.a) * offset : 0);
    const z = point.z + (offset ? Math.sin(point.a) * offset : 0);
    const size = collapse
      ? 2.1
      : big
        ? 0.95
        : muzzle
          ? 0.3
          : kind === "rupture"
            ? 0.78
            : 0.44;
    const y = kind === "hqFire" ? 0.76 : big ? 0.5 : 0.43;
    const duration = collapse
      ? 0.72
      : big
        ? 0.38
        : muzzle
          ? 0.14
          : kind === "rupture"
            ? 0.36
            : 0.22;
    add(duration, (t) => {
      const s = size * 2.3 * (1 - t);
      pushGlow(x, y, z, s, s, FLASH_COLOR, 1 - t);
    });
    if (!muzzle)
      add(duration, (t) => {
        if (t < 0.82) pushWave(x, 0.08, z, size * (0.18 + 1.2 * (1 - (1 - t) ** 3)));
      });
    for (let i = 0; i < (big ? 3 : 1); i++) {
      const a = i * 2.4,
        sa = Math.sin(a),
        ca = Math.cos(a),
        radius = i === 0 ? 0 : size * (0.25 + Math.random() * 0.28),
        width = size * (i === 0 ? 0.5 : 0.22 + Math.random() * 0.17),
        isCore = i === 0;
      add(
        duration * (0.75 + Math.random() * 0.38),
        (t) => {
          const r = radius * Math.sqrt(t);
          const s = 2.3 * width * Math.sin(Math.PI * t ** 0.65);
          const cIdx = Math.max(0, 3 - Math.floor(t * 4 + (isCore ? 0 : 1)));
          pushCloud(x + sa * r, y + (isCore ? 0.18 : 0) + t * 0.24, z + ca * r, s, s, FIRE_COLORS[cIdx]);
        },
        !isCore,
      );
    }
    for (let i = 0; i < (big ? 6 : 2); i++) {
      const a = Math.random() * tau,
        sa = Math.sin(a),
        ca = Math.cos(a),
        distance = size * (0.6 + Math.random() * 0.92),
        debris = big && i % 2 === 0;
      add(
        debris ? 0.55 + Math.random() * 0.28 : duration * (0.55 + Math.random()),
        (t, age) => {
          const r = distance * (1 - (1 - t) ** 2);
          const k = (debris ? 1 : size + 0.36) * (1 - t ** 3);
          pushBox(
            x + sa * r,
            Math.max(0.06, y + age * 2.8 - 5.8 * age ** 2),
            z + ca * r,
            debris ? t * 11 : 0,
            a + (debris ? t * 8 : 0),
            debris ? t * 7 : 0,
            (debris ? 0.12 : 0.032) * k,
            (debris ? 0.085 : 0.028) * k,
            (debris ? 0.19 : 0.28) * k,
            debris ? SHARD_COLOR : STREAK_COLOR,
          );
        },
        true,
      );
    }
    if (!big) return;
    for (let i = 0; i < 2; i++) {
      const a = i * 2.4,
        ca = Math.cos(a),
        sa = Math.sin(a),
        col = SMOKE_COLORS[i % 3];
      add(
        0.9 + Math.random() * 0.45,
        (t) => {
          const r = size * (0.11 + 0.55 * t);
          const s = 0.76 * size * Math.sin(Math.PI * t) ** 0.7;
          pushCloud(x + r * ca + 0.32 * t, 0.18 + t * 1.05, z + r * sa, s, s, col, a + t * 2);
        },
        true,
      );
    }
  }

  function beginFrame() {
    glowN = cloudN = boxN = waveN = 0;
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const e = active[i];
      e.age += dt;
      if (e.age >= e.duration) {
        const tail = active.pop();
        if (i < active.length) active[i] = tail;
      } else {
        e.fn(e.age / e.duration, e.age);
      }
    }
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const w = wrecks[i];
      w.age += dt;
      if (w.age >= w.duration) {
        w.mesh.visible = false;
        wreckPools.get(w.key).push(w.mesh);
        const tail = wrecks.pop();
        if (i < wrecks.length) wrecks[i] = tail;
      } else {
        const t = w.age / w.duration;
        const hop = Math.min(1, w.age / 0.45);
        w.mesh.position.y = 0.85 * hop * (1 - hop) - 0.18 * t;
        w.mesh.rotation.z = -0.22 * hop;
        w.mesh.scale.setScalar(w.baseScale * (1 - t ** 5));
      }
    }
  }

  function flush() {
    glowInst.count = glowN;
    if (glowN) {
      glowInst.instanceMatrix.needsUpdate = true;
      glowInst.instanceColor.needsUpdate = true;
    }
    cloudInst.count = cloudN;
    if (cloudN) {
      cloudInst.instanceMatrix.needsUpdate = true;
      cloudInst.instanceColor.needsUpdate = true;
    }
    boxInst.count = boxN;
    if (boxN) {
      boxInst.instanceMatrix.needsUpdate = true;
      boxInst.instanceColor.needsUpdate = true;
    }
    waveInst.count = waveN;
    if (waveN) waveInst.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    active.length = 0;
    for (const w of wrecks) {
      w.mesh.visible = false;
      wreckPools.get(w.key).push(w.mesh);
    }
    wrecks.length = 0;
    beginFrame();
    flush();
  }

  function setWarmup(on) {
    if (on) {
      beginFrame();
      pushGlow(0, 0.5, 0, 0.2, 0.2, FLASH_COLOR, 1);
      pushCloud(0, 0.5, 0, 0.2, 0.2, FIRE_COLORS[0], 0);
      pushBox(0, 0.5, 0, 0, 0, 0, 0.1, 0.1, 0.1, SHARD_COLOR);
      pushWave(0, 0.1, 0, 0.5);
      flush();
    } else {
      beginFrame();
      flush();
    }
  }

  return {
    trail,
    collect,
    destroy,
    burst,
    beginFrame,
    pushGlow,
    pushCloud,
    update,
    flush,
    clear,
    setWarmup,
    warmup: [ashWarmup],
  };
}
