import { confine, hqClearance } from "./simulation.js";
export function movement(x, y, portrait) {
  const scale = Math.max(1, Math.hypot(x, y));
  return portrait
    ? { x: -y / scale, z: x / scale }
    : { x: x / scale, z: y / scale };
}
export function followCursor(p, goal) {
  const dx = goal.x - p.x,
    dz = goal.z - p.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.04) return { x: 0, z: 0 };
  const radius = Math.hypot(p.x, p.z);
  const inward = -(p.x * dx + p.z * dz) / radius;
  const across = (p.x * dz - p.z * dx) / radius;
  // Follow the nearer tangent when the straight route crosses HQ.
  if (
    inward > 0 &&
    radius * inward < distance * distance &&
    Math.hypot(goal.x, goal.z) > hqClearance &&
    (Math.abs(across) * radius) / distance < hqClearance
  ) {
    const side = across < 0 ? -1 : 1;
    const tangent =
      Math.atan2(p.z, p.x) +
      side * (Math.PI - Math.asin(Math.min(1, hqClearance / radius)));
    return { x: Math.cos(tangent), z: Math.sin(tangent) };
  }
  return movement(dx / 0.32, dz / 0.32, false);
}
export function controls(root, arena, camera) {
  let drag, mouse;
  root.addEventListener("pointerdown", (e) => {
    if (
      root.dataset.mode !== "playing" ||
      e.target.closest("button") ||
      drag ||
      mouse
    )
      return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    root.setPointerCapture(e.pointerId);
    const pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.pointerType === "mouse") mouse = pointer;
    else drag = { ...pointer, dx: 0, dy: 0 };
  });
  root.addEventListener("pointermove", (e) => {
    if (mouse?.id === e.pointerId) {
      if (!(e.buttons & 1)) mouse = null;
      else {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      }
      return;
    }
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const r = Math.max(32, Math.hypot(dx, dy));
    drag.dx = dx / r;
    drag.dy = dy / r;
    drag.x = e.clientX - drag.dx * 32;
    drag.y = e.clientY - drag.dy * 32;
  });
  function release(e) {
    if (e.pointerId === mouse?.id) mouse = null;
    if (e.pointerId === drag?.id) drag = null;
  }
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(event, release);
  return {
    reset() {
      mouse = null;
      drag = null;
    },
    read(p) {
      if (drag) return movement(drag.dx, drag.dy, camera.portrait);
      if (!mouse) return { x: 0, z: 0 };
      const rect = arena.getBoundingClientRect();
      const goal = camera.ground(
        (mouse.x - rect.left) / rect.width,
        (mouse.y - rect.top) / rect.height,
      );
      confine(goal);
      return followCursor(p, goal);
    },
  };
}
