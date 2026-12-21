// Screen-space feedback shares the arena camera, including portrait rotation.
export function overlay(canvas, camera) {
  const g = canvas.getContext("2d");
  let events = [],
    w,
    h,
    dirty = true,
    tankFlash = 0,
    hqFlash = 0;
  new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = w * scale;
    canvas.height = h * scale;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    dirty = true;
  }).observe(canvas);
  function point(obj) {
    const p = camera.project(obj);
    return [(p.x * w) / 100, (p.y * h) / 100];
  }
  function line(a, b, color, size) {
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.strokeStyle = color;
    g.lineWidth = size;
    g.stroke();
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function lightning(start, end, life) {
    const [x, y] = start,
      dx = end[0] - x,
      dy = end[1] - y;
    const span = Math.hypot(dx, dy) || 1,
      steps = Math.max(3, Math.ceil(span / 18));
    const nx = -dy / span,
      ny = dx / span,
      phase = reduced ? 0 : Math.floor(life * 34);
    g.save();
    g.globalAlpha = Math.min(1, life * 17);
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const jitter =
        Math.sin(i * 53 + phase * 7) *
        Math.min(9, span * 0.12) *
        Math.sin(Math.PI * t);
      const px = x + t * dx + nx * jitter,
        py = y + t * dy + ny * jitter;
      g.lineTo(px, py);
      if (i % 4 === 2 && i < steps) {
        g.lineTo(
          px + nx * jitter * 2 + dx * 0.045,
          py + ny * jitter * 2 + dy * 0.045,
        );
        g.lineTo(
          px + nx * jitter * 1.5 + dx * 0.09,
          py + ny * jitter * 1.5 + dy * 0.09,
        );
        g.moveTo(px, py);
      }
    }
    g.lineJoin = "round";
    for (const [size, color] of [
      [9, "#3756ff55"],
      [4, "#26beff"],
      [1.6, "white"],
    ]) {
      g.lineWidth = size;
      g.strokeStyle = color;
      g.stroke();
    }
    g.restore();
  }
  function label(str, x, y, size, color) {
    g.font = "900 " + size + "px system-ui";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.strokeStyle = "#2a1425";
    g.strokeText(str, x, y);
    g.fillStyle = color;
    g.fillText(str, x, y);
  }
  function healthBar(x, y, width, height, ratio, color, flash) {
    const r = Math.max(0, Math.min(1, ratio));
    const low = r < 0.25;
    const bx = Math.min(w - width / 2 - 6, Math.max(width / 2 + 6, x)) - width / 2;
    const by = Math.min(h - height - 6, Math.max(6, y));
    g.save();
    g.fillStyle = flash > 0 ? "#ff6438" : "#0d1a26d8";
    g.beginPath();
    g.roundRect(bx - 2, by - 2, width + 4, height + 4, 3);
    g.fill();
    g.fillStyle = "#ffffff22";
    g.fillRect(bx, by, width, height);
    g.fillStyle = flash > 0 ? "#ffffff" : low ? "#ff5a43" : color;
    g.fillRect(bx, by, width * r, height);
    g.restore();
    return [bx + width / 2, by];
  }
  function statusPills(x, topY, items) {
    if (!items.length) return;
    g.save();
    g.font = "800 10px system-ui";
    g.textBaseline = "middle";
    g.textAlign = "center";
    const padX = 5,
      pillH = 15,
      gap = 4;
    const widths = items.map(([text]) => g.measureText(text).width + padX * 2);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
    let cursor = Math.min(w - totalW - 6, Math.max(6, x - totalW / 2));
    const py = Math.max(4, topY - pillH - 5);
    for (let i = 0; i < items.length; i++) {
      const [text, color] = items[i];
      const pw = widths[i];
      g.fillStyle = "#0b1724dd";
      g.strokeStyle = color;
      g.lineWidth = 1.25;
      g.beginPath();
      g.roundRect(cursor, py, pw, pillH, 4);
      g.fill();
      g.stroke();
      g.fillStyle = color;
      g.fillText(text, cursor + pw / 2, py + pillH / 2 + 0.5);
      cursor += pw + gap;
    }
    g.restore();
  }
  function drawStrikeTelegraph(s, now, pxPerUnit) {
    const [x, y] = point(s);
    const radius = s.radius * pxPerUnit;
    const p = Math.max(0, Math.min(1, (now - s.start) / (s.end - s.start)));
    const pulse = 0.5 + 0.5 * Math.sin(now * (10 + p * 28));
    g.save();

    // Pulsing radial danger heat zone
    const grad = g.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(255, 68, 40, ${(0.18 + 0.34 * p).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(210, 0, 38, ${(0.12 + 0.22 * p).toFixed(3)})`);
    grad.addColorStop(1, `rgba(255, 22, 62, ${(0.35 + 0.25 * pulse).toFixed(3)})`);
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();

    // Rotating tactical dashed outer ring
    g.save();
    g.translate(x, y);
    g.rotate(now * (1.2 + p * 2.5));
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.setLineDash([10, 6]);
    g.lineWidth = 2.2;
    g.strokeStyle = p > 0.78 ? "#fff0bf" : "#ff2b52";
    g.stroke();
    g.setLineDash([]);

    // 4 converging lock-on corner brackets
    const bDist = radius * (1.32 - 0.36 * p);
    const bLen = Math.max(8, radius * 0.24);
    g.strokeStyle = p > 0.75 ? "#ffe98a" : "#ff5a43";
    g.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      g.save();
      g.rotate(a);
      g.beginPath();
      g.moveTo(bDist - bLen * 0.45, -bLen * 0.5);
      g.lineTo(bDist, 0);
      g.lineTo(bDist - bLen * 0.45, bLen * 0.5);
      g.stroke();
      g.restore();
    }
    g.restore();

    // Countdown perimeter sweep arc
    g.beginPath();
    g.arc(x, y, radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p));
    g.lineWidth = 3;
    g.strokeStyle = "#ffd351";
    g.stroke();

    // Shrinking detonation ring
    g.beginPath();
    g.arc(x, y, Math.max(2, radius * (1 - p)), 0, Math.PI * 2);
    g.lineWidth = 2 + p * 1.5;
    g.strokeStyle = p > 0.75 ? "#ffffff" : "#fff0bf";
    g.stroke();

    // Fine crosshair + center hot core
    const ch = Math.max(7, radius * 0.18);
    line([x - ch, y], [x + ch, y], "#ff3b5c", 1.8);
    line([x, y - ch], [x, y + ch], "#ff3b5c", 1.8);
    g.beginPath();
    g.arc(x, y, 3 + 3 * p, 0, Math.PI * 2);
    g.fillStyle = p > 0.75 ? "#ffffff" : "#ff2b52";
    g.fill();

    // Incoming ordnance streak in final 0.4s
    if (p > 0.72) {
      const m = (p - 0.72) / 0.28; // 0 -> 1
      const fallY = y - (1 - m) * Math.min(h * 0.55, 340);
      const fallX = x + (1 - m) * 46;
      // Ground shadow growing toward impact
      g.beginPath();
      g.ellipse(x, y, 6 + 10 * m, 3 + 5 * m, 0, 0, Math.PI * 2);
      g.fillStyle = `rgba(18, 6, 14, ${(0.25 + 0.5 * m).toFixed(2)})`;
      g.fill();
      // Blazing fiery missile trail
      const trail = g.createLinearGradient(fallX, fallY, fallX + 26, fallY - 95);
      trail.addColorStop(0, "rgba(255, 252, 220, 0.98)");
      trail.addColorStop(0.28, "rgba(255, 138, 36, 0.85)");
      trail.addColorStop(1, "rgba(255, 24, 62, 0)");
      g.beginPath();
      g.moveTo(fallX, fallY);
      g.lineTo(fallX + 26, fallY - 95);
      g.strokeStyle = trail;
      g.lineWidth = 7;
      g.lineCap = "round";
      g.stroke();
      // White-hot warhead tip
      g.beginPath();
      g.arc(fallX, fallY, 5.5, 0, Math.PI * 2);
      g.fillStyle = "#ffffff";
      g.fill();
    }
    g.restore();
  }

  function drawStrikeBlast(f, pxPerUnit) {
    const [x, y] = point(f.p);
    const radius = (f.p.radius || 1.18) * pxPerUnit;
    const u = Math.max(0, Math.min(1, 1 - f.life / 0.72));
    const fade = 1 - u;
    g.save();

    // Scorched blast crater
    g.beginPath();
    g.arc(x, y, radius * (0.62 + 0.16 * Math.min(1, u * 3)), 0, Math.PI * 2);
    g.fillStyle = `rgba(38, 12, 18, ${(0.55 * fade).toFixed(3)})`;
    g.fill();

    // Initial blinding flash
    if (u < 0.35) {
      const k = 1 - u / 0.35;
      const fg = g.createRadialGradient(x, y, 0, x, y, radius * (1.1 + 0.4 * u));
      fg.addColorStop(0, `rgba(255, 255, 235, ${(0.95 * k).toFixed(3)})`);
      fg.addColorStop(0.45, `rgba(255, 146, 40, ${(0.75 * k).toFixed(3)})`);
      fg.addColorStop(1, "rgba(255, 20, 56, 0)");
      g.beginPath();
      g.arc(x, y, radius * (1.1 + 0.4 * u), 0, Math.PI * 2);
      g.fillStyle = fg;
      g.fill();
    }

    // Expanding shockwave rings
    const r1 = radius * (0.25 + 1.18 * (1 - (1 - u) ** 3));
    g.beginPath();
    g.arc(x, y, r1, 0, Math.PI * 2);
    g.lineWidth = Math.max(1.5, 9 * fade);
    g.strokeStyle = `rgba(255, 224, 118, ${(0.9 * fade).toFixed(3)})`;
    g.stroke();

    const r2 = radius * (0.1 + 1.45 * (1 - (1 - u) ** 2));
    g.beginPath();
    g.arc(x, y, r2, 0, Math.PI * 2);
    g.lineWidth = Math.max(1, 4.5 * fade);
    g.strokeStyle = `rgba(255, 42, 74, ${(0.75 * fade).toFixed(3)})`;
    g.stroke();

    // Radial fiery ember streaks
    g.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12 + (i % 2 ? 0.14 : -0.09);
      const d0 = radius * (0.15 + 0.85 * u);
      const d1 = d0 + radius * (0.34 * fade);
      g.beginPath();
      g.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0);
      g.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1);
      g.lineWidth = 2.6 * fade;
      g.strokeStyle = i % 2 ? `rgba(255, 240, 160, ${fade.toFixed(2)})` : `rgba(255, 92, 36, ${fade.toFixed(2)})`;
      g.stroke();
    }
    g.restore();
  }

  function drawBossBeamCharge(e, now) {
    const [x, y] = point(e);
    const [ex, ey] = point({
      x: e.x + Math.cos(e.a) * 17,
      z: e.z + Math.sin(e.a) * 17,
    });
    const dx = ex - x,
      dy = ey - y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len,
      uy = dy / len;
    const nx = -uy,
      ny = ux;
    const p = Math.max(0, Math.min(1, 1 - (e.beam.end - now) / 2.5));
    const urgent = p > 0.74;
    const strobe = 0.5 + 0.5 * Math.sin(now * (14 + p * 40));
    g.save();

    // Danger corridor fill narrowing as beam focuses
    const halfW = 24 - 13 * p;
    g.beginPath();
    g.moveTo(x + nx * halfW, y + ny * halfW);
    g.lineTo(ex + nx * halfW, ey + ny * halfW);
    g.lineTo(ex - nx * halfW, ey - ny * halfW);
    g.lineTo(x - nx * halfW, y - ny * halfW);
    g.closePath();
    g.fillStyle = `rgba(255, 12, 54, ${(0.09 + 0.22 * p + (urgent ? 0.1 * strobe : 0)).toFixed(3)})`;
    g.fill();

    // Converging outer lock rails
    for (const s of [-1, 1]) {
      line(
        [x + nx * halfW * s, y + ny * halfW * s],
        [ex + nx * halfW * s, ey + ny * halfW * s],
        urgent ? `rgba(255, 214, 112, ${(0.55 + 0.45 * strobe).toFixed(2)})` : "rgba(255, 34, 78, 0.75)",
        1.5 + p,
      );
    }

    // Animated rushing energy chevrons along the path
    const spacing = 44;
    const offset = (now * (110 + p * 260)) % spacing;
    g.strokeStyle = urgent ? "#fff0bf" : "rgba(255, 80, 112, 0.85)";
    g.lineWidth = 2;
    for (let d = offset + 20; d < len; d += spacing) {
      const cx = x + ux * d,
        cy = y + uy * d;
      const cw = Math.max(4, halfW * 0.65);
      g.beginPath();
      g.moveTo(cx - ux * 8 + nx * cw, cy - uy * 8 + ny * cw);
      g.lineTo(cx, cy);
      g.lineTo(cx - ux * 8 - nx * cw, cy - uy * 8 - ny * cw);
      g.stroke();
    }

    // Center core filament (crackles when imminent)
    if (urgent && !reduced) {
      g.beginPath();
      g.moveTo(x, y);
      const steps = Math.max(8, Math.ceil(len / 28));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const j = Math.sin(i * 41 + now * 80) * (3 + 4 * strobe);
        g.lineTo(x + dx * t + nx * j, y + dy * t + ny * j);
      }
      g.strokeStyle = "#fff7d1";
      g.lineWidth = 2.4;
      g.stroke();
    } else {
      line([x, y], [ex, ey], "#ff1c4c", 2 + 2.5 * p);
    }

    // Muzzle reactor charge orb + swirling converging arcs
    const orbR = 7 + 15 * p + (urgent ? 4 * strobe : 0);
    const og = g.createRadialGradient(x, y, 0, x, y, orbR * 1.9);
    og.addColorStop(0, urgent ? "#ffffff" : "#ffd6a0");
    og.addColorStop(0.45, "rgba(255, 24, 72, 0.88)");
    og.addColorStop(1, "rgba(255, 0, 48, 0)");
    g.beginPath();
    g.arc(x, y, orbR * 1.9, 0, Math.PI * 2);
    g.fillStyle = og;
    g.fill();

    // Swirling intake arcs sucked into muzzle
    for (let i = 0; i < 3; i++) {
      const a0 = now * (3.5 + p * 6) + (i * Math.PI * 2) / 3;
      const ar = orbR * (1.55 - 0.5 * ((now * 2.2 + i * 0.33) % 1));
      g.beginPath();
      g.arc(x, y, ar, a0, a0 + 1.15);
      g.strokeStyle = urgent ? "#fff5c8" : "#ff4d72";
      g.lineWidth = 2.2;
      g.stroke();
    }
    g.restore();
  }

  function drawBossLaserBlast(f) {
    const [x, y] = point(f.p);
    const [ex, ey] = point({
      x: f.p.x + 17 * Math.cos(f.p.a),
      z: f.p.z + 17 * Math.sin(f.p.a),
    });
    const dx = ex - x,
      dy = ey - y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len,
      uy = dy / len;
    const nx = -uy,
      ny = ux;
    const u = Math.max(0, Math.min(1, 1 - f.life / 0.52));
    const fade = Math.max(0, 1 - u * u);
    const flicker = reduced ? 1 : 0.88 + 0.24 * Math.sin(u * 90);
    g.save();
    g.lineCap = "round";

    // Outer crimson atmospheric bloom
    line([x, y], [ex, ey], `rgba(255, 0, 56, ${(0.34 * fade).toFixed(3)})`, 54 * fade * flicker);
    // Mid electric crimson plasma sheath
    line([x, y], [ex, ey], `rgba(255, 36, 78, ${(0.88 * fade).toFixed(3)})`, 24 * fade * flicker);

    // Crackling plasma filament weaving along beam
    if (!reduced) {
      g.beginPath();
      g.moveTo(x, y);
      const steps = Math.max(10, Math.ceil(len / 22));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const wave = Math.sin(i * 1.9 + u * 55) * 11 * fade;
        g.lineTo(x + dx * t + nx * wave, y + dy * t + ny * wave);
      }
      g.strokeStyle = `rgba(255, 224, 150, ${(0.8 * fade).toFixed(3)})`;
      g.lineWidth = 3 * fade;
      g.stroke();
    }

    // Blinding white-hot inner core
    line([x, y], [ex, ey], `rgba(255, 253, 236, ${fade.toFixed(3)})`, 10 * fade);

    // Expanding shock rings spaced along the beam
    for (let i = 1; i <= 5; i++) {
      const dist = (i * 0.16 + u * 0.18) * len;
      if (dist > len) continue;
      const rx = x + ux * dist,
        ry = y + uy * dist;
      const rad = (10 + u * 24) * fade;
      g.beginPath();
      g.ellipse(rx, ry, rad * 0.4, rad, Math.atan2(dy, dx), 0, Math.PI * 2);
      g.strokeStyle = `rgba(255, 240, 190, ${(0.75 * fade).toFixed(3)})`;
      g.lineWidth = 2.2 * fade;
      g.stroke();
    }

    // Intense muzzle starburst flare
    const flareR = (28 + 26 * (1 - u)) * fade;
    const fg = g.createRadialGradient(x, y, 0, x, y, flareR);
    fg.addColorStop(0, `rgba(255, 255, 255, ${fade.toFixed(3)})`);
    fg.addColorStop(0.45, `rgba(255, 110, 80, ${(0.85 * fade).toFixed(3)})`);
    fg.addColorStop(1, "rgba(255, 0, 54, 0)");
    g.beginPath();
    g.arc(x, y, flareR, 0, Math.PI * 2);
    g.fillStyle = fg;
    g.fill();
    g.restore();
  }

  function drawFissure(f, now, pxPerUnit) {
    const [ax, ay] = point({ x: f.ax, z: f.az });
    const [bx, by] = point({ x: f.bx, z: f.bz });
    const active = now >= f.activeAt;
    const wPx = f.width * pxPerUnit;
    const dx = bx - ax,
      dy = by - ay;
    const nx = -dy / (Math.hypot(dx, dy) || 1);
    const ny = dx / (Math.hypot(dx, dy) || 1);
    const fade = Math.min(1, Math.max(0, (f.end - now) / 0.8));
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    const drawJagged = (width, color, amp) => {
      g.beginPath();
      g.moveTo(ax, ay);
      for (let i = 1; i < 6; i++) {
        const u = i / 6;
        const j = Math.sin(i * 19 + f.x * 7) * amp;
        g.lineTo(ax + dx * u + nx * j, ay + dy * u + ny * j);
      }
      g.lineTo(bx, by);
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    };
    if (!active) {
      const p = Math.max(0, Math.min(1, (now - f.start) / (f.activeAt - f.start)));
      const pulse = 0.5 + 0.5 * Math.sin(now * 24);
      drawJagged(wPx * 0.7, `rgba(255, 68, 24, ${(0.18 + 0.25 * p).toFixed(2)})`, 5);
      drawJagged(2.5 + 2 * p, `rgba(255, 200, 90, ${(0.55 + 0.45 * pulse).toFixed(2)})`, 5);
    } else {
      const pulse = 0.85 + 0.15 * Math.sin(now * 16 + f.x);
      drawJagged(wPx * 1.45 * pulse, `rgba(180, 22, 16, ${(0.55 * fade).toFixed(2)})`, 6);
      drawJagged(wPx * 0.9 * pulse, `rgba(255, 96, 20, ${(0.92 * fade).toFixed(2)})`, 6);
      drawJagged(Math.max(3, wPx * 0.34), `rgba(255, 240, 145, ${(0.95 * fade).toFixed(2)})`, 4);
    }
    g.restore();
  }

  function drawEmpStorm(s, now, pxPerUnit) {
    const [x, y] = point(s);
    const r = s.radius * pxPerUnit;
    const fade = Math.min(1, Math.min((now - s.start) / 0.5, (s.end - now) / 0.8));
    g.save();
    g.globalAlpha = Math.max(0, fade);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(130, 80, 255, 0.34)");
    grad.addColorStop(0.7, "rgba(62, 150, 255, 0.18)");
    grad.addColorStop(1, "rgba(170, 90, 255, 0.45)");
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();

    // Rotating electric perimeter
    g.save();
    g.translate(x, y);
    g.rotate(-now * 2.4);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.setLineDash([12, 8]);
    g.lineWidth = 2.4;
    g.strokeStyle = "#b58cff";
    g.stroke();
    g.restore();

    // Interior crackling arcs
    if (!reduced) {
      const phase = Math.floor(now * 14);
      for (let i = 0; i < 2; i++) {
        const a1 = phase * 2.1 + i * 3.1;
        const a2 = a1 + 2.3;
        lightning(
          [x + Math.cos(a1) * r * 0.72, y + Math.sin(a1) * r * 0.72],
          [x + Math.cos(a2) * r * 0.72, y + Math.sin(a2) * r * 0.72],
          0.12,
        );
      }
    }
    g.restore();
  }

  function drawSandstorm(wind, now) {
    const fade = Math.min(
      1,
      Math.min((now - wind.start) / 0.8, (wind.end - now) / 1.0),
    );
    if (fade <= 0) return;
    // Project wind direction into screen space
    const p0 = point({ x: 0, z: 0 });
    const p1 = point({ x: wind.x, z: wind.z });
    const dx = p1[0] - p0[0],
      dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len,
      uy = dy / len;
    const nx = -uy,
      ny = ux;
    g.save();
    g.fillStyle = `rgba(218, 146, 72, ${(0.14 * fade).toFixed(3)})`;
    g.fillRect(0, 0, w, h);
    g.lineCap = "round";
    const span = Math.hypot(w, h);
    for (let i = 0; i < 26; i++) {
      const lane = ((i + 0.5) / 26 - 0.5) * span;
      const speed = 360 + (i % 5) * 90;
      const travel = ((now * speed + i * 197) % (span + 180)) - span * 0.5 - 90;
      const sx = w / 2 + nx * lane + ux * travel;
      const sy = h / 2 + ny * lane + uy * travel;
      const streak = 55 + (i % 4) * 28;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + ux * streak, sy + uy * streak);
      g.lineWidth = 1.4 + (i % 3) * 0.8;
      g.strokeStyle =
        i % 3 === 0
          ? `rgba(255, 232, 180, ${(0.34 * fade).toFixed(2)})`
          : `rgba(240, 178, 102, ${(0.28 * fade).toFixed(2)})`;
      g.stroke();
    }
    g.restore();
  }

  function drawSapperBlast(b, now, pxPerUnit) {
    const [x, y] = point(b);
    const r = b.radius * pxPerUnit;
    const p = Math.max(0, Math.min(1, (now - b.start) / (b.end - b.start)));
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = `rgba(255, 52, 36, ${(0.18 + 0.35 * p).toFixed(2)})`;
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = p > 0.65 ? "#fff0bf" : "#ff5a43";
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * p, 0, Math.PI * 2);
    g.lineWidth = 2;
    g.strokeStyle = "#ffd351";
    g.stroke();
    g.restore();
  }

  return {
    clear() {
      events = [];
      tankFlash = hqFlash = 0;
      dirty = true;
    },
    flash(who) {
      if (who === "tank") tankFlash = 0.35;
      else if (who === "hq") hqFlash = 0.35;
    },
    add(kind, p, data) {
      events.push({
        kind,
        p: { ...p },
        data: kind === "arc" ? { x: data.x, z: data.z } : data,
        life:
          kind === "number"
            ? 0.52
            : kind === "laser"
              ? 0.52
              : kind === "strike"
                ? 0.72
                : 0.16,
      });
    },
    draw(run, dt) {
      tankFlash = Math.max(0, tankFlash - dt);
      hqFlash = Math.max(0, hqFlash - dt);
      const hasContent =
        !!run &&
        (run.p.health > 0 ||
          run.base.health > 0 ||
          run.activeStrikes?.length > 0 ||
          run.blasts?.length > 0 ||
          run.fissures?.length > 0 ||
          run.storms?.length > 0 ||
          !!run.wind ||
          events.length > 0 ||
          run.enemies.some((e) => e.boss || e.type === 7 || e.shielded) ||
          run.items.some((i) => i.kind !== "xp"));
      if (!hasContent) {
        if (dirty) {
          g.clearRect(0, 0, w, h);
          dirty = false;
        }
        return;
      }
      g.clearRect(0, 0, w, h);
      dirty = true;
      const pxPerUnit = w / (2 * camera.camera.right);
      if (run.fissures?.length) {
        for (const f of run.fissures) drawFissure(f, run.t, pxPerUnit);
      }
      if (run.storms?.length) {
        for (const s of run.storms) drawEmpStorm(s, run.t, pxPerUnit);
      }
      if (run.activeStrikes?.length) {
        for (const s of run.activeStrikes)
          drawStrikeTelegraph(s, run.t, pxPerUnit);
      }
      if (run.blasts?.length) {
        for (const b of run.blasts) drawSapperBlast(b, run.t, pxPerUnit);
      }
      // Shieldbearer auras & shielded enemy rings
      for (const e of run.enemies) {
        if (e.type === 7) {
          const [sx, sy] = point(e);
          const ar = 1.45 * pxPerUnit;
          g.save();
          g.beginPath();
          g.arc(sx, sy, ar, 0, Math.PI * 2);
          g.fillStyle = "rgba(102, 240, 255, 0.08)";
          g.fill();
          g.setLineDash([8, 6]);
          g.lineWidth = 2;
          g.strokeStyle = "rgba(154, 130, 255, 0.72)";
          g.stroke();
          g.restore();
        } else if (e.shielded) {
          const [ex, ey] = point(e);
          g.save();
          g.beginPath();
          g.arc(ex, ey, Math.max(12, pxPerUnit * 0.34), 0, Math.PI * 2);
          g.lineWidth = 2;
          g.strokeStyle = "rgba(102, 240, 255, 0.78)";
          g.stroke();
          g.restore();
        }
      }
      if (run.base.health > 0) {
        const [bx, by] = point(run.base);
        healthBar(
          bx,
          by - Math.max(30, pxPerUnit * 0.62),
          58,
          7,
          run.base.health / run.base.max,
          "#51ffe1",
          hqFlash,
        );
      }
      if (run.p.health > 0) {
        const [px, py] = point(run.p);
        const [barX, barTop] = healthBar(
          px,
          py - Math.max(24, pxPerUnit * 0.48),
          46,
          6,
          run.p.health / run.p.max,
          "#ffd351",
          tankFlash,
        );
        const statuses = [];
        if (run.standUntil > run.t) statuses.push(["LAST STAND ×2", "#ff7a59"]);
        else if (run.dodgeUntil > run.t) statuses.push(["DODGE ×2", "#51ffe1"]);
        else if (run.blitz > run.t) statuses.push(["BLITZ ×2", "#ffe43b"]);
        if (run.p.shield > 0)
          statuses.push(["RAM " + Math.ceil(run.p.shield) + "s", "#60ffff"]);
        if (run.charged) statuses.push(["⚡ +30%", "#51ffe1"]);
        if (run.empJammed) statuses.push(["⚡ EMP", "#c084ff"]);
        if (run.lavaSlow) statuses.push(["🔥 BURN", "#ff6b35"]);
        statusPills(barX, barTop, statuses);
      }
      for (const e of run.enemies)
        if (e.boss) {
          const [x, y] = point(e);
          if (e.beam) drawBossBeamCharge(e, run.t);
          const top = Math.max(6, y - 38);
          line([x - 26, top], [x + 26, top], "#300d24", 7);
          line(
            [x - 25, top],
            [x - 25 + (50 * e.health) / e.max, top],
            "#ff2650",
            5,
          );
        }
      for (const i of run.items)
        if (i.kind !== "xp") {
          const [x, y] = point(i);
          label(
            i.kind === "chest"
              ? "REWARD"
              : i.kind === "rescue"
                ? "SOS +"
                : "REPAIR",
            Math.min(w - 49, Math.max(49, x)),
            y - 23,
            12,
            "#fff694",
          );
        }
      for (const f of events) {
        if (f.kind === "strike") {
          drawStrikeBlast(f, pxPerUnit);
        } else if (f.kind === "laser") {
          drawBossLaserBlast(f);
        } else if (f.kind === "number") {
          const [x, y] = point(f.p);
          g.globalAlpha = Math.min(1, f.life * 5);
          label(
            f.data.n,
            x,
            y - 12 - (0.52 - f.life) * 58,
            f.data.crit ? 28 : 18,
            f.data.crit ? "#ffe43b" : "white",
          );
          g.globalAlpha = 1;
        } else {
          const [x, y] = point(f.p);
          lightning([x, y], point(f.data), f.life);
        }
        f.life -= dt;
      }
      events = events.filter((f) => f.life > 0);
      if (run.wind) drawSandstorm(run.wind, run.t);
    },
  };
}
