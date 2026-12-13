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
