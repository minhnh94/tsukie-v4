export function movement(x, y, portrait) {
  const scale = Math.max(1, Math.hypot(x, y));
  return portrait
    ? { x: -y / scale, z: x / scale }
    : { x: x / scale, z: y / scale };
}
export function controls(root, arena, camera) {
  const keys = new Set();
  let drag, mouse;
  const down = (a, b) => Number(keys.has(a) || keys.has(b));
  window.addEventListener("keydown", (e) => keys.add(e.code));
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  root.addEventListener("pointerdown", (e) => {
    if (
      root.dataset.mode !== "playing" ||
      e.target.closest("button") ||
      drag ||
      e.pointerType === "mouse"
    )
      return;
    root.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  });
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY };
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const r = Math.max(32, Math.hypot(dx, dy));
    drag.dx = dx / r;
    drag.dy = dy / r;
    drag.x = e.clientX - drag.dx * 32;
    drag.y = e.clientY - drag.dy * 32;
  });
  root.addEventListener("lostpointercapture", (e) => {
    if (e.pointerId === drag?.id) drag = null;
  });
  return {
    reset() {
      keys.clear();
      drag = null;
    },
    read(p, auto) {
      const input = movement(
        drag?.dx ?? down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
        drag?.dy ?? down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"),
        camera.portrait,
      );
      if (!auto && mouse && !drag) {
        const rect = arena.getBoundingClientRect(),
          pos = camera.project(p);
        const dir = movement(
          (mouse.x - rect.left) / rect.width - pos.x / 100,
          (mouse.y - rect.top) / rect.height - pos.y / 100,
          camera.portrait,
        );
        input.aim = Math.atan2(dir.z * 0.5, dir.x);
      }
      return input;
    },
  };
}
