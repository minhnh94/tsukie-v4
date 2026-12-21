import * as T from "three";
import { tank, base, headquartersMount, rotor, ground } from "./models";
import { shell } from "./particles";

const HALF_W = 164;
const HALF_H = 128;
const GAP = 32;
const FULL_W = HALF_W * 2 + GAP; // 360
const FULL_H = HALF_H; // 128

const ASPECT = HALF_W / HALF_H;
const VIEW_H = 2.05;
const VIEW_W = VIEW_H * ASPECT;

function makeGem() {
  return new T.Mesh(
    new T.OctahedronGeometry(0.18),
    new T.MeshLambertMaterial({
      color: 0x04efda,
      emissive: 0x004038,
      flatShading: true,
    }),
  );
}

function makeShieldDome() {
  const g = new T.Group();
  const dome = new T.Mesh(
    new T.SphereGeometry(0.68, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tint: { value: new T.Color(0x55ffff) } },
      vertexShader: `varying float edge;
        void main(){
          edge=1.0-abs((normalMatrix*normal).z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `uniform vec3 tint; varying float edge;
        void main(){gl_FragColor=vec4(tint,.16+.84*pow(edge,1.6));}`,
    }),
  );
  const ring = new T.Mesh(
    new T.RingGeometry(0.62, 0.72, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x60ffff, transparent: true, opacity: 0.85 }),
  );
  ring.position.y = 0.05;
  g.add(dome, ring);
  return g;
}

function makeRing(r0, r1, color, opacity = 0.9) {
  const m = new T.Mesh(
    new T.RingGeometry(r0, r1, 36).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color, transparent: true, opacity }),
  );
  m.position.y = 0.04;
  return m;
}

function createStage() {
  const canvas = document.createElement("canvas");
  canvas.width = HALF_W;
  canvas.height = HALF_H;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(HALF_W, HALF_H, false);

  const scene = new T.Scene();
  scene.background = new T.Color(0xee9254);

  const camera = new T.OrthographicCamera(
    -VIEW_W,
    VIEW_W,
    VIEW_H,
    -VIEW_H,
    0.1,
    40,
  );
  camera.position.set(0, 11, 2.8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const sun = new T.DirectionalLight(0xffedd0, 2.7);
  sun.position.set(-6, 12, -4);
  const rim = new T.DirectionalLight(0xc0faff, 1.25);
  rim.position.set(4, 4, -6);
  scene.add(sun, rim, new T.HemisphereLight(0xe0f4ff, 0xffb488, 1.55));

  const floor = ground();
  scene.add(floor);

  const players = [0, 1, 2, 3].map((l) => {
    const m = tank(-1, l, { low: true });
    scene.add(m);
    return m;
  });
  const enemies = Array.from({ length: 5 }, (_, i) => {
    const m = tank(i === 4 ? 1 : 0, 0, { low: true });
    m.scale.setScalar(i === 4 ? 1.05 : 0.88);
    scene.add(m);
    return m;
  });
  const hq = base();
  const hqGun = headquartersMount();
  scene.add(hq, hqGun);

  const saws = Array.from({ length: 4 }, () => {
    const m = rotor();
    scene.add(m);
    return m;
  });
  const shells = Array.from({ length: 16 }, () => {
    const m = shell(0x46faee, false);
    scene.add(m);
    return m;
  });
  const gems = Array.from({ length: 6 }, () => {
    const m = makeGem();
    scene.add(m);
    return m;
  });
  const flames = Array.from({ length: 8 }, (_, i) => {
    const m = new T.Mesh(
      new T.OctahedronGeometry(0.24),
      new T.MeshBasicMaterial({
        color: i % 2 ? 0xff7b18 : 0xffd351,
        transparent: true,
        opacity: 0.9,
      }),
    );
    scene.add(m);
    return m;
  });
  const blasts = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(
      new T.IcosahedronGeometry(0.35, 0),
      new T.MeshBasicMaterial({ color: 0xffd351, transparent: true, opacity: 0.9 }),
    );
    scene.add(m);
    return m;
  });

  const shieldDome = makeShieldDome();
  const pulseRing = makeRing(0.86, 1.0, 0x51ffe1, 0.9);
  const auraRing = makeRing(0.55, 0.68, 0xffd351, 0.85);
  const magnetRing = makeRing(0.92, 1.0, 0x51ffe1, 0.75);
  scene.add(shieldDome, pulseRing, auraRing, magnetRing);

  const allDynamic = [
    ...players,
    ...enemies,
    hq,
    hqGun,
    ...saws,
    ...shells,
    ...gems,
    ...flames,
    ...blasts,
    shieldDome,
    pulseRing,
    auraRing,
    magnetRing,
  ];

  const _v = new T.Vector3();
  function proj(x, z) {
    _v.set(x, 0.25, z).project(camera);
    return [((_v.x + 1) * HALF_W) / 2, ((1 - _v.y) * HALF_H) / 2];
  }

  function hideAll() {
    for (const o of allDynamic) {
      o.visible = false;
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
    }
    for (let i = 0; i < enemies.length; i++) {
      enemies[i].scale.setScalar(i === 4 ? 1.05 : 0.88);
    }
  }

  function placeTank(m, x, z, hullA, turretA = hullA, scale = 1) {
    m.visible = true;
    m.position.set(x, 0, z);
    m.scale.setScalar(scale);
    m.rotation.y = -hullA;
    if (m.children[0]) m.children[0].rotation.y = hullA - turretA;
  }

  function placeEnemy(i, x, z, a = Math.PI, flash = false) {
    const m = enemies[i];
    m.visible = true;
    m.position.set(x, 0, z);
    m.rotation.y = -a;
    const baseS = i === 4 ? 1.05 : 0.88;
    m.scale.setScalar(flash ? baseS * 1.14 : baseS);
  }

  function placeShell(i, x, z, a, scaleX = 1) {
    const s = shells[i];
    s.visible = true;
    s.position.set(x, 0.42, z);
    s.rotation.y = -a;
    s.scale.set(scaleX, 1, 1);
  }

  function placeBlast(i, x, z, scale) {
    const b = blasts[i];
    b.visible = true;
    b.position.set(x, 0.4, z);
    b.scale.setScalar(scale);
    b.rotation.set(scale * 3, scale * 5, 0);
  }

  function drawHpBar2D(ctx, ox, x, z, ratio, color, w = 38) {
    const [px, py] = proj(x, z);
    const bx = ox + px - w / 2;
    const by = py - 26;
    ctx.fillStyle = "#0b1724dd";
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, w + 4, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#ffffff28";
    ctx.fillRect(bx, by, w, 4);
    ctx.fillStyle = ratio < 0.3 ? "#ff5a43" : color;
    ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, ratio)), 4);
  }

  function drawBolt2D(ctx, ox, pts) {
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, z], i) => {
      const [px, py] = proj(x, z);
      if (i === 0) ctx.moveTo(ox + px, py);
      else ctx.lineTo(ox + px, py);
    });
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#26beffaa";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function renderSide(ctx, ox, spec, after, t) {
    hideAll();
    const key = spec.key;
    const rank = after ? (spec.rank || 0) + 1 : spec.rank || 0;
    const cycle = (t * 0.62) % 1; // ~1.6s loop
    let post2D = null;

    if (key === "bounce") {
      placeTank(players[0], -1.6, 0, 0, 0);
      const pts = [
        [-1.0, 0],
        [0.05, 0.05],
        [1.15, -0.85],
        [1.45, 0.78],
        [0.15, 1.05],
      ];
      for (let i = 1; i < pts.length; i++) {
        placeEnemy(i - 1, pts[i][0], pts[i][1], Math.PI);
      }
      const segs = Math.min(pts.length - 1, 1 + rank);
      const prog = cycle * (segs + 0.45);
      const seg = Math.min(segs - 1, Math.floor(prog));
      const frac = Math.min(1, prog - seg);
      if (prog < segs) {
        const a = pts[seg],
          b = pts[seg + 1];
        const sx = a[0] + (b[0] - a[0]) * frac;
        const sz = a[1] + (b[1] - a[1]) * frac;
        placeShell(0, sx, sz, Math.atan2(b[1] - a[1], b[0] - a[0]), 1.1);
        if (frac > 0.82) placeBlast(0, b[0], b[1], 0.9 * (1 - (frac - 0.82) / 0.18));
      }
      post2D = () => {
        if (segs > 1) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "#51ffe199";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const [px, py] = proj(pts[i][0], pts[i][1]);
            if (i === 0) ctx.moveTo(ox + px, py);
            else ctx.lineTo(ox + px, py);
          }
          ctx.stroke();
          ctx.restore();
        }
      };
    } else if (key === "arc") {
      placeTank(players[0], -1.6, 0, 0, 0);
      const foes = [
        [0.15, -0.65],
        [1.25, 0.1],
        [0.35, 0.85],
      ];
      const count = rank === 0 ? 0 : Math.min(3, rank + 1);
      const zapOn = count > 0 && cycle > 0.25 && cycle < 0.78;
      foes.forEach(([x, z], i) => placeEnemy(i, x, z, Math.PI, zapOn && i < count));
      if (count === 0) {
        const sx = -1.0 + cycle * 1.4;
        placeShell(0, sx, -0.45 * cycle, -0.35);
      } else if (zapOn) {
        const chain = [[-1.1, 0]];
        for (let i = 0; i < count; i++) {
          const prev = chain[chain.length - 1];
          const next = foes[i];
          const jx = (prev[0] + next[0]) / 2 + Math.sin(t * 45 + i * 7) * 0.22;
          const jz = (prev[1] + next[1]) / 2 + Math.cos(t * 40 + i * 5) * 0.22;
          chain.push([jx, jz], next);
        }
        post2D = () => drawBolt2D(ctx, ox, chain);
      }
    } else if (key === "saw") {
      hq.visible = true;
      hq.position.set(0, 0, 0);
      hqGun.visible = true;
      hqGun.position.set(0, 0, 0);
      hqGun.rotation.y = t * 1.2;
      for (let i = 0; i < rank; i++) {
        const a = t * 2.8 + (i * Math.PI * 2) / rank;
        saws[i].visible = true;
        saws[i].position.set(Math.cos(a) * 1.35, 0.4, Math.sin(a) * 1.35);
        saws[i].rotation.y = t * 14;
      }
      const hit = rank > 0 && Math.sin(t * 6) > 0.55;
      placeEnemy(0, 1.65, -0.55, Math.PI, hit);
      if (hit) placeBlast(0, 1.45, -0.45, 0.75);
    } else if (key === "pulse") {
      hq.visible = true;
      hqGun.visible = true;
      const push = rank > 0 ? Math.sin(Math.min(1, cycle * 1.4) * Math.PI) * (0.65 + rank * 0.22) : 0;
      if (rank > 0 && cycle < 0.75) {
        pulseRing.visible = true;
        pulseRing.scale.setScalar(0.5 + (cycle / 0.75) * (1.55 + rank * 0.25));
        pulseRing.material.opacity = 1 - cycle / 0.75;
      }
      const dirs = [
        [1, 0.4],
        [-1, 0.45],
        [0.7, -0.8],
        [-0.85, -0.65],
      ];
      dirs.forEach(([dx, dz], i) => {
        const r = 1.05 + push;
        placeEnemy(i, dx * r, dz * r, Math.atan2(-dz, -dx));
      });
    } else if (key === "flame") {
      const x = -1.7 + cycle * 3.4;
      placeTank(players[0], x, 0, 0, 0);
      if (rank > 0) {
        const n = Math.min(7, 2 + rank * 2);
        for (let i = 0; i < n; i++) {
          const fx = x - 0.55 - i * 0.34;
          if (fx < -2.3) continue;
          flames[i].visible = true;
          const sc = 0.7 + 0.3 * Math.sin(t * 14 + i * 2);
          flames[i].position.set(fx, 0.25 + 0.1 * sc, Math.sin(i * 2.1) * 0.14);
          flames[i].scale.setScalar(sc * (0.85 + rank * 0.14));
        }
      }
      const ex = x - 1.35;
      if (ex > -2.3) {
        placeEnemy(0, ex, 0.08, 0, rank > 0);
      }
    } else if (key === "ram") {
      hq.visible = true;
      hq.position.set(-1.55, 0, 0.3);
      hqGun.visible = true;
      hqGun.position.set(-1.55, 0, 0.3);
      const px = -0.35 + cycle * 1.7;
      placeTank(players[0], px, -0.1, 0, 0);
      if (rank > 0) {
        shieldDome.visible = true;
        shieldDome.position.set(px, 0.02, -0.1);
      }
      const impact = cycle > 0.55;
      if (!impact) {
        placeEnemy(0, 1.15, -0.1, Math.PI);
      } else {
        placeBlast(0, 1.15, -0.1, (1 - (cycle - 0.55) / 0.45) * 1.2);
      }
      post2D = () => {
        const hqHp = rank > 0 && impact ? Math.min(1, 0.45 + (cycle - 0.55) * 1.1) : 0.45;
        drawHpBar2D(ctx, ox, -1.55, 0.3, hqHp, "#51ffe1", 34);
        if (rank === 0 && impact) drawHpBar2D(ctx, ox, px, -0.1, 0.4, "#ffd351", 28);
      };
    } else if (key === "fan") {
      placeTank(players[Math.min(3, rank)], -1.45, 0, 0, 0);
      let si = 0;
      for (let i = -rank; i <= rank; i++) {
        const a = i * 0.26;
        for (const phase of [0, 0.5]) {
          if (si >= shells.length) break;
          const d = 0.65 + ((cycle + phase) % 1) * 2.5;
          placeShell(si++, -1.45 + Math.cos(a) * d, Math.sin(a) * d, a);
        }
      }
    } else if (key === "turret") {
      hq.visible = true;
      hq.position.set(-1.1, 0, 0);
      hqGun.visible = true;
      hqGun.position.set(-1.1, 0, 0);
      placeEnemy(0, 1.55, 0, Math.PI, cycle > 0.65);
      const count = 1 + rank;
      for (let i = 0; i < count; i++) {
        const u = (cycle + i / count) % 1;
        placeShell(i, -0.5 + u * 2.0, 0, 0);
      }
    } else if (key === "blitz" || key === "rate") {
      placeTank(players[0], -1.45, 0, 0, 0);
      if (after && key === "blitz") {
        auraRing.visible = true;
        auraRing.position.set(-1.45, 0.04, 0);
        auraRing.scale.setScalar(1.1 + 0.14 * Math.sin(t * 14));
      }
      const count = after ? (key === "blitz" ? 5 : 4) : 2;
      for (let i = 0; i < count; i++) {
        const u = (cycle + i / count) % 1;
        placeShell(i, -0.8 + u * 2.8, 0, 0);
      }
    } else if (key === "repair") {
      hq.visible = true;
      hq.position.set(-0.95, 0, 0.15);
      hqGun.visible = true;
      hqGun.position.set(-0.95, 0, 0.15);
      placeTank(players[0], 1.05, 0.15, Math.PI, Math.PI);
      if (after) {
        pulseRing.visible = true;
        pulseRing.position.set(0, 0.04, 0.15);
        pulseRing.scale.setScalar(0.6 + cycle * 1.8);
        pulseRing.material.opacity = 1 - cycle;
      }
      post2D = () => {
        const r = after ? 0.25 + 0.75 * Math.min(1, cycle * 1.4) : 0.25;
        drawHpBar2D(ctx, ox, -0.95, 0.15, r, "#51ffe1", 36);
        drawHpBar2D(ctx, ox, 1.05, 0.15, r, "#ffd351", 32);
      };
    } else if (key === "rush") {
      const px = -1.5 + cycle * 3.0;
      placeTank(players[0], px, 0, 0, 0);
      if (after) {
        shieldDome.visible = true;
        shieldDome.position.set(px, 0.02, 0);
      }
      const hit1 = after && px > -0.1;
      const hit2 = after && px > 0.75;
      if (!hit1) placeEnemy(0, 0.15, -0.32, Math.PI);
      else placeBlast(0, 0.15, -0.32, Math.max(0.1, 1 - (px + 0.1) * 0.7));
      if (!hit2) placeEnemy(1, 0.95, 0.32, Math.PI);
      else placeBlast(1, 0.95, 0.32, Math.max(0.1, 1 - (px - 0.75) * 0.8));
    } else if (key === "magnet") {
      placeTank(players[0], 0, 0, 0, 0);
      magnetRing.visible = true;
      magnetRing.position.set(0, 0.04, 0);
      magnetRing.scale.setScalar(after ? 1.85 : 0.85);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 + 0.3;
        const dist = after ? 1.75 * (1 - cycle * 0.82) : 1.55;
        gems[i].visible = true;
        gems[i].position.set(Math.cos(a) * dist, 0.32 + 0.08 * Math.sin(t * 4 + i), Math.sin(a) * dist);
        gems[i].rotation.y = t * 2.5 + i;
      }
    } else if (key === "armor") {
      hq.visible = true;
      hqGun.visible = true;
      if (after) {
        auraRing.visible = true;
        auraRing.position.set(0, 0.04, 0);
        auraRing.scale.setScalar(1.35 + 0.08 * Math.sin(t * 6));
      }
      post2D = () => {
        drawHpBar2D(ctx, ox, 0, 0, 1, "#51ffe1", after ? 68 : 38);
      };
    } else if (key === "twin") {
      placeTank(players[after ? 1 : 0], -1.45, 0, 0, 0);
      for (let i = 0; i < 2; i++) {
        const u = (cycle + i * 0.5) % 1;
        const sx = -0.8 + u * 2.8;
        if (after) {
          placeShell(i * 2, sx, -0.15, 0);
          placeShell(i * 2 + 1, sx, 0.15, 0);
        } else {
          placeShell(i, sx, 0, 0);
        }
      }
    } else if (key === "rail") {
      placeTank(players[0], -1.6, 0, 0, 0);
      const foes = [
        [-0.25, 0],
        [0.65, 0],
        [1.55, 0],
      ];
      const fire = after && cycle > 0.25 && cycle < 0.72;
      foes.forEach(([x, z], i) => placeEnemy(i, x, z, Math.PI, fire));
      if (!after) {
        const sx = -1.0 + cycle * 0.9;
        placeShell(0, sx, 0, 0);
      } else if (fire) {
        post2D = () => {
          const [x0, y0] = proj(-1.1, 0);
          const [x1, y1] = proj(2.2, 0);
          ctx.save();
          ctx.strokeStyle = "#51ffe188";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(ox + x0, y0);
          ctx.lineTo(ox + x1, y1);
          ctx.stroke();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        };
      }
    } else if (key === "brute") {
      placeTank(players[0], 0, 0.15, 0, 0, after ? 1.2 : 0.92);
      if (after) {
        shieldDome.visible = true;
        shieldDome.position.set(0, 0.02, 0.15);
        shieldDome.scale.setScalar(1.22);
      }
      post2D = () => {
        drawHpBar2D(ctx, ox, 0, 0.15, 1, "#ffd351", after ? 68 : 34);
      };
    } else if (key === "standard") {
      const prevL = spec.chassis === "twin" ? 1 : 0;
      const prevS = !after && spec.chassis === "brute" ? 1.18 : 1;
      placeTank(players[after ? 0 : prevL], 0, 0, t * 0.7, t * 0.7, prevS);
    } else if (key === "reroll") {
      // Show rotating gems/cards vibe on real desert
      placeTank(players[0], 0, 0, t * (after ? 2.2 : 0.5), t * (after ? 2.2 : 0.5));
      if (after) {
        auraRing.visible = true;
        auraRing.scale.setScalar(1.3 + 0.15 * Math.sin(t * 8));
      }
      post2D = () => {
        if (!after) return;
        ctx.save();
        ctx.translate(ox + HALF_W / 2, HALF_H / 2);
        ctx.rotate(t * 2.5);
        ctx.strokeStyle = "#ffd351";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 1.55);
        ctx.stroke();
        ctx.restore();
      };
    } else {
      placeTank(players[0], 0, 0, t, t);
    }

    renderer.render(scene, camera);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox, 0, HALF_W, HALF_H, 10);
    ctx.clip();
    ctx.drawImage(canvas, ox, 0, HALF_W, HALF_H);
    if (!after) {
      ctx.fillStyle = "rgba(8, 18, 28, 0.22)";
      ctx.fillRect(ox, 0, HALF_W, HALF_H);
    }
    if (post2D) post2D();
    ctx.restore();

    // Frame border
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox + 1, 1, HALF_W - 2, HALF_H - 2, 10);
    ctx.lineWidth = after ? 2.2 : 1.2;
    ctx.strokeStyle = after
      ? spec.fusion
        ? "#ffd351"
        : "#51ffe1"
      : "rgba(255,255,255,0.24)";
    ctx.stroke();
    ctx.restore();
  }

  function renderCard(targetCanvas, spec, t) {
    const ctx = targetCanvas.getContext("2d");
    ctx.clearRect(0, 0, FULL_W, FULL_H);
    renderSide(ctx, 0, spec, false, t);
    renderSide(ctx, HALF_W + GAP, spec, true, t);

    // Center transition arrow
    ctx.save();
    const cx = HALF_W + GAP / 2;
    const cy = HALF_H / 2;
    const pulse = 0.75 + 0.25 * Math.sin(t * 5);
    ctx.strokeStyle = spec.fusion ? "#ffd351" : "#51ffe1";
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx + 8, cy);
    ctx.moveTo(cx + 2, cy - 6);
    ctx.lineTo(cx + 9, cy);
    ctx.lineTo(cx + 2, cy + 6);
    ctx.stroke();
    ctx.restore();
  }

  return { renderCard };
}

export function previewManager() {
  let stage = null;
  let items = [];
  let rafId = 0;
  let startMs = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ensureStage() {
    if (!stage) stage = createStage();
    return stage;
  }

  function tick(ms) {
    rafId = 0;
    if (!items.length) return;
    if (!startMs) startMs = ms;
    const t = reduced ? 0.85 : (ms - startMs) / 1000;
    const st = ensureStage();
    for (const item of items) {
      const rect = item.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.bottom < -40 || rect.top > innerHeight + 40)
        continue;
      st.renderCard(item.canvas, item.spec, t + item.offset);
    }
    if (!reduced) rafId = requestAnimationFrame(tick);
  }

  return {
    createCanvas(spec) {
      const c = document.createElement("canvas");
      c.width = FULL_W;
      c.height = FULL_H;
      c.className = "preview-canvas";
      c.setAttribute("aria-hidden", "true");
      items.push({ canvas: c, spec, offset: items.length * 0.35 });
      if (!rafId) rafId = requestAnimationFrame(tick);
      return c;
    },
    clear() {
      items = [];
      startMs = 0;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
  };
}
