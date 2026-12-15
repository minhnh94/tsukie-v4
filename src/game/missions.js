export const duration = 180;
export const missions = [
  ["Endless", "Survive as long as you can"],
  ["Hold the line", "Keep your tank and HQ alive for three minutes"],
  ["Crossfire", "Gunners fire a spread"],
  ["Breakthrough", "More fast attackers join the assault"],
  ["Siege", "Heavier armor and stronger rams"],
  ["Blackout", "No scheduled repair crates"],
];

// Each interval uses real seconds. Leave a quiet stretch after the opening assault.
export function wave(t) {
  if (t < 15) return { spawn: 1.24, gun: 5 };
  if (t < 45) return { spawn: 0.88, gun: 4.1 };
  if (t < 60) return { spawn: 0.68, gun: 3.6 };
  if (t < 75) return { spawn: 2.8, gun: 12 };
  if (t < 105) return { spawn: 0.79, gun: 4 };
  if (t < 135) return { spawn: 0.72, gun: 3.7 };
  if (t < 150) return { spawn: 0.85, gun: 4.2 };
  return { spawn: 0.56, gun: 3.15 };
}

export function settle(run, meta) {
  const tier = run.tier;
  if (!tier) {
    run.delta = Math.floor(run.t) - Math.floor(meta.best);
    meta.best = Math.max(run.t, meta.best);
  } else if (run.won) {
    run.scrap += 50 * tier;
    meta.cleared = Math.max(meta.cleared || 0, tier);
  }
  if (run.over && !run.won) run.scrap++;
  meta.scrap += run.scrap;
}
