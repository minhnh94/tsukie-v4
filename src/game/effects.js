import * as T from "three";

const tau = Math.PI * 2;
const solid = (geometry, color) =>
  new T.Mesh(geometry, new T.MeshBasicMaterial({ color }));
const disc = (radius, width, color) => {
  const m = solid(new T.RingGeometry(radius - width, radius, 48), color);
  m.rotation.x = -Math.PI / 2;
  return m;
};
function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const ramp = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  ramp.addColorStop(0, "#fff");
  ramp.addColorStop(0.4, "#ffffff88");
  ramp.addColorStop(1, "#ffffff00");
  g.fillStyle = ramp;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
const glowMap = glowTexture();
function glow(color) {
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

// Raised enamel badges. The silhouettes are geometry, independent of system fonts.
function symbol(type) {
  const path = new T.Shape();
  if (type === 3) {
    path.moveTo(0, -1);
    path.bezierCurveTo(-2, 0, -0.68, 1.56, 0, 0.55);
    path.bezierCurveTo(0.68, 1.56, 2, 0, 0, -1);
  } else {
    const points = [
      Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 0.47 : 1;
        return [
          Math.sin((i * Math.PI) / 5) * r,
          Math.cos((i * Math.PI) / 5) * r,
        ];
      }),
      [
        [-0.33, 1],
        [0.33, 1],
        [0.33, 0.33],
        [1, 0.33],
        [1, -0.33],
        [0.33, -0.33],
        [0.33, -1],
        [-0.33, -1],
        [-0.33, -0.33],
        [-1, -0.33],
        [-1, 0.33],
        [-0.33, 0.33],
      ],
      [
        [0, 1],
        [0.8, 0],
        [0, -1],
        [-0.8, 0],
      ],
    ][type];
    points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  }
  path.closePath();
  return new T.ExtrudeGeometry(path, {
    depth: 0.16,
    bevelSegments: 1,
    bevelThickness: 0.05,
    bevelSize: 0.04,
  });
}
export const colors = [0xffd42e, 0x43ff9a, 0x45eaff, 0xff4264];
export function pickups() {
  return colors.map((color, type) => {
    const badge = new T.Group();
    const light = glow(color);
    light.scale.setScalar(1.22);
    const body = solid(new T.CylinderGeometry(0.348, 0.31, 0.12, 12), 0x172136);
    body.castShadow = true;
    const rim = disc(0.343, 0.038, color);
    rim.position.y = 0.063;
    const mark = solid(symbol(type), color);
    mark.rotation.x = -Math.PI / 2;
    mark.scale.setScalar(type === 1 ? 0.213 : 0.253);
    mark.position.y = 0.075;
    badge.add(light, body, rim, mark);
    return badge;
  });
}

export function effects(scene) {
  const ball = new T.IcosahedronGeometry(1, 1);
  const fire = [0xff4511, 0xff8b0a, 0xffdb3c, 0xffffd6].map((c) =>
    solid(ball, c),
  );
  const smoke = [0x483745, 0x68505a, 0x98736b].map((c) => solid(ball, c));
  const flash = glow(0xff9933);
  const wave = disc(1, 0.046, 0xffefa7);
  const shard = solid(new T.BoxGeometry(0.12, 0.085, 0.19), 0x292632);
  const streak = solid(new T.BoxGeometry(0.032, 0.028, 0.28), 0xfff699);
  const active = [];
  function emit(model, x, y, z, duration, animate) {
    const mesh = model.clone();
    mesh.position.set(x, y, z);
    scene.add(mesh);
    active.push({ mesh, duration, age: 0, animate });
    animate(mesh, 0, 0);
  }
  const rewards = colors.map((color) => ({
    ring: disc(1, 0.055, color),
    shine: glow(color),
    gem: solid(new T.OctahedronGeometry(1), color),
  }));
  function collect({ x, z }, type) {
    const { ring, shine, gem } = rewards[type];
    emit(ring, x, 0.12, z, 0.58, (m, t) =>
      m.scale.setScalar(0.38 + 0.79 * Math.sqrt(t)),
    );
    emit(shine, x, 0.74, z, 0.52, (m, t) => m.scale.setScalar(2 * (1 - t)));
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18;
      emit(gem, x, 0.4, z, 0.61 + Math.random() * 0.38, (m, t) => {
        const radius = (0.58 + 0.54 * t) * (i % 2 ? 0.75 : 1);
        m.position.set(
          x + Math.cos(a + t) * radius,
          0.38 + t * 1.7,
          z + Math.sin(a + t) * radius,
        );
        m.rotation.y = t * 6;
        m.scale.set(0.062, 0.14, 0.08).multiplyScalar(1 - t * t);
      });
    }
  }
  function burst(kind, point) {
    const collapse = kind === "collapse";
    const big = kind === "boom" || collapse;
    const muzzle = kind === "fire" || kind === "enemyFire";
    const offset = muzzle ? 0.7 : 0;
    const x = point.x + (offset ? Math.cos(point.a) * offset : 0);
    const z = point.z + (offset ? Math.sin(point.a) * offset : 0);
    const size = collapse
      ? 2.25
      : big
        ? 1
        : muzzle
          ? 0.31
          : kind === "rupture"
            ? 0.8
            : 0.46;
    const y = big ? 0.5 : 0.63;
    const duration = collapse
      ? 0.74
      : big
        ? 0.52
        : muzzle
          ? 0.15
          : kind === "rupture"
            ? 0.38
            : 0.24;
    emit(flash, x, y, z, duration, (m, t) =>
      m.scale.setScalar(size * 3.5 * (1 - t)),
    );
    if (!muzzle)
      emit(wave, x, 0.08, z, duration, (m, t) => {
        m.scale.setScalar(size * (0.18 + 1.2 * (1 - (1 - t) ** 3)));
        m.visible = t < 0.82;
      });
    // Expand overlapping lobes, cooling from a white core to an orange rim.
    for (let i = 0; i < (big ? 10 : 4); i++) {
      const a = i * 2.4,
        radius = i === 0 ? 0 : size * (0.25 + Math.random() * 0.3);
      const width = size * (i === 0 ? 0.5 : 0.22 + Math.random() * 0.19);
      emit(
        fire[3],
        x,
        y,
        z,
        duration * (0.73 + Math.random() * 0.42),
        (m, t) => {
          const r = radius * Math.sqrt(t);
          m.position.set(
            x + Math.sin(a) * r,
            y + (i === 0 ? 0.18 : 0) + t * 0.24,
            z + Math.cos(a) * r,
          );
          m.scale.setScalar(width * Math.sin(Math.PI * t ** 0.65));
          m.material =
            fire[
              Math.max(0, 3 - Math.floor(t * 4 + (i === 0 ? 0 : 1)))
            ].material;
        },
      );
    }
    for (let i = 0; i < (big ? 22 : 8); i++) {
      const a = Math.random() * tau;
      const distance = size * (0.6 + Math.random() * 0.96);
      const debris = big && i % 3 === 0;
      emit(
        debris ? shard : streak,
        x,
        y,
        z,
        debris ? 0.6 + Math.random() * 0.32 : duration * (0.55 + Math.random()),
        (m, t, age) => {
          const r = distance * (1 - (1 - t) ** 2);
          m.position.set(
            x + Math.sin(a) * r,
            Math.max(0.06, y + age * 2.8 - 5.8 * age ** 2),
            z + Math.cos(a) * r,
          );
          m.rotation.set(
            debris ? t * 11 : 0,
            a + (debris ? t * 8 : 0),
            debris ? t * 7 : 0,
          );
          m.scale.setScalar((debris ? 1 : size + 0.36) * (1 - t ** 3));
        },
      );
    }
    if (!big) return;
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4;
      emit(smoke[i % 3], x, 0.21, z, 1.05 + Math.random() * 0.62, (m, t) => {
        const r = size * (0.11 + 0.61 * t);
        m.position.set(
          x + r * Math.cos(a) + 0.36 * t,
          0.18 + t * 1.18,
          z + r * Math.sin(a),
        );
        m.scale.setScalar(0.32 * size * Math.sin(Math.PI * t) ** 0.7);
        m.rotation.y = a + t * 2;
      });
    }
  }
  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const e = active[i];
      e.age += dt;
      if (e.age >= e.duration) {
        scene.remove(e.mesh);
        active.splice(i, 1);
      } else e.animate(e.mesh, e.age / e.duration, e.age);
    }
  }
  return { burst, collect, update, clear: () => update(Infinity) };
}
