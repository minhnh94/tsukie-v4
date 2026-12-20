import { missions, settle } from "./missions.js";
import { controls } from "./touch";
import { enableAudio, muteAudio, play, chime, thump } from "./sound";
import { Run } from "./simulation";
import { view } from "./view";
import { overlay } from "./overlay";
import { cards, instant, pairs, shop, slots } from "./upgrades";
import { collapse } from "./collapse";

const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

export function mountGame(root, { onExit } = {}) {
  const el = (id) => root.querySelector("#" + id);
  const backBtn = el("back-to-games");
  const exit = () => onExit?.();
  if (backBtn) {
    backBtn.hidden = !onExit;
    backBtn.onclick = exit;
  }

  const dom = {
    baseBar: el("baseBar"),
    hpBar: el("hpBar"),
    xp: el("xp"),
    combo: el("combo"),
    kills: el("kills"),
    level: el("level"),
    time: el("time"),
    meters: el("meters"),
    charge: el("charge"),
    notice: el("notice"),
    fx: el("fx"),
  };
  const barCache = { baseBar: -1, hpBar: -1, xp: -1, combo: -1 };
  const textCache = Object.create(null);

  function write(id, value) {
    const str = String(value);
    if (textCache[id] === str) return;
    const node = dom[id] || el(id);
    if (node) {
      if (node.textContent !== str) node.textContent = str;
      textCache[id] = str;
    }
  }

  let graphics;
  try {
    graphics = view(el("world"));
  } catch (e) {
    write("summary", "Enable WebGL 2 to play.");
    write("play", "UNAVAILABLE");
    console.error(e);
    return {
      show() {},
      hide() {},
    };
  }

  const fx = overlay(el("fx"), graphics.arenaView);
  const pad = controls(root, el("arena"), graphics.arenaView);
  let run = null,
    mode = "title",
    last = 0,
    stop = 0,
    until = 0,
    advance,
    afterglow = 0,
    victoryTime = 0,
    beatIndex = 0,
    beat = 0,
    active = false,
    rafId = 0;

  const meta = { scrap: 0, chassis: "standard", best: 0 };
  try {
    Object.assign(meta, JSON.parse(localStorage.getItem("defense.workshop")));
    meta.best = Math.max(
      meta.best,
      Number(localStorage.getItem("defense.best")) || 0,
    );
  } catch {}
  let tier = Math.min(missions.length - 1, (meta.cleared || 0) + 1);

  function save() {
    try {
      localStorage.setItem("defense.workshop", JSON.stringify(meta));
      localStorage.setItem("defense.best", meta.best);
    } catch {}
    write("wallet", meta.scrap + " SCRAP");

    write("play", tier ? "MISSION " + tier + " · 3:00" : "ENDLESS");
    write(
      "record",
      "★ " + (meta.cleared || 0) + " / " + (missions.length - 1) + " CLEARED",
    );
    write("sound", meta.mute ? "OFF" : "SFX");
  }

  function change(next) {
    mode = root.dataset.mode = next;
    pad.reset();
    el("panel").hidden = ["playing", "title", "ending", "victory"].includes(
      next,
    );
    el("options").replaceChildren();
    el("panel").firstElementChild.scrollTop = 0;
    el("notice").hidden = next !== "playing";
  }

  function panel(next, tag, title) {
    change(next);
    write("tag", tag);
    write("heading", title);
  }

  function button(name, fn, desc, icon, primary = false) {
    const b = document.createElement("button");
    b.textContent = name;
    if (desc) {
      const symbol = document.createElement("em"),
        detail = document.createElement("span");
      symbol.textContent = icon;
      detail.textContent = desc;
      b.prepend(symbol);
      b.append(detail);
    }
    b.disabled = !fn;
    b.onclick = fn;
    if (primary) b.className = "primary";
    el("options").append(b);
  }

  function selectMode() {
    const back = mode;
    panel("select", "Defend HQ · Stay alive", "Choose a run");
    button("Endless", () => start(0), "Best " + clock(meta.best), "∞");
    for (let i = 1; i < missions.length; i++) {
      const [name, modifier] = missions[i];
      const unlocked = i <= (meta.cleared || 0) + 1;
      button(
        name,
        unlocked ? () => start(i) : null,
        modifier,
        unlocked ? String(i) : "–",
      );
    }
    button("Back", () => (back === "title" ? change("title") : results()));
  }

  function workshop() {
    const back = mode;
    function render() {
      panel("shop", meta.scrap + " SCRAP", "Workshop");
      button(
        tier ? "MISSION " + tier : "ENDLESS",
        () => start(tier),
        null,
        null,
        true,
      );
      button("Back", () => (back === "title" ? change("title") : results()));
      for (const [k, [name, desc, base, max]] of Object.entries({
        ...shop,
        standard: ["Scout", "Balanced starter", 0, 1],
      })) {
        const rank = k === "standard" ? 1 : meta[k] || 0,
          cost = base * (rank + 1);
        const equip = max === 1 && rank;
        const label = equip
          ? meta.chassis === k
            ? "EQUIPPED"
            : "EQUIP"
          : rank === max
            ? "MAX"
            : cost + " SCRAP";
        const buy = () => {
          if (!equip) {
            meta.scrap -= cost;
            meta[k] = rank + 1;
          }
          if (max === 1) meta.chassis = k;
          save();
          render();
        };
        button(
          name + " · " + label,
          equip || (rank < max && meta.scrap >= cost) ? buy : null,
          desc,
          max === 1 ? "◆" : rank + "/" + max,
        );
      }
    }
    render();
  }

  function notify(msg, duration = 1.55) {
    write("notice", msg);
    until = run.t + duration;
  }

  function effect(kind, p, data) {
    const sound = !meta.mute;
    if (kind === "victory") {
      graphics.burst("boom", p);
      if (sound) chime([392, 494, 587, 784, 988, 1175, 1568]);
      return;
    }
    if (kind === "dodge") {
      if (sound) chime([760, 1140]);
      return;
    }
    if (["stand", "rescue", "relief"].includes(kind)) {
      notify(
        {
          stand: "LAST STAND · GET REPAIR",
          rescue: "TANK + HQ REPAIRED",
          relief: "REGROUP · ARMOR RESTORED",
        }[kind],
        2,
      );
      if (sound) chime([330, 494, 659]);
      return;
    }
    if (["number", "arc", "laser"].includes(kind)) {
      fx.add(kind, p, data);
      if (kind === "laser" && sound) thump(true);
      return;
    }
    if (kind === "xp") {
      graphics.burst(kind, p);
      if (sound) chime([440 * Math.pow(2, (run.xp % 10) / 10)]);
      return;
    }
    if (kind === "fusion") {
      notify("EVOLVED · " + p, 3);
      if (!sound) return;
      chime([392, 523, 659, 784, 1046]);
      return;
    }

    if (kind === "boss") {
      notify(
        run.tier && run.remaining <= 30
          ? "FINAL ASSAULT"
          : run.phase && run.t % 180 < 0.1
            ? "BOSS + SPEEDERS"
            : "BOSS INBOUND",
      );
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        el("fx").animate(
          [{ boxShadow: "inset 0 0 95px #ff1538" }, { boxShadow: "none" }],
          650,
        );
      if (sound) chime([440, 880, 440, 880]);
      return;
    }
    if (kind === "loot")
      notify(
        p ? (cards[p] || instant[p])[0] + " · +10 Scrap" : "Repair · +10 Scrap",
      );
    if (kind === "pulse" || kind === "loot") {
      if (sound) chime([330, 660, 990]);
      return;
    }
    if (kind === "edge" || kind === "shellImpact") {
      graphics.burst(kind, p);
      if (sound && kind === "shellImpact") play("impact", 0.34, 1.07);
      return;
    }
    if (kind === "slam") stop = 0.03;
    if (kind === "hit" && p === run.p)
      el("hpBar").parentElement.animate(
        [{ background: "#ff6438" }, { background: "transparent" }],
        400,
      );
    graphics.burst(kind, p);
    if (sound) {
      if (kind === "fire" || kind === "boom") thump(kind === "boom");
      play(
        kind === "hit" ? "impact" : kind === "rupture" ? "boom" : kind,
        kind === "fire" ? 0.17 : 0.38,
        0.94 + Math.random() * 0.12,
      );
    }
  }

  function start(selected) {
    tier = selected;
    if (!meta.mute) enableAudio();
    fx.clear();
    run = new Run(effect, { ...meta, tier });
    afterglow = beatIndex = 0;
    until = stop = beat = 0;
    write("notice", "");
    change("playing");
    if (tier) notify(tier === 1 ? "DEFEND HQ · 3:00" : missions[tier][1], 2.5);
    hud();
  }

  function draft() {
    const owned = Object.keys(run.skills);
    panel(
      "draft",
      "Level " + run.level + " · " + owned.length + "/" + slots + " weapons",
      "Pick an upgrade",
    );
    if (!meta.mute) chime([523, 659, 784, 1046]);
    for (const k of run.draft) {
      const [name, desc, icon] = cards[k] || instant[k],
        rank = (run.skills[k] || 0) + 1;
      const [a, b, fusion] = pairs.find(([a, b]) => k === a || k === b) || [];
      const other = k === a ? b : a;
      button(
        name + (instant[k] ? "" : " · " + rank + "/3"),
        () => {
          run.choose(k);
          change("playing");
          if (!meta.mute) play("upgrade");
        },
        run.skills[other]
          ? desc + " · Pair with " + cards[other][0] + " for " + fusion
          : desc,
        icon,
      );
    }
    if (run.rerolls && !run.draft.every((k) => instant[k]))
      button("REROLL × " + run.rerolls, () => {
        run.reroll();
        draft();
      });
  }

  function pause() {
    if (mode === "paused") {
      if (!meta.mute) enableAudio();
      change("playing");
      return;
    }
    if (mode !== "playing") return;
    panel("paused", missions[tier][0] + " · " + run.score + " KO", "Paused");
    button("RESUME", pause, null, null, true);
    button("End run & collect Scrap", finish);
    if (onExit) button("Back to games", exit);
  }

  function finish() {
    settle(run, meta);
    if (run.won) tier = Math.min(missions.length - 1, run.tier + 1);
    save();
    results();
    if (!run.won && !meta.mute) chime([330, 247, 165]);
  }

  function results() {
    const stats = run.score + " KO · +" + run.scrap + " Scrap";
    if (run.tier) {
      const result = run.won
        ? "Mission " + run.tier + " clear"
        : !run.over
          ? "Run ended"
          : run.base.health <= 0
            ? "HQ lost"
            : "Tank lost";
      panel("over", stats, result);
      const detail = document.createElement("p");
      detail.textContent = run.won
        ? run.tier === missions.length - 1
          ? "All missions cleared"
          : "Next · " + missions[tier][0] + " — " + missions[tier][1]
        : clock(Math.ceil(run.remaining)) + " left";
      el("options").append(detail);
    } else {
      panel(
        "over",
        stats +
          " · " +
          (run.delta > 0
            ? "New best +" + run.delta + "s"
            : Math.abs(run.delta) + "s from best"),
        clock(run.t),
      );
    }
    button(
      run.won && tier > run.tier ? "NEXT MISSION" : "PLAY AGAIN",
      () => start(tier),
      null,
      null,
      true,
    );
    button("WORKSHOP · " + meta.scrap + " SCRAP", workshop);
    button("Choose mode", selectMode);
    if (onExit) button("Back to games", exit);
  }

  function hud() {
    const bar = (id, n) => {
      const v = Math.max(0, n);
      if (Math.abs(v - barCache[id]) < 0.001) return;
      barCache[id] = v;
      dom[id].style.transform = "scaleX(" + v + ")";
    };
    bar("baseBar", run.base.health / run.base.max);
    bar("hpBar", run.p.health / run.p.max);
    bar("xp", run.progress);
    bar("combo", run.combo / 2);
    write("kills", run.score + " KO ×" + run.multiplier);
    write("level", "LV " + run.level);
    write("time", clock(tier ? Math.ceil(run.remaining) : run.t));
    dom.time.classList.toggle("urgent", !!tier && run.remaining <= 30);
    dom.meters.classList.toggle(
      "critical",
      run.p.health / run.p.max < 0.2 || run.base.health / run.base.max < 0.2,
    );
    write(
      "charge",
      run.standUntil > run.t
        ? "LAST STAND ×2"
        : run.dodgeUntil > run.t
          ? "DODGE ×2"
          : run.blitz > run.t
            ? "BLITZ ×2"
            : run.p.shield > 0
              ? "RAM · " + Math.ceil(run.p.shield) + "s"
              : run.charged
                ? "⚡ +30% FIRE"
                : "",
    );
    if (tier && run.remaining <= 5 && run.remaining > 0)
      write("notice", Math.ceil(run.remaining));
    else if (run.t >= until) write("notice", "");
  }

  el("pause").onclick = pause;
  el("shop").onclick = workshop;
  el("sound").onclick = () => {
    meta.mute = !meta.mute;
    if (meta.mute) muteAudio();
    else enableAudio();
    save();
  };
  el("play").onclick = () => start(tier);
  el("modes").onclick = selectMode;
  window.addEventListener("blur", () => {
    if (active && mode === "playing") pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && active && mode === "playing") pause();
  });

  function schedule() {
    if (active && !rafId) rafId = requestAnimationFrame(frame);
  }

  function frame(ms) {
    rafId = 0;
    if (!active) return;
    const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0;
    last = ms;
    let animate =
      mode === "title" ||
      mode === "playing" ||
      mode === "ending" ||
      mode === "victory";
    if (mode === "over" && afterglow > 0) {
      afterglow -= dt;
      animate = true;
    }
    let step = dt;
    if (mode === "playing") {
      if (stop > 0) {
        stop -= dt;
        step = 0;
      } else {
        const input = pad.read(run.p);
        const count = Math.ceil(dt * 120);
        for (let i = 0; i < count; i++) {
          run.tick(dt / count, input);
          if (stop > 0) break;
        }
        hud();
        if (run.t >= beat) {
          const finale = tier && run.remaining <= 30;
          beat =
            run.t +
            (finale
              ? 0.28 + run.remaining * 0.01
              : 0.6 / (1 + run.phase * 0.16));
          if (finale && !meta.mute) {
            thump(true);
            chime([
              [147, 220, 294, 330, 147, 220, 392, 330][beatIndex++ % 8],
            ]);
          }
          if (!meta.mute && run.phase) thump(false);
        }
        if (run.won) {
          victoryTime = 0;
          change("victory");
          run.enemies = [];
          run.shots = [];
          run.strike = null;
          run.pulse = run.t;
        } else if (run.over) {
          if (!run.base.health) {
            advance = collapse(effect);
            change("ending");
          } else {
            afterglow = 1.65;
            effect("boom", run.p);
            finish();
          }
        } else if (run.draft) draft();
      }
    } else if (mode === "victory") {
      victoryTime += dt;
      run.pulse = run.t - victoryTime * 0.53;
      if (victoryTime >= 0.8) finish();
    } else if (mode === "ending") {
      const state = advance(dt);
      if (state.slow) step *= 0.44;
      if (state.finished) finish();
    }
    if (animate) {
      graphics.draw(run, ms / 1000, step);
      fx.draw(run, step);
    }
    schedule();
  }

  if (matchMedia("(pointer:fine)").matches)
    write("summary", "Hold left click to drive · Collect teal gems");
  save();
  el("play").disabled = false;

  return {
    show() {
      if (active) return;
      active = true;
      last = 0;
      pad.reset();
      save();
      schedule();
    },
    hide() {
      if (!active) return;
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      pad.reset();
      if (mode === "playing") pause();
      else if (mode === "ending" || mode === "victory") finish();
      muteAudio();
    },
  };
}
