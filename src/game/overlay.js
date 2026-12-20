// Screen-space feedback shares the arena camera, including portrait rotation.
export function overlay(canvas, camera) {
  const g = canvas.getContext("2d");
  let events = [],
    w,
    h,
    dirty = true;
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
  return {
    clear() {
      events = [];
      dirty = true;
    },
    add(kind, p, data) {
      events.push({
        kind,
        p: { ...p },
        data: kind === "arc" ? { x: data.x, z: data.z } : data,
        life: kind === "number" ? 0.52 : 0.16,
      });
    },
    draw(run, dt) {
      const hasContent =
        !!run &&
        (!!run.strike ||
          events.length > 0 ||
          run.enemies.some((e) => e.boss) ||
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
      if (run.strike) {
        const [x, y] = point(run.strike);
        const radius = (run.strike.radius * Math.min(w, h)) / 7.18;
        g.beginPath();
        g.arc(x, y, radius, 0, Math.PI * 2);
        g.fillStyle = "#c9002344";
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "#ff163e";
        g.stroke();
        g.beginPath();
        g.arc(
          x,
          y,
          (radius * Math.max(0, run.strike.end - run.t)) /
            (run.strike.end - run.strike.start),
          0,
          Math.PI * 2,
        );
        g.strokeStyle = "#fff0bf";
        g.stroke();
        line([x - 5, y], [x + 5, y], "#cb001f", 3);
        line([x, y - 5], [x, y + 5], "#cb001f", 3);
      }
      for (const e of run.enemies)
        if (e.boss) {
          const [x, y] = point(e);
          if (e.beam) {
            const end = point({
              x: e.x + Math.cos(e.a) * 17,
              z: e.z + Math.sin(e.a) * 17,
            });
            line([x, y], end, "#fc003b55", 15);
            line([x, y], end, "#ff1246", 3);
          }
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
        const [x, y] = point(f.p);
        if (f.kind === "number") {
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
          const laser = f.kind === "laser";
          const end = laser
            ? point({
                x: f.p.x + 17 * Math.cos(f.p.a),
                z: f.p.z + 17 * Math.sin(f.p.a),
              })
            : point(f.data);
          if (laser) {
            line([x, y], end, "#fa003c66", 19);
            line([x, y], end, "#ff2143", 9);
            line([x, y], end, "#fff7d1", 3);
          } else lightning([x, y], end, f.life);
        }
        f.life -= dt;
      }
      events = events.filter((f) => f.life > 0);
    },
  };
}
