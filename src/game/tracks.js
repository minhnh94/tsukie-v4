import * as T from "three";

// Each shoe follows a closed loop around two hubs. Both belts share a draw call.
export function tracks() {
  const count = 32,
    hub = 0.31,
    r = 0.095,
    span = hub * 2,
    arc = Math.PI * r,
    length = 2 * (span + arc);
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(0.044, 0.033, 0.153),
    new T.MeshStandardMaterial({
      color: 0x39414c,
      roughness: 0.65,
      metalness: 0.42,
    }),
    count * 2,
  );
  const pose = new T.Object3D();
  function roll(distance, turn) {
    let index = 0;
    for (const side of [-1, 1]) {
      const phase = distance - side * 0.254 * turn;
      for (let i = 0; i < count; i++) {
        const t = T.MathUtils.euclideanModulo(
          phase + (length * i) / count,
          length,
        );
        let x, y, a;
        if (t < span) {
          x = t - hub;
          y = r;
          a = 0;
        } else if (t < span + arc) {
          a = -(t - span) / r;
          x = hub - Math.sin(a) * r;
          y = r * Math.cos(a);
        } else if (t < 2 * span + arc) {
          x = hub - (t - span - arc);
          y = -r;
          a = -Math.PI;
        } else {
          a = -Math.PI - (t - 2 * span - arc) / r;
          x = -hub - Math.sin(a) * r;
          y = r * Math.cos(a);
        }
        pose.position.set(x, y + 0.114, side * 0.254);
        pose.rotation.z = a;
        pose.updateMatrix();
        mesh.setMatrixAt(index++, pose.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  roll(0, 0);
  return { mesh, roll };
}

// Reuse a fixed strip of impressions so long runs can't accumulate geometry.
export function prints(scene) {
  const max = 240;
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(0.05, 0.145).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x66290f,
      transparent: true,
      depthWrite: false,
      opacity: 0.31,
    }),
    max,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pose = new T.Object3D();
  let index = 0,
    last;
  function reset() {
    index = mesh.count = 0;
    last = null;
  }
  reset();
  function stamp(p, angle) {
    if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.079) return false;
    last = { x: p.x, z: p.z };
    for (const s of [-0.255, 0.255]) {
      pose.position.set(
        p.x - 0.29 * Math.cos(angle) - s * Math.sin(angle),
        0.009,
        p.z - 0.29 * Math.sin(angle) + s * Math.cos(angle),
      );
      pose.rotation.y = -angle;
      pose.updateMatrix();
      mesh.setMatrixAt(index, pose.matrix);
      index = (index + 1) % max;
      mesh.count = Math.min(max, mesh.count + 1);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
  return { reset, stamp };
}
