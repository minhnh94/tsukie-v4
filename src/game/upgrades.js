export const slots = 4;
export const cards = {
  bounce: ["Ricochet", "Shells jump to another target", "↗"],
  arc: ["Tesla arc", "Shock up to 3 foes every fifth volley", "ϟ"],
  saw: ["Orbit saws", "Spin blades around HQ", "✹"],
  pulse: ["Pulse shield", "Blast enemies away from HQ", "◎"],
  flame: ["Napalm", "Leave burning tracks", "♨"],
  ram: ["Vampire ram", "6 moving kills grant a shield · Ram to heal HQ", "♦"],
  fan: ["Scattershot", "Side shots every other volley", "✦"],
  turret: ["Sentry", "Speed up HQ volleys", "⌖"],
};
export const instant = {
  blitz: ["Blitz", "Double fire rate for 10 seconds", "ϟ"],
  repair: ["Rebuild", "Repair 40 HQ and 8 tank health", "✚"],
  rush: ["Bulldozer", "Ram safely for 5 seconds", "◆"],
};
export const pairs = [
  ["bounce", "arc", "Chain storm"],
  ["saw", "pulse", "Blade nova"],
  ["flame", "ram", "Inferno"],
  ["fan", "turret", "Crossfire"],
];
export const shop = {
  rate: ["Rapid fire", "5% faster per rank", 30, 5],
  magnet: ["Magnet", "Wider XP pull", 20, 5],
  armor: ["Fortress", "+12 HQ health · +30 in Endless", 25, 5],
  reroll: ["Reroll", "Redraw a draft each run", 40, 3],
  twin: ["Twin gunner", "Double barrels", 100, 1],
  rail: ["Railgun", "Heavy piercing shells", 160, 1],
  brute: ["Juggernaut", "Double armor · longer earned shields", 200, 1],
};
export function draw(levels, n = 3, previous = []) {
  const owned = Object.keys(levels);
  const pool = (owned.length >= slots ? owned : Object.keys(cards)).filter(
    (k) => !(levels[k] >= 3),
  );
  if (pool.length < n) pool.push(...Object.keys(instant));
  const fresh = pool.filter((k) => !previous.includes(k));
  const result = [];
  while (pool.length && result.length < n) {
    const choices = fresh.length ? fresh : pool;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    result.push(pick);
    pool.splice(pool.indexOf(pick), 1);
    if (fresh.length) fresh.splice(fresh.indexOf(pick), 1);
  }
  return result;
}
