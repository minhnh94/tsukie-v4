import { cloud } from "./particles";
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

export function effects(scene) {
  const fire = [0xff4613, 0xff8125, 0xffc659, 0xfffee5].map((c) =>
    cloud(c, 0.95, true),
  );
  const smoke = [0x50454c, 0x776363, 0x413745].map((c) => cloud(c, 0.52));
  const dust = cloud(0xffd595, 0.4);
  const ember = glow(0xff6600);
  const spark = glow(0x47ffeb);
  const ash = new T.MeshStandardMaterial({ color: 0x3c2e35, roughness: 0.94 });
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
  function trail(x, z, a) {
    const side = Math.random() < 0.5 ? -0.25 : 0.25;
    const px = x - 0.34 * Math.cos(a) - side * Math.sin(a),
      pz = z - 0.34 * Math.sin(a) + side * Math.cos(a);
    emit(dust, px, 0.08, pz, 0.48, (m, t) => {
      m.position.set(
        px - 0.22 * t * Math.cos(a),
        0.1 + 0.19 * t,
        pz - 0.22 * t * Math.sin(a) + side * t * 0.7,
      );
      m.scale.setScalar(0.56 * Math.sin(Math.PI * t) ** 0.65);
    });
  }
  function collect(p) {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      emit(spark, p.x, 0.5, p.z, 0.28, (m, t) => {
        m.position.set(
          p.x + 0.5 * t * Math.cos(a),
          0.55 + t * 0.4,
          p.z + 0.5 * t * Math.sin(a),
        );
        m.scale.setScalar(0.27 * (1 - t));
      });
    }
  }
  function destroy(model, unit) {
    if (!model) return;
    const { x, z } = unit;
    const a = unit.a + 2.4;
    const life = unit.boss ? 3.4 : 1.65;
    const body = model.clone(false);
    body.material = ash;
    body.castShadow = false;
    const turret = model.children[0].clone();
    turret.scale.copy(model.scale);
    turret.traverse((m) => {
      m.material = ash;
      m.castShadow = false;
    });
    emit(body, x, 0, z, life, (m, t) => {
      m.position.y = -0.05 - 0.22 * t;
      m.rotation.z = -0.12;
      m.scale.copy(model.scale).multiplyScalar(1 - t ** 5);
    });
    emit(turret, x, 0, z, life, (m, t, age) => {
      const flight = Math.min(1, age / 0.66);
      const d = flight * 0.91;
      m.position.set(
        x + d * Math.cos(a),
        4.6 * flight * (1 - flight) - 0.19 * flight,
        z + d * Math.sin(a),
      );
      m.rotation.set(5.9 * flight, 3.6 * flight - unit.a, 6.7 * flight);
      m.scale.copy(model.scale).multiplyScalar(1 - t ** 4);
    });
    emit(ember, x, 0.32, z, life, (m, t, age) =>
      m.scale.setScalar((0.86 + 0.2 * Math.sin(age * 28)) * (1 - t)),
    );
    for (let i = 0; i < 3; i++)
      emit(fire[i], x, 0.37, z, life * 0.8, (m, t, age) => {
        const u = (age * 2.6 + i / 3) % 1;
        m.position.set(
          x + 0.12 * Math.sin(i * 4 + age * 5),
          0.32 + 0.38 * u,
          z + 0.15 * Math.cos(i * 4),
        );
        m.scale.set(0.34, 0.65, 0.34).multiplyScalar((1 - u) * (1 - t));
      });
  }
  function shellImpact({ x, z, a, fromHQ }, edge) {
    const y = fromHQ ? 0.78 : 0.6;
    const size = edge ? 0.42 : 0.89;
    emit(flash, x, y, z, 0.17, (m, t) =>
      m.scale.setScalar(size * 2.25 * (1 - t)),
    );
    emit(wave, x, y, z, 0.24, (m, t) => {
      m.scale.setScalar(size * (0.12 + 0.68 * (1 - (1 - t) ** 3)));
      m.visible = t < 0.85;
    });
    emit(fire[3], x, y, z, 0.32, (m, t) => {
      m.position.y = y + t * 0.25;
      m.scale.setScalar(
        size * (0.35 + Math.sin(Math.PI * t ** 0.65)) * (1 - t ** 3),
      );
      m.material = fire[3 - Math.floor(4 * t)].material;
    });
    for (let i = 0; i < (edge ? 2 : 6); i++) {
      const angle = a + Math.PI + Math.sin(i * 2.4) * 1.52;
      emit(streak, x, y, z, 0.24 + 0.03 * i, (m, t) => {
        const r = size * (0.14 + 0.96 * (1 - (1 - t) ** 2));
        m.position.set(
          x + r * Math.cos(angle),
          y + 0.29 * Math.sin(t * Math.PI),
          z + r * Math.sin(angle),
        );
        m.rotation.y = Math.PI / 2 - angle;
        m.scale.setScalar((1 - t * t) * size);
      });
    }
    emit(smoke[1], x, y, z, 0.62, (m, t) => {
      m.position.set(x + 0.26 * t, y + 0.55 * t, z);
      m.scale.setScalar(size * 0.85 * Math.sin(Math.PI * t));
    });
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
      ? 2.25
      : big
        ? 1
        : muzzle
          ? 0.31
          : kind === "rupture"
            ? 0.8
            : 0.46;
    const y = kind === "hqFire" ? 0.76 : big ? 0.5 : 0.43;
    const duration = collapse
      ? 0.74
      : big
        ? 0.39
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
    for (let i = 0; i < (big ? 5 : 2); i++) {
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
          m.scale.setScalar(2.55 * width * Math.sin(Math.PI * t ** 0.65));
          m.material =
            fire[
              Math.max(0, 3 - Math.floor(t * 4 + (i === 0 ? 0 : 1)))
            ].material;
        },
      );
    }
    for (let i = 0; i < (big ? 9 : 3); i++) {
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
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4;
      emit(smoke[i % 3], x, 0.21, z, 1.05 + Math.random() * 0.62, (m, t) => {
        const r = size * (0.11 + 0.61 * t);
        m.position.set(
          x + r * Math.cos(a) + 0.36 * t,
          0.18 + t * 1.18,
          z + r * Math.sin(a),
        );
        m.scale.setScalar(0.87 * size * Math.sin(Math.PI * t) ** 0.7);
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
  return {
    trail,
    collect,
    destroy,
    burst,
    update,
    clear: () => update(Infinity),
  };
}
