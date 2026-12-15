import { OrthographicCamera, Vector3 } from "three";

// Only the camera turns. All positions and velocities stay in world space.
export function arenaCamera() {
  const camera = new OrthographicCamera(-7.18, 7.18, 3.59, -3.59, 0.1, 40);
  const marker = new Vector3();
  const origin = new Vector3();
  let portrait = false;
  function resize(tall) {
    portrait = tall;
    camera.right = tall ? 3.59 : 7.18;
    camera.left = -camera.right;
    camera.top = tall ? 7.18 : 3.59;
    camera.bottom = -camera.top;
    origin.set(tall ? -4.2 : 0, 18, tall ? 0 : 4.2);
    camera.position.copy(origin);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
  }
  resize(false);
  return {
    camera,
    resize,
    shake(x, z) {
      camera.position.copy(origin);
      camera.position.x += x;
      camera.position.z += z;
    },
    get portrait() {
      return portrait;
    },
    // Map normalized pointer coordinates to the ground without camera shake.
    ground(u, v) {
      const right = (2 * u - 1) * camera.right;
      const down = ((2 * v - 1) * camera.top * origin.length()) / origin.y;
      return portrait ? { x: -down, z: right } : { x: right, z: down };
    },
    heading(angle) {
      return portrait ? angle - Math.PI / 2 : angle;
    },
    project({ x, z }) {
      marker.set(x, 0, z).project(camera);
      return { x: 50 * (1 + marker.x), y: 50 * (1 - marker.y) };
    },
  };
}
