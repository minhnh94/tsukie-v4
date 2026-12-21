import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake the flat-shaded parts of each model into one draw call.
const material = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
});
function model(low = false) {
  const parts = [];
  function add(g, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    const c = new T.Color(color),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  }
  return {
    armor: (c, x, y, z, w, h, d, ...r) =>
      add(
        low
          ? new T.BoxGeometry(w, h, d)
          : new RoundedBoxGeometry(w, h, d, 1, Math.min(0.038, h * 0.23)),
        c,
        x,
        y,
        z,
        ...r,
      ),
    box: (c, x, y, z, w, h, d, ...r) =>
      add(new T.BoxGeometry(w, h, d), c, x, y, z, ...r),
    drum: (c, x, y, z, r, h, top = r, ...rot) =>
      add(new T.CylinderGeometry(top, r, h, low ? 7 : 10), c, x, y, z, ...rot),
    rock: (c, x, y, z, s) =>
      add(
        low ? new T.OctahedronGeometry(s) : new T.DodecahedronGeometry(s),
        c,
        x,
        y,
        z,
        0,
        x * z,
      ),
    reset() {
      parts.length = 0;
    },
    finish() {
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      return mesh;
    },
    parts,
  };
}
const dark = 0x222536,
  steel = 0x43505a,
  gold = 0xffb721,
  paint = 0x12aeaa,
  white = 0xfff3d5;
export function tank(type = -1, level = 0, { low = false, merged = false } = {}) {
  const { armor, box, drum, reset, finish, parts } = model(low);
  const allParts = merged ? [] : null;
  const keep = () => {
    if (merged) {
      allParts.push(...parts);
      parts.length = 0;
    }
  };
  const color =
    [
      0xd73828, // 0: grunt
      0xff7523, // 1: heavy
      0x8539be, // 2: gunner
      0x991639, // 3: speeder / boss
      0x991639, // 4: boss
      0xb86b24, // 5: mortar
      0xff2644, // 6: sapper
      0x4e489e, // 7: shieldbearer
    ][type] ?? paint;
  const trim = type < 0 ? gold : 0xffe2a2;
  box(dark, 0, 0.14, 0, 0.68, 0.17, 0.43);
  for (const s of [-1, 1]) {
    box(dark, 0, 0.12, s * 0.254, 0.73, 0.19, 0.14);
    if (!low) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.099;
        drum(steel, x, 0.111, s * 0.325, 0.051, 0.022, 0.051, Math.PI / 2);
        drum(dark, x, 0.111, s * 0.341, 0.027, 0.018, 0.027, Math.PI / 2);
      }
      if (type >= 0)
        for (let i = -6; i <= 6; i++) {
          box(steel, i * 0.056, 0.025, s * 0.257, 0.042, 0.047, 0.145);
          if (Math.abs(i) === 6)
            for (let j = 1; j <= 3; j++)
              box(
                steel,
                i * 0.062,
                0.028 + j * 0.053,
                s * 0.257,
                0.028,
                0.037,
                0.145,
              );
        }
    }
    armor(color, 0, 0.236, s * 0.255, 0.78, 0.075, 0.174);
    for (let j = -1; j <= 1; j++)
      armor(color, j * 0.222, 0.19, s * 0.337, 0.202, 0.107, 0.032);
    box(trim, 0.222, 0.19, s * 0.355, 0.053, 0.104, 0.008);
    box(dark, 0.365, 0.258, s * 0.235, 0.078, 0.087, 0.12);
    box(0xffefaf, 0.408, 0.258, s * 0.235, 0.018, 0.05, 0.084);
    if (!low)
      for (let i = 0; i < 4; i++)
        box(steel, -0.31 + i * 0.034, 0.283, s * 0.228, 0.02, 0.02, 0.123);
  }
  armor(color, 0, 0.26, 0, 0.68, 0.129, 0.39);
  armor(color, 0.335, 0.237, 0, 0.1, 0.134, 0.35, 0, 0, -0.42);
  box(trim, 0.374, 0.254, 0, 0.043, 0.15, 0.069, 0, 0, -0.42);
  for (const s of [-1, 1]) {
    drum(steel, 0.166, 0.335, s * 0.135, 0.029, 0.026);
    armor(steel, -0.323, 0.304, s * 0.115, 0.13, 0.06, 0.125);
    if (!low)
      for (let i = 0; i < 3; i++)
        box(dark, -0.359 + i * 0.036, 0.337, s * 0.115, 0.018, 0.009, 0.09);
    box(0xff4814, -0.394, 0.24, s * 0.251, 0.017, 0.039, 0.082);
    box(0x88e7de, 0.105, 0.28, s * 0.26, 0.024, 0.01, 0.148);
  }
  let hull;
  if (merged) keep();
  else {
    hull = finish();
    reset();
  }
  drum(steel, 0, 0.34, 0, 0.207, 0.046);
  drum(color, -0.02, 0.427, 0, 0.257, 0.154, 0.204);
  armor(color, -0.168, 0.411, 0, 0.189, 0.143, 0.325);
  box(trim, -0.11, 0.509, 0, 0.064, 0.01, 0.34);
  drum(dark, -0.065, 0.524, 0.048, 0.095, 0.032);
  drum(color, -0.065, 0.55, 0.048, 0.079, 0.021);
  box(steel, -0.055, 0.57, 0.056, 0.078, 0.02, 0.017);
  box(dark, 0.088, 0.523, -0.067, 0.09, 0.074, 0.127);
  box(0x85ffff, 0.136, 0.528, -0.067, 0.012, 0.041, 0.091);
  if (type < 0) {
    drum(steel, -0.212, 0.678, -0.12, 0.006, 0.415);
    drum(gold, -0.212, 0.889, -0.12, 0.014, 0.043);
    for (const s of [-1, 1]) {
      box(white, 0, 0.432, s * 0.224, 0.095, 0.026, 0.022);
      box(white, 0, 0.432, s * 0.224, 0.026, 0.095, 0.022);
    }
  }
  let turret;
  if (merged) keep();
  else {
    turret = finish();
    hull.add(turret);
    reset();
  }
  if (type === 1 || type === 3) {
    drum(dark, 0, 0.526, 0, 0.212, 0.085);
    drum(type === 1 ? gold : 0xff4c21, 0, 0.59, 0, 0.159, 0.064);
    if (type === 3)
      for (let i = 0; i < 8; i++)
        box(dark, 0, 0.421, 0, 0.85, 0.09, 0.08, 0, (i * Math.PI) / 8);
  } else if (type === 5) {
    // Angled heavy mortar cannon
    drum(dark, 0.16, 0.62, 0, 0.13, 0.44, 0.11, 0, 0, -0.58);
    drum(0xff9616, 0.27, 0.8, 0, 0.135, 0.07, 0.135, 0, 0, -0.58);
    box(steel, -0.14, 0.54, 0, 0.24, 0.16, 0.34);
  } else if (type === 6) {
    // Volatile kamikaze warhead core
    drum(0xffd351, 0, 0.56, 0, 0.23, 0.14, 0.18);
    drum(0xff3b2f, 0, 0.66, 0, 0.15, 0.12, 0.08);
    for (const s of [-1, 1])
      box(0xffd351, 0.22, 0.42, s * 0.24, 0.24, 0.08, 0.08);
  } else if (type === 7) {
    // Shieldbearer Aegis energy pylon
    drum(steel, 0, 0.54, 0, 0.24, 0.12);
    drum(0x66f0ff, 0, 0.72, 0, 0.12, 0.26, 0.15);
    drum(0xc084ff, 0, 0.88, 0, 0.19, 0.06, 0.19);
    for (const s of [-1, 1])
      armor(0x66f0ff, 0, 0.36, s * 0.36, 0.58, 0.14, 0.05);
  } else {
    for (const z of level > 0 ? [-0.077, 0.077] : [0]) {
      box(steel, 0.203, 0.418, z, 0.14, 0.135, 0.147);
      const tube = (c, x, r, h) =>
        drum(c, x, 0.422, z, r, h, r, 0, 0, Math.PI / 2);
      tube(dark, 0.45, 0.048, 0.436);
      tube(color, 0.32, 0.067, 0.157);
      tube(trim, 0.414, 0.057, 0.038);
      tube(steel, 0.652, 0.075, 0.144);
      tube(trim, 0.59, 0.078, 0.024);
      tube(dark, 0.726, 0.05, 0.007);
      if (!low) {
        for (let i = 0; i < 3; i++) tube(steel, 0.47 + i * 0.032, 0.053, 0.014);
        for (let i = 0; i < 2; i++)
          for (const s of [-1, 1])
            box(
              dark,
              0.645 + i * 0.042,
              0.422,
              z + s * 0.072,
              0.022,
              0.045,
              0.008,
            );
      }
    }
    if (level >= 2)
      for (const s of [-1, 1]) box(trim, 0, 0.32, 0.25 * s, 0.53, 0.075, 0.105);
    if (level === 3) box(gold, 0, 0.56, 0, 0.23, 0.053, 0.24);
  }
  if (merged) {
    keep();
    parts.push(...allParts);
    return finish();
  }
  turret.add(finish());
  return hull;
}
export function headquartersMount() {
  const { armor, box, drum, finish, reset } = model(true);
  drum(dark, 0, 0.598, 0, 0.32, 0.084, 0.29);
  drum(gold, 0, 0.647, 0, 0.28, 0.033);
  drum(steel, 0, 0.704, 0, 0.285, 0.1, 0.235);
  for (const s of [-1, 1]) {
    armor(paint, -0.025, 0.769, s * 0.161, 0.47, 0.17, 0.145);
    box(white, 0.114, 0.858, s * 0.161, 0.056, 0.012, 0.113);
    for (let i = 0; i < 3; i++)
      box(dark, -0.165 + i * 0.048, 0.858, s * 0.161, 0.026, 0.012, 0.094);
    drum(dark, 0, 0.755, s * 0.232, 0.09, 0.03, 0.09, Math.PI / 2);
    drum(gold, 0, 0.755, s * 0.249, 0.057, 0.021, 0.057, Math.PI / 2);
  }
  armor(dark, -0.094, 0.8, 0, 0.29, 0.166, 0.2);
  for (const a of [0, Math.PI / 2])
    box(white, -0.094, 0.885, 0, 0.15, 0.016, 0.05, 0, a);
  const mount = finish();
  reset();
  for (const [c, x, r, len] of [
    [steel, 0.23, 0.102, 0.29],
    [dark, 0.49, 0.069, 0.36],
    [gold, 0.365, 0.088, 0.047],
    [paint, 0.68, 0.104, 0.18],
    [steel, 0.78, 0.11, 0.065],
    [dark, 0.817, 0.072, 0.016],
  ]) {
    drum(c, x, 0.757, 0, r, len, r, 0, 0, Math.PI / 2);
  }
  for (let i = 0; i < 3; i++)
    box(dark, 0.61 + i * 0.046, 0.858, 0, 0.023, 0.009, 0.087);
  mount.add(finish());
  return mount;
}

export function supply(kind) {
  const { armor, box, finish } = model(true);
  const color =
    kind === "gold" ? gold : kind === "rescue" ? 0x26df86 : 0xb46bff;
  armor(dark, 0, 0, 0, 0.56, 0.39, 0.43);
  armor(color, 0, 0.125, 0, 0.59, 0.17, 0.46);
  for (const s of [-1, 1]) {
    armor(steel, s * 0.205, 0, 0, 0.067, 0.44, 0.48);
    box(color, 0, 0, 0.228 * s, 0.32, 0.089, 0.03);
  }
  for (const a of [0, Math.PI / 2])
    box(white, 0, 0.221, 0, 0.209, 0.025, 0.066, 0, a);
  return finish();
}

export function crate() {
  const { box, finish } = model(true);
  box(0x915133, 0, 0, 0, 0.32, 0.3, 0.32);
  for (const s of [-1, 1]) box(0xc98d56, s * 0.11, 0, 0, 0.048, 0.32, 0.33);
  return finish();
}
export function base() {
  const { box, drum, finish } = model(true);
  drum(steel, 0, 0.08, 0, 0.69, 0.15, 0.61);
  drum(paint, 0, 0.19, 0, 0.55, 0.18, 0.51);
  drum(dark, 0, 0.31, 0, 0.44, 0.15);
  drum(0x47ffff, 0, 0.41, 0, 0.36, 0.12);
  drum(steel, 0, 0.51, 0, 0.4, 0.107, 0.31);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      box(white, s * 0.365, 0.29, t * 0.365, 0.19, 0.53, 0.19);
      box(paint, s * 0.365, 0.57, t * 0.365, 0.2, 0.066, 0.2);
    }
  for (const a of [0, Math.PI / 2])
    box(white, 0, 0.58, 0, 0.43, 0.045, 0.127, 0, a);
  return finish();
}
export function desert(menu) {
  const { box, drum, rock, finish } = model(!menu);
  let seed = 87;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (menu ? 55 : 42); i++) {
    const x = rand() * 30 - 15,
      z = menu
        ? -4 - rand() * 15
        : Math.sign(rand() - 0.5) * (4.35 + rand() * 2);
    const h = menu ? 0.7 + rand() ** 2 * 4 : 0.25 + rand() * 0.83,
      r = 0.45 + rand() * 1.32;
    drum(0xb14e39, x, h * 0.42, z, r, h * 0.88, r * 0.73);
    drum(0xed8a4d, x, h * 0.85, z, r * 0.77, h * 0.18, r * 0.74);
    drum(0xda6440, x, h * 0.98, z, r * 0.74, h * 0.12, r * 0.71);
  }
  for (let i = 0; i < (menu ? 135 : 95); i++) {
    const x = rand() * 16 - 8,
      z = rand() * 8 - 4;
    const size =
      menu || Math.abs(x) > 6.6 || Math.abs(z) > 3.3
        ? 0.06 + rand() * 0.21
        : rand() * 0.051;
    if (menu && z > -0.9 && z < 1.3 && x > 0 && x < 3) continue;
    rock(i % 2 ? 0xb76142 : 0xd87d44, x, 0, z, size);
    rock(0xe98a50, x + size, 0, z + size, size * 0.53);
  }
  for (const [x, z, h] of menu
    ? [
        [3.46, -0.8, 1.62],
        [-1, -1, 1.3],
        [0.4, -3, 0.64],
        [4, -2, 0.92],
      ]
    : [
        [-6.8, 2, 0.68],
        [6.95, -1, 0.51],
        [3.86, 3.45, 0.83],
        [-4.5, -3.37, 0.77],
      ]) {
    drum(0x408555, x, h / 2, z, h * 0.083, h);
    for (const s of [-1, 1]) {
      const y = h * (0.45 + s * 0.1);
      box(0x37734d, x + s * h * 0.105, y, z, h * 0.24, h * 0.103, h * 0.105);
      drum(0x508550, x + s * h * 0.2, y + h * 0.14, z, h * 0.061, h * 0.35);
    }
  }
  if (menu) {
    for (let i = 0; i < 14; i++)
      box(
        0xffeed5,
        rand() * 23 - 10,
        3 + rand() * 3,
        -11,
        rand() * 4,
        0.06 + rand() * 0.23,
        1,
      );
    for (let i = 0; i < 3; i++) {
      const x = -0.45 - i * 2.7;
      box(0x58363b, x, 1.25, -3, 0.08, 2.5, 0.08);
      box(0x58363b, x, 2.29, -3, 0.67, 0.072, 0.088);
      for (let j = 0; j < 12; j++)
        box(
          dark,
          x - j * 0.225,
          2.36 - 0.36 * Math.sin((Math.PI * j) / 12),
          -3,
          0.25,
          0.016,
          0.016,
          0,
          0,
          0.4 * Math.cos((Math.PI * j) / 12),
        );
    }
  }
  return finish();
}
export function ground() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d");
  c.fillStyle = "#eca368";
  c.fillRect(0, 0, 1024, 512);
  c.scale(0.5, 0.5);
  for (let i = 0; i < 6000; i++) {
    const r = i < 250 ? Math.random() * 116 : Math.random() * 5;
    c.fillStyle = i % 2 ? "#ffd38f2c" : "#a1403918";
    c.beginPath();
    c.ellipse(
      Math.random() * 2048,
      Math.random() * 1024,
      r * 1.6,
      r * 0.61,
      0,
      0,
      7,
    );
    c.fill();
  }
  c.translate(1024, 512);
  for (const angle of [0, Math.PI / 2, 0.55, -0.55]) {
    c.save();
    c.rotate(angle);
    c.fillStyle = "#ffd69942";
    c.fillRect(-1300, -53, 2600, 106);
    for (let i = -1300; i < 1300; i += 9)
      for (const s of [-1, 1]) {
        c.fillStyle = "#94443924";
        c.fillRect(i, s * 32, 5, 12);
      }
    c.restore();
  }
  for (const r of [100, 109, 165]) {
    c.strokeStyle = "#fff2c49e";
    c.lineWidth = 4;
    c.setLineDash(r === 109 ? [] : [15, 8]);
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 2;
  const plane = new T.Mesh(
    new T.PlaneGeometry(48, 24),
    new T.MeshBasicMaterial({ map }),
  );
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

// A single toothed rotor with a raised hub and alternating edge bevels.
export function rotor() {
  const { box, drum, finish } = model(true);
  drum(steel, 0, 0, 0, 0.286, 0.06, 0.26);
  drum(white, 0, 0.041, 0, 0.242, 0.026, 0.22);
  drum(paint, 0, 0.07, 0, 0.17, 0.04, 0.139);
  drum(gold, 0, 0.103, 0, 0.07, 0.04, 0.056);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    box(
      i % 2 ? 0xc4efff : white,
      0.28 * Math.cos(a),
      0.011,
      -0.28 * Math.sin(a),
      0.166,
      0.046,
      0.101,
      0,
      a + 0.54,
    );
    box(
      dark,
      0.19 * Math.cos(a),
      0.063,
      -0.19 * Math.sin(a),
      0.042,
      0.022,
      0.029,
      0,
      a,
    );
  }
  return finish();
}
