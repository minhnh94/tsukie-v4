// The simulation is already stopped. Only the presentation clock advances.
const blasts = [
  [0, -0.365, -0.365],
  [0.13, 0.365, 0.365],
  [0.26, 0.365, -0.365],
  [0.39, -0.365, 0.365],
  [0.53, 0, 0],
];
export function collapse(emit) {
  let elapsed = 0,
    next = 0;
  return function advance(dt) {
    elapsed += dt;
    while (next < blasts.length && elapsed >= blasts[next][0]) {
      const [, x, z] = blasts[next++];
      emit(next === blasts.length ? "collapse" : "rupture", { x, z });
    }
    return {
      slow: elapsed >= 0.53 && elapsed < 1.14,
      finished: elapsed >= 2.35,
    };
  };
}

const tankBlasts = [
  [0, -0.22, -0.18],
  [0.14, 0.24, 0.16],
  [0.28, -0.16, 0.22],
  [0.44, 0, 0],
];
export function tankCollapse(emit, p) {
  let elapsed = 0,
    next = 0;
  return function advance(dt) {
    elapsed += dt;
    while (next < tankBlasts.length && elapsed >= tankBlasts[next][0]) {
      const [, dx, dz] = tankBlasts[next++];
      if (next === tankBlasts.length) {
        emit("tankBoom", p);
      } else {
        emit("rupture", { x: p.x + dx, z: p.z + dz });
      }
    }
    return {
      slow: elapsed >= 0.44 && elapsed < 1.12,
      finished: elapsed >= 1.95,
    };
  };
}
