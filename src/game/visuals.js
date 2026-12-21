let uid = 0;

function playerTank(
  x,
  y,
  {
    scale = 1,
    angle = 0,
    twin = false,
    rail = false,
    brute = false,
    shield = false,
    aura = false,
  } = {},
) {
  const hullW = brute ? 24 : 19;
  const hullH = brute ? 17 : 13;
  const barrels = twin
    ? `<rect x="4" y="-3.2" width="13" height="2.2" rx="1" fill="#51ffe1"/>
       <rect x="4" y="1" width="13" height="2.2" rx="1" fill="#51ffe1"/>`
    : rail
      ? `<rect x="4" y="-2.2" width="18" height="4.4" rx="1.2" fill="#222536" stroke="#51ffe1" stroke-width="1"/>
         <line x1="6" y1="0" x2="21" y2="0" stroke="#ffffff" stroke-width="1.4"/>`
      : `<rect x="4" y="-1.7" width="13" height="3.4" rx="1.2" fill="#e8fffb"/>`;
  return `<g transform="translate(${x},${y}) rotate(${angle}) scale(${scale})">
    ${aura ? `<circle r="16" fill="#ffd35133" stroke="#ffd351" stroke-width="1.5" stroke-dasharray="3 2"/>` : ""}
    <rect x="${-hullW / 2 - 1}" y="${-hullH / 2 - 2.5}" width="${hullW + 2}" height="3.5" rx="1.2" fill="#222536"/>
    <rect x="${-hullW / 2 - 1}" y="${hullH / 2 - 1}" width="${hullW + 2}" height="3.5" rx="1.2" fill="#222536"/>
    <rect x="${-hullW / 2}" y="${-hullH / 2}" width="${hullW}" height="${hullH}" rx="2.5" fill="#12aeaa" stroke="#ffd351" stroke-width="${brute ? 2 : 1.2}"/>
    ${barrels}
    <circle r="${brute ? 5.6 : 4.6}" fill="#0d8582" stroke="#ffd351" stroke-width="1.2"/>
    ${shield ? `<circle r="15.5" fill="#60ffff26" stroke="#60ffff" stroke-width="2"/>` : ""}
  </g>`;
}

function enemyTank(
  x,
  y,
  { color = "#d73828", scale = 1, angle = 180, boom = false } = {},
) {
  return `<g transform="translate(${x},${y}) rotate(${angle}) scale(${scale})">
    <rect x="-8" y="-7.5" width="16" height="3" rx="1" fill="#222536"/>
    <rect x="-8" y="4.5" width="16" height="3" rx="1" fill="#222536"/>
    <rect x="-7" y="-5.5" width="14" height="11" rx="2" fill="${color}" stroke="#ffe2a2" stroke-width="0.9"/>
    <rect x="2" y="-1.4" width="9" height="2.8" rx="1" fill="#ffe2a2"/>
    <circle r="3.6" fill="${color}" stroke="#222536" stroke-width="1"/>
    ${
      boom
        ? `<path d="M0,-12 L3,-4 L11,-6 L5,0 L11,7 L2,4 L-2,12 L-4,4 L-12,5 L-5,-1 L-10,-8 L-3,-4 Z" fill="#ffd351" stroke="#ff5a43" stroke-width="1"/>`
        : ""
    }
  </g>`;
}

function hqBase(x, y, { scale = 1, armor = false } = {}) {
  return `<g transform="translate(${x},${y}) scale(${scale})">
    ${armor ? `<circle r="16.5" fill="none" stroke="#ffd351" stroke-width="2.6" stroke-dasharray="6 3"/>` : ""}
    <circle r="13" fill="#43505a" stroke="#12aeaa" stroke-width="2"/>
    <circle r="8.5" fill="#222536"/>
    <circle r="5" fill="#51ffe1"/>
    <rect x="-11" y="-11" width="5" height="5" rx="1" fill="#fff3d5"/>
    <rect x="6" y="-11" width="5" height="5" rx="1" fill="#fff3d5"/>
    <rect x="-11" y="6" width="5" height="5" rx="1" fill="#fff3d5"/>
    <rect x="6" y="6" width="5" height="5" rx="1" fill="#fff3d5"/>
  </g>`;
}

function shell(x, y, angle = 0, { color = "#51ffe1", len = 8, w = 2.6 } = {}) {
  return `<g transform="translate(${x},${y}) rotate(${angle})">
    <rect x="${-len / 2}" y="${-w / 2}" width="${len}" height="${w}" rx="${w / 2}" fill="${color}"/>
  </g>`;
}

function gem(x, y, s = 5) {
  return `<polygon points="${x},${y - s} ${x + s * 0.78},${y} ${x},${y + s} ${x - s * 0.78},${y}" fill="#04efda" stroke="#004554" stroke-width="1"/>`;
}

function hpBar(x, y, w, ratio, color) {
  const fillW = Math.max(0, Math.min(1, ratio)) * w;
  return `<g>
    <rect x="${x - w / 2 - 1.5}" y="${y - 3.5}" width="${w + 3}" height="7" rx="2.5" fill="#09131e"/>
    <rect x="${x - w / 2}" y="${y - 2}" width="${w}" height="4" rx="1" fill="#ffffff26"/>
    <rect x="${x - w / 2}" y="${y - 2}" width="${fillW}" height="4" rx="1" fill="${color}"/>
  </g>`;
}

function sawBlade(x, y, r = 6.5) {
  const pts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const rad = i % 2 === 0 ? r : r * 0.62;
    pts.push(`${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`);
  }
  return `<g>
    <polygon points="${pts.join(" ")}" fill="#c4efff" stroke="#12aeaa" stroke-width="1"/>
    <circle cx="${x}" cy="${y}" r="${(r * 0.32).toFixed(1)}" fill="#ffd351"/>
  </g>`;
}

function flamePatch(x, y, r = 6) {
  return `<g transform="translate(${x},${y})">
    <circle r="${r}" fill="#ff751888"/>
    <circle r="${r * 0.62}" fill="#ffd351cc"/>
  </g>`;
}

function plusIcon(x, y, r = 5, color = "#51ffe1") {
  return `<path d="M${x - r},${y} H${x + r} M${x},${y - r} V${y + r}" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>`;
}

function bolt(pts) {
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  return `<path d="${d}" fill="none" stroke="#26beff" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" opacity="0.55"/>
    <path d="${d}" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
}

function beforeAfter(before, after, { accent = "#51ffe1", fusion = false } = {}) {
  const id = ++uid;
  return `<svg class="ba-svg" viewBox="0 0 248 88" aria-hidden="true">
    <defs>
      <clipPath id="ba-l-${id}"><rect x="2" y="4" width="106" height="80" rx="8"/></clipPath>
      <clipPath id="ba-r-${id}"><rect x="140" y="4" width="106" height="80" rx="8"/></clipPath>
    </defs>
    <rect x="2" y="4" width="106" height="80" rx="8" fill="#102030" stroke="#ffffff26" stroke-width="1.2"/>
    <g clip-path="url(#ba-l-${id})" opacity="0.72">
      <g transform="translate(2,4)">${before}</g>
    </g>
    <path d="M115,44 H131 M125,38 L132,44 L125,50" fill="none" stroke="${fusion ? "#ffd351" : accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${fusion ? `<circle cx="124" cy="24" r="5" fill="#ffd351"/><circle cx="124" cy="24" r="9" fill="none" stroke="#ffd35188" stroke-width="1.5"/>` : ""}
    <rect x="140" y="4" width="106" height="80" rx="8" fill="#162e42" stroke="${fusion ? "#ffd351" : accent}" stroke-width="1.8"/>
    <g clip-path="url(#ba-r-${id})">
      <g transform="translate(140,4)">${after}</g>
    </g>
  </svg>`;
}

function bounceScene(bounces) {
  const e1 = [54, 42],
    e2 = [82, 20],
    e3 = [86, 56],
    e4 = [56, 66];
  const targets = [e1, e2, e3, e4];
  let lines = `<line x1="26" y1="42" x2="${e1[0]}" y2="${e1[1]}" stroke="#51ffe1" stroke-width="2.2" stroke-dasharray="4 3"/>`;
  for (let i = 0; i < bounces && i + 1 < targets.length; i++) {
    const [x1, y1] = targets[i],
      [x2, y2] = targets[i + 1];
    lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffd351" stroke-width="2.4"/>`;
    lines += `<circle cx="${x2}" cy="${y2}" r="9" fill="none" stroke="#51ffe1" stroke-width="1.4"/>`;
  }
  return `${lines}
    ${playerTank(20, 42, { scale: 0.78 })}
    ${targets
      .map(([x, y], i) =>
        enemyTank(x, y, {
          scale: 0.68,
          boom: i <= bounces && bounces > 0 && i > 0,
        }),
      )
      .join("")}`;
}

function arcScene(rank) {
  const foes = [
    [54, 24],
    [76, 44],
    [58, 64],
  ];
  const count = rank === 0 ? 0 : Math.min(3, rank + 1);
  let zaps = "";
  if (count === 0) {
    zaps = `${shell(36, 36, -15)} ${shell(45, 32, -15)}`;
  } else {
    let prev = [24, 40];
    for (let i = 0; i < count; i++) {
      const next = foes[i];
      const mx = (prev[0] + next[0]) / 2 + (i % 2 ? -6 : 6);
      const my = (prev[1] + next[1]) / 2 + (i % 2 ? 6 : -6);
      zaps += bolt([prev, [mx, my], next]);
      prev = next;
    }
  }
  return `${zaps}
    ${playerTank(20, 40, { scale: 0.78 })}
    ${foes.map(([x, y], i) => enemyTank(x, y, { scale: 0.68, boom: i < count })).join("")}`;
}

function sawScene(count) {
  let blades = "";
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / count;
    blades += sawBlade(53 + Math.cos(a) * 26, 40 + Math.sin(a) * 24, 7.5);
  }
  return `<circle cx="53" cy="40" r="25" fill="none" stroke="#51ffe144" stroke-width="1.5" stroke-dasharray="4 3"/>
    ${hqBase(53, 40, { scale: 0.92 })}
    ${blades}
    ${enemyTank(86, 26, { scale: 0.62, boom: count > 0 })}`;
}

function pulseScene(rank) {
  const push = rank > 0 ? 11 + rank * 3 : 0;
  let rings = "";
  for (let i = 0; i < rank; i++) {
    rings += `<circle cx="53" cy="40" r="${18 + i * 8}" fill="none" stroke="#51ffe1" stroke-width="${2.4 - i * 0.5}" opacity="${0.9 - i * 0.22}"/>`;
  }
  const dirs = [
    [-1, -0.7],
    [1, -0.7],
    [-1, 0.7],
    [1, 0.7],
  ];
  return `${rings}
    ${hqBase(53, 40, { scale: 0.9 })}
    ${dirs
      .map(([dx, dy]) => {
        const ex = 53 + dx * (22 + push);
        const ey = 40 + dy * (16 + push * 0.65);
        return enemyTank(ex, ey, { scale: 0.62, angle: Math.atan2(-dy, -dx) * 57.3 });
      })
      .join("")}`;
}

function flameScene(rank) {
  let trail = "";
  if (rank === 0) {
    trail = `<line x1="16" y1="36" x2="62" y2="36" stroke="#ffffff26" stroke-width="2" stroke-dasharray="4 4"/>
             <line x1="16" y1="44" x2="62" y2="44" stroke="#ffffff26" stroke-width="2" stroke-dasharray="4 4"/>`;
  } else {
    const n = 2 + rank * 2;
    for (let i = 0; i < n; i++) {
      trail += flamePatch(16 + i * (50 / n), 40 + (i % 2 ? -4 : 4), 5.5 + rank * 1.1);
    }
  }
  return `${trail}
    ${enemyTank(24, 40, { scale: 0.66, angle: 0, boom: rank > 0 })}
    ${playerTank(78, 40, { scale: 0.8 })}`;
}

function ramScene(rank) {
  const shielded = rank > 0;
  return `${hqBase(20, 56, { scale: 0.72 })}
    ${hpBar(20, 36, 26, shielded ? 0.55 + rank * 0.15 : 0.4, "#51ffe1")}
    ${shielded ? `<path d="M58,36 Q38,24 24,42" fill="none" stroke="#51ffe1" stroke-width="1.8" stroke-dasharray="3 2"/>${plusIcon(36, 26, 4.5)}` : ""}
    ${playerTank(58, 42, { scale: 0.78, shield: shielded })}
    ${enemyTank(84, 42, { scale: 0.7, boom: shielded })}`;
}

function fanScene(rank) {
  const count = 1 + rank * 2;
  let shots = "";
  for (let i = -rank; i <= rank; i++) {
    const a = i * 16;
    const rad = (a * Math.PI) / 180;
    for (const d of [24, 42]) {
      shots += shell(26 + Math.cos(rad) * d, 40 + Math.sin(rad) * d, a, {
        color: i === 0 ? "#51ffe1" : "#ffd351",
        len: 9,
        w: count > 5 ? 2.2 : 2.8,
      });
    }
  }
  return `${shots} ${playerTank(20, 40, { scale: 0.82 })}`;
}

function turretScene(rank) {
  const shots = rank + 1;
  let bolts = "";
  for (let i = 0; i < shots; i++) {
    bolts += shell(44 + i * (40 / Math.max(1, shots)), 40, 0, {
      color: "#51ffe1",
      len: 8,
      w: 2.8,
    });
  }
  return `${hqBase(24, 40, { scale: 0.92 })}
    <rect x="26" y="37.5" width="14" height="5" rx="1.5" fill="#ffd351"/>
    ${bolts}
    ${enemyTank(88, 40, { scale: 0.68, boom: rank > 0 })}`;
}

export function draftVisual(key, rank = 0, { fusion = false } = {}) {
  const next = rank + 1;
  switch (key) {
    case "bounce":
      return beforeAfter(bounceScene(rank), bounceScene(next), { fusion });
    case "arc":
      return beforeAfter(arcScene(rank), arcScene(next), { fusion });
    case "saw":
      return beforeAfter(sawScene(rank), sawScene(next), { fusion });
    case "pulse":
      return beforeAfter(pulseScene(rank), pulseScene(next), { fusion });
    case "flame":
      return beforeAfter(flameScene(rank), flameScene(next), { fusion });
    case "ram":
      return beforeAfter(ramScene(rank), ramScene(next), { fusion });
    case "fan":
      return beforeAfter(fanScene(rank), fanScene(next), { fusion });
    case "turret":
      return beforeAfter(turretScene(rank), turretScene(next), { fusion });
    case "blitz":
      return beforeAfter(
        `${playerTank(24, 40, { scale: 0.82 })} ${shell(52, 40, 0)} ${shell(76, 40, 0)}`,
        `${playerTank(24, 40, { scale: 0.82, aura: true })}
         ${shell(45, 36, 0, { color: "#ffd351" })} ${shell(58, 44, 0, { color: "#51ffe1" })}
         ${shell(71, 36, 0, { color: "#ffd351" })} ${shell(84, 44, 0, { color: "#51ffe1" })}
         ${bolt([[26, 14], [20, 22], [26, 22], [21, 30]])}`,
        { accent: "#ffd351" },
      );
    case "repair":
      return beforeAfter(
        `${hqBase(30, 48, { scale: 0.8 })} ${hpBar(30, 24, 34, 0.25, "#ff5a43")}
         ${playerTank(76, 48, { scale: 0.78 })} ${hpBar(76, 24, 30, 0.25, "#ff5a43")}`,
        `${hqBase(30, 48, { scale: 0.8 })} ${hpBar(30, 24, 34, 1, "#51ffe1")}
         ${playerTank(76, 48, { scale: 0.78 })} ${hpBar(76, 24, 30, 1, "#ffd351")}
         ${plusIcon(53, 48, 7, "#36ff86")}`,
        { accent: "#36ff86" },
      );
    case "rush":
      return beforeAfter(
        `${playerTank(30, 40, { scale: 0.82 })} ${enemyTank(72, 30, { scale: 0.68 })} ${enemyTank(74, 52, { scale: 0.68 })}`,
        `${playerTank(46, 40, { scale: 0.85, shield: true })} ${enemyTank(80, 28, { scale: 0.68, boom: true })} ${enemyTank(82, 54, { scale: 0.68, boom: true })}`,
        { accent: "#60ffff" },
      );
    default:
      return beforeAfter(playerTank(53, 40), playerTank(53, 40, { aura: true }));
  }
}

export function shopVisual(key, chassis = "standard") {
  switch (key) {
    case "rate":
      return beforeAfter(
        `${playerTank(22, 40, { scale: 0.8 })} ${shell(52, 40, 0)} ${shell(82, 40, 0)}`,
        `${playerTank(22, 40, { scale: 0.8 })} ${shell(44, 40, 0)} ${shell(58, 40, 0)} ${shell(72, 40, 0)} ${shell(86, 40, 0)}`,
      );
    case "magnet":
      return beforeAfter(
        `<circle cx="53" cy="40" r="16" fill="none" stroke="#51ffe155" stroke-width="1.5" stroke-dasharray="3 3"/>
         ${playerTank(53, 40, { scale: 0.78 })}
         ${gem(18, 22, 5)} ${gem(88, 24, 5)} ${gem(20, 60, 5)} ${gem(86, 58, 5)}`,
        `<circle cx="53" cy="40" r="34" fill="#51ffe114" stroke="#51ffe1" stroke-width="1.8" stroke-dasharray="5 3"/>
         <line x1="22" y1="24" x2="36" y2="32" stroke="#51ffe1" stroke-width="1.6"/>
         <line x1="84" y1="26" x2="70" y2="33" stroke="#51ffe1" stroke-width="1.6"/>
         <line x1="24" y1="58" x2="36" y2="48" stroke="#51ffe1" stroke-width="1.6"/>
         <line x1="82" y1="56" x2="70" y2="47" stroke="#51ffe1" stroke-width="1.6"/>
         ${playerTank(53, 40, { scale: 0.78 })}
         ${gem(22, 24, 5.5)} ${gem(84, 26, 5.5)} ${gem(24, 58, 5.5)} ${gem(82, 56, 5.5)}`,
      );
    case "armor":
      return beforeAfter(
        `${hqBase(53, 48, { scale: 0.9 })} ${hpBar(53, 20, 42, 0.75, "#51ffe1")}`,
        `${hqBase(53, 48, { scale: 0.9, armor: true })} ${hpBar(53, 20, 74, 1, "#51ffe1")}`,
      );
    case "reroll":
      return beforeAfter(
        `<rect x="14" y="24" width="22" height="32" rx="4" fill="#1c2e40" stroke="#ffffff33"/>
         <rect x="42" y="24" width="22" height="32" rx="4" fill="#1c2e40" stroke="#ffffff33"/>
         <rect x="70" y="24" width="22" height="32" rx="4" fill="#1c2e40" stroke="#ffffff33"/>`,
        `<rect x="14" y="24" width="22" height="32" rx="4" fill="#1c3c52" stroke="#51ffe1"/>
         <rect x="42" y="24" width="22" height="32" rx="4" fill="#1c3c52" stroke="#51ffe1"/>
         <rect x="70" y="24" width="22" height="32" rx="4" fill="#1c3c52" stroke="#51ffe1"/>
         <path d="M40,40 A14,14 0 1,1 58,53" fill="none" stroke="#ffd351" stroke-width="3" stroke-linecap="round"/>
         <polygon points="56,47 64,54 54,57" fill="#ffd351"/>`,
      );
    case "twin":
      return beforeAfter(
        `${playerTank(24, 40, { scale: 0.85 })} ${shell(58, 40, 0)} ${shell(78, 40, 0)}`,
        `${playerTank(24, 40, { scale: 0.85, twin: true })}
         ${shell(56, 36, 0)} ${shell(56, 44, 0)}
         ${shell(78, 36, 0)} ${shell(78, 44, 0)}`,
        { accent: "#ffd351" },
      );
    case "rail":
      return beforeAfter(
        `${playerTank(20, 40, { scale: 0.8 })} ${shell(44, 40, 0)}
         ${enemyTank(62, 40, { scale: 0.65 })} ${enemyTank(84, 40, { scale: 0.65 })}`,
        `<line x1="34" y1="40" x2="98" y2="40" stroke="#51ffe1" stroke-width="6" opacity="0.45"/>
         <line x1="34" y1="40" x2="98" y2="40" stroke="#ffffff" stroke-width="2.2"/>
         ${playerTank(20, 40, { scale: 0.8, rail: true })}
         ${enemyTank(62, 40, { scale: 0.65, boom: true })} ${enemyTank(86, 40, { scale: 0.65, boom: true })}`,
        { accent: "#ffd351" },
      );
    case "brute":
      return beforeAfter(
        `${playerTank(53, 46, { scale: 0.82 })} ${hpBar(53, 18, 34, 1, "#ffd351")}`,
        `${playerTank(53, 46, { scale: 0.92, brute: true, shield: true })} ${hpBar(53, 18, 68, 1, "#ffd351")}`,
        { accent: "#ffd351" },
      );
    default: {
      const prev =
        chassis === "twin"
          ? { twin: true }
          : chassis === "rail"
            ? { rail: true }
            : chassis === "brute"
              ? { brute: true }
              : {};
      return beforeAfter(
        `${playerTank(53, 40, { scale: 0.9, ...prev })}`,
        `${playerTank(53, 40, { scale: 0.95 })}`,
      );
    }
  }
}

export function modeVisual(index, unlocked = true) {
  let content = "";
  if (!unlocked) {
    content = `<rect x="44" y="28" width="24" height="20" rx="4" fill="#2c3e50" stroke="#ffffff44" stroke-width="2"/>
      <path d="M49,28 V21 A7,7 0 0,1 63,21 V28" fill="none" stroke="#ffffff55" stroke-width="2.5"/>`;
  } else if (index === 0) {
    content = `<path d="M36,34 C36,24 50,24 56,34 C62,44 76,44 76,34 C76,24 62,24 56,34 C50,44 36,44 36,34 Z" fill="none" stroke="#51ffe1" stroke-width="4" stroke-linecap="round"/>`;
  } else if (index === 1) {
    content = `${hqBase(38, 34, { scale: 0.85 })} ${playerTank(72, 34, { scale: 0.85 })}`;
  } else if (index === 2) {
    content = `${enemyTank(26, 36, { color: "#b86b24", scale: 0.85, angle: 0 })}
      <circle cx="78" cy="36" r="17" fill="#ff2b5233" stroke="#ff2b52" stroke-width="2" stroke-dasharray="5 3"/>
      <circle cx="78" cy="36" r="7" fill="none" stroke="#ffd351" stroke-width="2"/>
      <line x1="78" y1="8" x2="78" y2="32" stroke="#ffd351" stroke-width="3" stroke-linecap="round"/>`;
  } else if (index === 3) {
    content = `<path d="M12,18 Q44,12 96,20 M10,34 Q48,28 100,36 M14,50 Q52,44 96,52" fill="none" stroke="#f0b266" stroke-width="2.6" stroke-linecap="round"/>
      ${enemyTank(62, 36, { color: "#ff2644", scale: 0.85, angle: 0, boom: true })}`;
  } else if (index === 4) {
    content = `<path d="M16,54 L40,42 L58,50 L94,28" fill="none" stroke="#ff5a24" stroke-width="8" stroke-linecap="round" opacity="0.55"/>
      <path d="M16,54 L40,42 L58,50 L94,28" fill="none" stroke="#ffd351" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="56" cy="30" r="22" fill="#66f0ff1a" stroke="#9a82ff" stroke-width="2" stroke-dasharray="5 3"/>
      ${enemyTank(56, 30, { color: "#4e489e", scale: 0.9, angle: 0 })}`;
  } else {
    content = `<circle cx="56" cy="34" r="23" fill="#8250ff33" stroke="#b58cff" stroke-width="2.4" stroke-dasharray="7 4"/>
      ${bolt([[36, 22], [52, 32], [44, 38], [72, 46]])}
      <circle cx="84" cy="18" r="9" fill="#ff265044" stroke="#ff2650" stroke-width="2"/>`;
  }
  return `<svg class="mode-svg" viewBox="0 0 112 68" aria-hidden="true">${content}</svg>`;
}

export function rerollVisual(count) {
  let pips = "";
  for (let i = 0; i < count; i++) {
    pips += `<circle cx="${44 + i * 12}" cy="18" r="3.5" fill="#ffd351"/>`;
  }
  return `<svg class="reroll-svg" viewBox="0 0 ${44 + count * 12} 36" aria-hidden="true">
    <path d="M12,18 A10,10 0 1,1 26,27" fill="none" stroke="#51ffe1" stroke-width="3" stroke-linecap="round"/>
    <polygon points="24,22 31,28 22,30" fill="#51ffe1"/>
    ${pips}
  </svg>`;
}

export function rankPips(current, max, showNext = true) {
  let html = '<span class="pips" aria-hidden="true">';
  for (let i = 0; i < max; i++) {
    const cls =
      i < current ? "pip filled" : showNext && i === current ? "pip next" : "pip";
    html += `<i class="${cls}"></i>`;
  }
  html += "</span>";
  return html;
}
