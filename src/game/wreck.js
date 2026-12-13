import * as T from "three";

// The shattered outer columns and concrete settle around a charred foundation.
export function wreckage(scene) {
  const group = new T.Group();
  group.visible = false;
  scene.add(group);
  const crater = new T.Mesh(
    new T.CylinderGeometry(1.08, 1.22, 0.045, 15),
    new T.MeshStandardMaterial({ color: 0x422c2b }),
  );
  crater.receiveShadow = true;
  group.add(crater);
  const block = new T.BoxGeometry(0.2, 0.48, 0.2);
  const stone = new T.DodecahedronGeometry(0.19);
  const finishes = [0x12978f, 0xb6a58c, 0x403b43, 0x27232c, 0x675052].map(
    (color) => new T.MeshStandardMaterial({ color, flatShading: true }),
  );
  const fragments = Array.from({ length: 34 }, (_, i) => {
    const pillar = i < 8;
    const mesh = new T.Mesh(
      pillar ? block : stone,
      pillar ? finishes[i % 2] : finishes[2 + (i % 3)],
    );
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    const a = i * 2.4 + 0.38;
    mesh.scale.setScalar(pillar ? 0.86 : 0.5 + (i % 6) * 0.14);
    return {
      mesh,
      a,
      distance: pillar ? 1.2 + i * 0.13 : 0.19 + (i % 9) * 0.105,
      duration: 0.55 + (i % 7) * 0.09,
    };
  });
  const flame = new T.OctahedronGeometry(1);
  const heat = [0xff5013, 0xffb619, 0xffed83].map(
    (color) => new T.MeshBasicMaterial({ color }),
  );
  const flames = Array.from({ length: 12 }, (_, i) => {
    const m = new T.Mesh(flame, heat[i % 3]);
    const a = Math.floor(i / 3) * 2.4;
    const r = [0.14, 0.44, 0.71, 0.54][Math.floor(i / 3)];
    m.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r);
    group.add(m);
    return m;
  });
  let elapsed = 0;
  function update(dt, reduced) {
    elapsed += dt;
    for (const { mesh, a, distance, duration } of fragments) {
      const t = reduced ? 1 : Math.min(1, elapsed / duration);
      const r = distance * (1 - (1 - t) ** 2);
      mesh.position.set(
        r * Math.cos(a),
        0.14 + (0.55 + distance * 0.5) * 4 * t * (1 - t),
        r * Math.sin(a),
      );
      mesh.rotation.set(7.9 * t, a + t * 5, a * t);
    }
    flames.forEach((m, i) => {
      const layer = i % 3;
      const flicker = reduced ? 1 : 1 + 0.24 * Math.sin(elapsed * 16 + i * 3.1);
      const width = (0.18 - 0.036 * layer) * flicker;
      m.scale.set(width, (0.52 - 0.08 * layer) * flicker, width);
      m.position.y = 0.22 + 0.08 * layer;
      m.rotation.z = 0.19 * Math.sin(elapsed * 5 + i);
    });
  }
  return {
    ignite() {
      elapsed = 0;
      group.visible = true;
    },
    reset() {
      group.visible = false;
    },
    update(dt, reduced) {
      if (group.visible) update(dt, reduced);
    },
  };
}
