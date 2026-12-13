import { collapse } from "./collapse";
import { mobileControls } from "./touch";
import { enableAudio, muteAudio, play, chime } from "./sound";
import { colors } from "./effects";
import { Run, hp } from "./simulation";
import { view } from "./view";

const root = document.querySelector("#defense");
const el = (id) => root.querySelector("#" + id);
const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function write(id, value) {
  if (el(id).textContent !== String(value)) el(id).textContent = value;
}
let graphics;
try {
  graphics = view(root.querySelector("canvas"));
} catch (e) {
  write("summary", "Enable WebGL 2 to play in this browser.");
  write("play", "UNAVAILABLE");
  throw e;
}
let run = null,
  mode = "title",
  last = 0,
  best = 0,
  notice = "",
  until = 0,
  muted = false,
  reward,
  advanceCollapse;
const keys = new Set();
try {
  best = Number(localStorage.getItem("defense.best")) || 0;
} catch {}
write("best", clock(best));

const touch = mobileControls(
  el("stick"),
  el("fire"),
  el("fireHint"),
  () => run.queueFire(),
  () => {
    if (!muted) chime([659, 988]);
  },
);
const rewards = ["UPGRADED", "HQ REPAIRED", "INVINCIBLE", "+1 LIFE"];
const samples = ["upgrade", "repair", "shield", "life"];
function effect(kind, point, type) {
  if (kind === "drop") {
    if (!muted) chime([659, 880]);
    return;
  }
  if (kind === "pickup") {
    reward = { x: point.x, z: point.z, start: run.t };
    graphics.collect(point, type);
    if (type === 1) graphics.collect(run.base, type);
    write("reward", rewards[type]);
    el("reward").style.color = "#" + colors[type].toString(16).padStart(6, "0");
    if (!muted) play(samples[type], 0.52);
    return;
  }
  graphics.burst(kind, point);
  if (kind === "hit") {
    notice = point === run.p ? "TANK HIT" : "HQ HIT";
    until = run.t + 0.52;
    if (!muted) play("impact", 0.5, 0.71);
    return;
  }
  if (kind === "collapse" || kind === "rupture") {
    if (!muted) {
      if (kind === "collapse") play("collapse", 0.94);
      else play("boom", 0.32, 1.2 + Math.random() * 0.4);
    }
    return;
  }
  const volume = { fire: 0.6, enemyFire: 0.19, impact: 0.24, boom: 0.67 }[kind];
  if (!muted && volume) play(kind, volume, 0.94 + Math.random() * 0.12);
}
function change(next) {
  mode = root.dataset.mode = next;
  keys.clear();
  touch.reset();
  if (run) run.p.queued = false;
  if (mode === "destroying") {
    advanceCollapse = collapse(effect);
    return;
  }
  if (mode === "playing") {
    root.focus({ preventScroll: true });
    root.scrollIntoView({ block: "nearest" });
    return;
  }
  if (mode === "title") {
    run = null;
    write("summary", "Protect your HQ. Survive the onslaught.");
    write("play", "PLAY NOW");
  } else {
    const record = mode === "over" && Math.floor(run.t) > best;
    if (record) {
      best = Math.floor(run.t);
      write("best", clock(best));
      try {
        localStorage.setItem("defense.best", String(best));
      } catch {}
    }
    write(
      "result",
      mode === "paused" ? "PAUSED" : record ? "NEW BEST" : "GAME OVER",
    );
    write(
      "summary",
      (run.over || "Run paused") +
        "  ·  " +
        clock(run.t) +
        "  ·  " +
        run.score +
        " KOs",
    );
    write("play", mode === "paused" ? "RESUME" : "RETRY");
  }
}
function start() {
  if (!muted) enableAudio();
  if (mode !== "paused") {
    run = new Run(effect);
    until = 0;
    reward = null;
    write("reward", "");
    if (!muted) chime([330, 495, 660]);
  }
  change("playing");
  hud();
  graphics.draw(run, performance.now() / 1000, 0);
}
function pause() {
  if (mode === "playing") change("paused");
}
const briefing = el("briefing");
el("play").onclick = () => {
  if (mode !== "title") return start();
  if (!muted) enableAudio();
  briefing.showModal();
};
el("deploy").onclick = () => {
  briefing.close();
  start();
};
el("pause").onclick = pause;
el("menu").onclick = () => change("title");
el("sound").onclick = () => {
  muted = !muted;
  el("waves").setAttribute(
    "d",
    muted ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14",
  );
  el("sound").setAttribute("aria-label", muted ? "Unmute" : "Mute");
  if (muted) muteAudio();
  else {
    enableAudio();
    chime([660]);
  }
  root.focus({ preventScroll: true });
};
el("expand").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (root.classList.contains("expanded"))
    root.classList.remove("expanded");
  else
    try {
      await root.requestFullscreen();
    } catch {
      root.classList.add("expanded");
    }
  root.focus({ preventScroll: true });
};
const controls = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
];
window.addEventListener("keydown", (e) => {
  if (
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.target.matches("input,textarea,[contenteditable=true]")
  )
    return;
  if (briefing.open) return;
  if (e.code === "Escape") root.classList.remove("expanded");
  if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
    if (mode === "paused" && e.code === "KeyP") start();
    else pause();
  }
  if (mode !== "playing" || !controls.includes(e.code)) return;
  e.preventDefault();
  if (e.code === "Space" && !e.repeat) run.queueFire();
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", pause);
matchMedia("(orientation: portrait)").addEventListener("change", () => {
  if (mode === "playing" && !document.fullscreenElement)
    root.scrollIntoView({ block: "nearest" });
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
function health(id, fraction) {
  const bar = el(id);
  const percent = Math.round(fraction * 100);
  if (bar.parentElement.getAttribute("aria-valuenow") === String(percent))
    return;
  bar.parentElement.setAttribute("aria-valuenow", String(percent));
  bar.style.width = percent + "%";
  bar.style.backgroundColor =
    fraction > 0.55 ? "#49e695" : fraction > 0.25 ? "#ffca36" : "#ff5262";
}
function placeLabel(label, point, offset) {
  const { x, y } = graphics.arenaView.project(point);
  if (graphics.arenaView.portrait) offset /= 2;
  label.style.left = Math.max(14, Math.min(86, x)) + "%";
  label.style.top = (y < offset + 6 ? y + offset : y - offset) + "%";
}
const down = (a, b) => Number(keys.has(a) || keys.has(b));
function hud() {
  const { p, t, lives, score, base } = run;
  health("baseBar", base.health / 200);
  health("hpBar", p.health / hp[p.level]);
  write("lives", lives);
  write("level", p.level + 1);
  write("score", score);
  write("time", clock(t));
  const active = p.shield > 0 && p.health > 0;
  write("shieldTime", active ? "◆ " + Math.ceil(p.shield) + "s" : "");
  if (active) {
    placeLabel(el("shieldTime"), p, 14);
    el("shieldTime").classList.toggle(
      "urgent",
      p.shieldDuration === 10 && p.shield <= 3,
    );
  }
  if (reward) {
    const age = t - reward.start;
    if (age >= 1.25) {
      reward = null;
      write("reward", "");
    } else {
      placeLabel(el("reward"), reward, 24 + age * 6);
      el("reward").style.opacity = Math.min(1, (1.25 - age) * 4);
    }
  }
  write(
    "status",
    p.respawn
      ? "RESPAWNING"
      : until > t
        ? notice
        : p.slow
          ? "SLOWED " + Math.ceil(p.slow) + "s"
          : "",
  );
}
let visible = true,
  lastRender = -Infinity;
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible) pause();
}).observe(root);
function finish() {
  change("over");
  if (!muted) chime([330, 247, 165]);
}
function frame(ms) {
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  if (
    visible &&
    (mode === "playing" ||
      mode === "destroying" ||
      ms - lastRender >= 1000 / 30)
  ) {
    lastRender = ms;
    if (mode === "playing") {
      const pad = touch.read(ms, graphics.arenaView.heading(run.p.a));
      const input = {
        drive: down("ArrowUp", "KeyW") - down("ArrowDown", "KeyS"),
        turn: down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA"),
        ...pad.movement,
        fire: pad.fire || keys.has("Space"),
      };
      const steps = Math.ceil(dt * 120);
      for (let i = 0; i < steps; i++) run.tick(dt / steps, input);
      hud();
      if (run.over) {
        if (run.base.health === 0) change("destroying");
        else finish();
      }
    }
    let animationDt = mode === "paused" ? 0 : dt;
    if (mode === "destroying") {
      const { slow, finished } = advanceCollapse(dt);
      if (slow) animationDt *= 0.44;
      if (finished) finish();
    }
    graphics.draw(run, ms / 1000, animationDt);
  }
  requestAnimationFrame(frame);
}
change("title");
el("play").disabled = false;
requestAnimationFrame(frame);
