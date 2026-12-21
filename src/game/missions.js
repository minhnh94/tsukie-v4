export const duration = 180;
export const missions = [
  ["Endless", "Survive escalating threats"],
  ["Hold the line", "Keep your tank and HQ alive"],
  ["Artillery", "Spread gunners & mortar tanks"],
  ["Sandstorm", "Howling gusts & kamikaze sappers"],
  ["Scorched earth", "Lava fissures & shieldbearers"],
  ["Cataclysm", "EMP storms, blackout & all threats"],
];

// Per-stage atmosphere colors (desert sand bg, sun tint, ambient ground tint)
export const atmospheres = [
  { bg: 0xee9254, sun: 0xffedd0, ground: 0xffb488 }, // 0: Endless (shifts dynamically by phase)
  { bg: 0xee9254, sun: 0xffedd0, ground: 0xffb488 }, // 1: Midday desert
  { bg: 0xe07b42, sun: 0xffd7a8, ground: 0xf09460 }, // 2: Amber artillery dusk
  { bg: 0xcf7440, sun: 0xffc88a, ground: 0xd9804c }, // 3: Ochre sandstorm
  { bg: 0xb05336, sun: 0xffa678, ground: 0xc4603e }, // 4: Volcanic scorched earth
  { bg: 0x7d363c, sun: 0xff8585, ground: 0x99424a }, // 5: Crimson EMP cataclysm
];

// Each interval uses real seconds. Scales steeper per stage tier.
export function wave(t, tier = 1) {
  const scale = 1 + Math.max(0, tier - 1) * 0.065;
  let spawn, gun;
  if (t < 15) {
    spawn = 1.3;
    gun = 5.4;
  } else if (t < 45) {
    spawn = 0.96;
    gun = 4.6;
  } else if (t < 60) {
    spawn = 0.78;
    gun = 4.1;
  } else if (t < 75) {
    spawn = 2.6;
    gun = 11;
  } else if (t < 105) {
    spawn = 0.88;
    gun = 4.4;
  } else if (t < 135) {
    spawn = 0.8;
    gun = 4.0;
  } else if (t < 150) {
    spawn = 0.9;
    gun = 4.5;
  } else {
    spawn = 0.66;
    gun = 3.6;
  }
  return {
    spawn: Math.max(0.48, spawn / scale),
    gun: Math.max(2.6, gun / (1 + Math.max(0, tier - 1) * 0.06)),
  };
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
