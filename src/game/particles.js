import * as T from "three";

const cloudMaps = {};
export function cloudTexture(hot) {
  if (cloudMaps[hot]) return cloudMaps[hot];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  g.scale(0.5, 0.5);
  let seed = 15;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2,
      r = 34 * Math.sqrt(rand());
    const x = 64 + r * Math.cos(a),
      y = 64 + r * Math.sin(a);
    const gradient = g.createRadialGradient(x, y, 0, x, y, 13 + rand() * 17);
    gradient.addColorStop(0, hot ? "#fffbd5" : "#ffffffad");
    gradient.addColorStop(0.45, hot ? "#ff9f23ab" : "#c7a3a342");
    gradient.addColorStop(1, hot ? "#de240000" : "#76423800");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  cloudMaps[hot] = map;
  return map;
}
// Soft-edged, irregular billboards. Each texture and material is shared.
export function cloud(color, opacity, hot = false) {
  return new T.Sprite(
    new T.SpriteMaterial({
      map: cloudTexture(hot),
      color,
      opacity,
      transparent: true,
      depthWrite: false,
    }),
  );
}

export function shell(color, hostile) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext("2d");
  ctx.scale(0.5, 0.5);
  const tint = "#" + color.toString(16).padStart(6, "0");
  const halo = ctx.createRadialGradient(190, 32, 0, 190, 32, 32);
  halo.addColorStop(0, tint);
  halo.addColorStop(1, tint + "00");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 64);
  const tail = ctx.createLinearGradient(0, 0, 194, 0);
  tail.addColorStop(0, tint + "00");
  tail.addColorStop(0.86, tint);
  tail.addColorStop(1, "#fff9da");
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(193, 19);
  ctx.lineTo(193, 45);
  ctx.fill();
  ctx.fillStyle = hostile ? "#c20029" : tint;
  ctx.beginPath();
  ctx.ellipse(191, 32, 26, 15, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#fffde1";
  ctx.beginPath();
  ctx.ellipse(190, 32, 18, 8, 0, 0, 7);
  ctx.fill();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(1.42, 0.48)
      .translate(-0.35, 0, 0)
      .rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
}

export function contactTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, "#24101ec8");
  gradient.addColorStop(0.54, "#3012248a");
  gradient.addColorStop(1, "#41182700");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
// Feathered contact shadows keep units grounded under the near-vertical camera.
export function contact(size) {
  return new T.Mesh(
    new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: contactTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
}
