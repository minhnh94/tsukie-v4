import { traverse } from "./motion.js";
import { duration, wave } from "./missions.js";
import { draw, pairs, instant, slots, cards } from "./upgrades.js";
// Scale motion and attack cadence while keeping the clock in real seconds.
const pace = 0.7;
const draftInterval = 25;
const bossTimes = [45, 105, 150];
export const X = 6.8,
  Z = 3.4;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const clamp = (v, r) => Math.min(r, Math.max(-r, v));
function move(p, a, d) {
  p.x += Math.cos(a) * d;
  p.z += Math.sin(a) * d;
}
function confine(p) {
  p.x = clamp(p.x, X - 0.32);
  p.z = clamp(p.z, Z - 0.32);
}
export class Run {
  constructor(effect = () => {}, meta = {}) {
    this.effect = effect;
    this.meta = { ...meta };
    this.tier = meta.tier ?? 1;
    this.won = false;
    this.nextStrike = 19;
    this.strikes = 0;
    this.dodgeUntil = 0;
    this.standUntil = 0;
    this.base = {
      x: 0,
      z: 0,
      a: 0,
      max: this.tier
        ? 100 + 12 * (meta.armor || 0)
        : 150 + 30 * (meta.armor || 0),
      cool: 0.6,
    };
    this.p = {
      x: 1.3,
      z: 0,
      a: 0,
      hull: 0,
      max: meta.chassis === "brute" ? 32 : 16,
      cool: 0,

      level: meta.chassis === "twin" ? 1 : 0,
    };
    this.base.health = this.base.max;
    this.p.health = this.p.max;
    this.t =
      this.score =
      this.streak =
      this.combo =
      this.xp =
      this.volleys =
      this.scrap =
      this.phase =
        0;
    this.level = 1;
    this.need = 4;
    this.nextDraft = draftInterval;
    this.enemies = [];
    this.shots = [];
    this.items = [];
    this.trails = [];
    this.saws = [];
    this.skills = {};
    this.p.shield = 0;
    this.ramKills = 0;
    this.fusions = new Set();
    this.rerolls = meta.reroll || 0;
    this.nextSpawn = 1.35;
    this.nextBoss = this.tier ? bossTimes[0] : 60;
    this.nextCrate = this.tier === 5 ? Infinity : this.tier ? 62 : 38;
    this.nextGunner = 5;
    this.nextPulse = Infinity;
    this.nextTrail = 0;
    this.spawn(2, 0);
    this.spawn(3, 0);
  }
  get over() {
    return this.won || this.p.health <= 0 || this.base.health <= 0;
  }
  get progress() {
    return Math.min(
      this.xp / this.need,
      1 - (this.nextDraft - this.t) / draftInterval,
    );
  }
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.streak / 5));
  }
  spawn(side, type) {
    const boss = type === 4;
    const edge = side % 2 ? 1 : -1;
    const pos = Math.random() * 1.8 - 0.9;
    const health = boss
      ? Math.round(16 + this.t * 0.12) + (this.tier && this.t >= 150 ? 6 : 0)
      : [1, this.tier >= 4 ? 5 : 3, 2, 1][type] +
        Math.floor(this.t / (this.tier ? 165 : 135));
    this.enemies.push({
      x: side < 2 ? edge * (X - 0.35) : pos * X,
      z: side < 2 ? pos * Z : edge * (Z - 0.35),
      type,
      boss,
      health,
      max: health,
      a: 0,
      cool: boss ? 1 : 0.35,
      knock: 0,
    });
  }
  nearest(point, skip = []) {
    let best,
      d = Infinity;
    for (const e of this.enemies) {
      if (e.health <= 0 || skip.includes(e)) continue;
      const r = dist(point, e);
      if (r < d) {
        best = e;
        d = r;
      }
    }
    return best;
  }
  upgrade(k) {
    if (k === "blitz") {
      this.blitz = Math.max(this.t, this.blitz || 0) + 10;
      return;
    }
    if (k === "repair") {
      this.base.health = Math.min(this.base.max, this.base.health + 40);
      this.p.health = Math.min(this.p.max, this.p.health + 8);
      return;
    }
    if (k === "rush") {
      this.p.shield = this.p.shieldDuration = 5;
      return;
    }
    const s = this.skills;
    if (!cards[k] || s[k] >= 3 || (!s[k] && Object.keys(s).length >= slots))
      return;
    s[k] = (s[k] || 0) + 1;

    if (k === "pulse") this.nextPulse = this.t;
    if (k === "fan") this.p.level = s.fan;
    for (const [a, b, name] of pairs)
      if (s[a] === 3 && s[b] === 3 && !this.fusions.has(name)) {
        this.fusions.add(name);
        this.effect("fusion", name);
      }
  }
  choose(k) {
    if (!this.draft?.includes(k)) return;
    this.upgrade(k);
    this.draft = null;
  }
  reroll() {
    if (this.draft && this.rerolls && !this.draft.every((k) => instant[k])) {
      this.rerolls--;
      this.draft = draw(this.skills, 3, this.draft);
    }
  }
  earnShield() {
    this.ramKills = 0;
    this.p.shield = this.p.shieldDuration =
      (this.meta.chassis === "brute" ? 3 : 1) + (this.skills.ram || 0);
  }
  get remaining() {
    return Math.max(0, duration - this.t);
  }
  get boosted() {
    return Math.max(this.blitz || 0, this.dodgeUntil, this.standUntil) > this.t;
  }
  dodge() {
    if (!this.moving || this.p.shield > 0 || this.dodgeUntil > this.t) return;
    this.dodgeUntil = this.t + 1.8;
    this.effect("dodge", this.p);
  }
  damage(target, n) {
    if (target === this.p && target.shield > 0) return;
    target.health = Math.max(0, target.health - n);
    this.effect("hit", target);
    if (
      target.health > 0 &&
      target.health / target.max < 0.15 &&
      !this.standUntil
    ) {
      this.standUntil = this.t + 6;
      this.items.push({
        kind: "rescue",
        x: this.p.x > 0 ? -4.6 : 4.6,
        z: this.p.z > 0 ? -1.5 : 1.5,
      });
      this.effect("stand");
    }
  }
  hit(e, n, from, heavy = false) {
    if (e.health <= 0) return;
    const crit = Math.random() < 0.12;
    if (crit) n *= 2;
    e.health -= n;
    e.flash = true;
    e.push = angle(from, e);
    e.knock = e.boss ? 0.3 : heavy ? 6 : 1.4;
    if (crit || e.boss) this.effect("number", e, { crit, n });
    if (e.health > 0) {
      if (!from.seen) this.effect("impact", e);
      return;
    }
    this.score++;
    if (
      this.skills.ram &&
      this.moving &&
      !this.p.shield &&
      ++this.ramKills >= 6
    )
      this.earnShield();
    this.streak++;
    this.combo = 2;
    if (this.score % 4 === 0) this.scrap += this.multiplier;
    this.effect("boom", e);
    const nearby = this.items.find(
      (i) => i.kind === "xp" && !i.pull && dist(e, i) < 0.55,
    );
    if (nearby) {
      nearby.value++;
      nearby.born = this.t;
    } else
      this.items.push({ x: e.x, z: e.z, kind: "xp", born: this.t, value: 1 });
    if (e.boss) {
      this.effect("slam", e);
      this.items.push({ x: e.x, z: e.z, kind: "chest" });
    }
  }
  fire(source, a, type = -1, rail = false) {
    source.firedAt = this.t;
    source.firedAngle = source.a;
    this.shots.push({
      born: this.t,
      fromHQ: source === this.base,
      x: source.x,
      z: source.z,
      a,
      type,
      rail,
      seen: [],
      bounces: source === this.p ? this.skills.bounce || 0 : 0,
    });
  }
  weapons(dt, input) {
    const { p, base: b, skills: s, t } = this;
    const target = this.nearest(p);
    this.charged = dist(p, b) <= 2.25;
    if (input.aim != null || target)
      p.a = traverse(p.a, input.aim ?? angle(p, target), dt, 0.8);
    if ((p.cool -= dt) <= 0 && (target || input.aim != null)) {
      const rail = this.meta.chassis === "rail";
      p.cool =
        ((this.boosted ? 0.5 : 1) * (rail ? 0.72 : 0.36)) /
        (pace * (this.charged ? 1.3 : 1) * (1 + 0.05 * (this.meta.rate || 0)));
      const fan = this.volleys % 2 === 0 ? s.fan || 0 : 0;
      for (let i = -fan; i <= fan; i++) this.fire(p, p.a + i * 0.23, -1, rail);
      if (this.meta.chassis === "twin") this.fire(p, p.a + 0.052);
      this.effect("fire", p);
      this.volleys++;
      if (
        s.arc &&
        this.volleys % (this.fusions.has("Chain storm") ? 2 : 5) === 0
      ) {
        const seen = [];
        let last = p;
        for (let i = 0; i < Math.min(3, s.arc + 1); i++) {
          const e = this.nearest(last, seen);
          if (!e) break;
          this.effect("arc", last, e);
          this.hit(e, Math.ceil(s.arc / 2), last);
          seen.push(e);
          last = e;
        }
      }
    }
    const enemy = this.nearest(b);
    if (enemy) b.a = traverse(b.a, angle(b, enemy), dt, 1.2);
    if ((b.cool -= dt) <= 0 && enemy && dist(b, enemy) < 2.6) {
      b.cool = 2.6 / (1 + (s.turret || 0) * 0.5);
      this.fire(b, b.a);
      if (this.fusions.has("Crossfire"))
        for (let i = 1; i < 8; i++) this.fire(b, b.a + (i * Math.PI) / 4);
    }
    if (t >= this.nextPulse) {
      this.nextPulse = t + 11 - (s.pulse || 0);
      this.pulse = t;
      for (const e of this.enemies)
        if (dist(e, b) < 2.25) this.hit(e, s.pulse, b, true);
      this.shots = this.shots.filter((q) => q.type < 0 || dist(q, b) > 2.25);
      this.effect("pulse", b);
    }
    this.saws = [];
    if (s.saw)
      for (let i = 0; i < s.saw; i++) {
        const a = t * 2 + (2 * Math.PI * i) / s.saw,
          r = this.fusions.has("Blade nova")
            ? 2.4 + 1.25 * Math.sin(t * 3)
            : 1.65;
        const blade = { x: r * Math.cos(a), z: r * Math.sin(a) };
        this.saws.push(blade);
        for (const e of this.enemies)
          if (!(e.cut > t) && dist(e, blade) < 0.58) {
            this.hit(e, 2, b, true);
            e.cut = t + 0.24;
          }
      }
    if (s.flame && t >= this.nextTrail && this.moving) {
      this.nextTrail = t + 0.18;
      this.trails.push({ x: p.x, z: p.z, end: t + 1 + s.flame });
    }
    this.trails = this.trails.filter((f) => f.end > t);
  }
  enemiesStep(dt) {
    const { p, base: b, t, skills: s } = this;
    for (const e of this.enemies) {
      if (e.health <= 0) continue;
      const target = e.type === 2 || e.boss ? p : b;
      e.cool -= dt;
      if (!e.beam) e.a = angle(e, target);
      if (e.boss) {
        if (e.beam && t >= e.beam.end) {
          for (const unit of [p, b]) {
            const d = dist(e, unit),
              a = angle(e, unit) - e.beam.a;
            if (
              Math.cos(a) > 0 &&
              Math.abs(d * Math.sin(a)) < (unit === p ? 0.45 : 0.68)
            )
              this.damage(unit, unit === p ? 6 : 22);
          }
          this.effect("laser", e);
          e.beam = null;
          e.cool = 2;
        } else if (!e.beam && e.cool <= 0) e.beam = { a: e.a, end: t + 2.5 };
      } else if (e.type === 2 && e.cool <= 0) {
        this.fire(e, e.a, 2);
        this.effect("enemyFire", e);
        e.cool = 3.6;
      }
      if (!e.beam && (!e.boss || dist(e, p) > 3))
        move(
          e,
          e.a,
          dt * pace * ([0.53, 0.37, 0.55, 1.7, 0.44][e.type] + t * 0.001),
        );
      if (e.knock > 0.01) {
        move(e, e.push, dt * e.knock);
        e.knock *= Math.exp(-9 * dt);
      }
      confine(e);
      if (
        s.flame &&
        !(e.burn > t) &&
        (this.trails.some((f) => dist(f, e) < 0.51) ||
          (this.fusions.has("Inferno") && p.shield > 0 && dist(e, p) < 2.5))
      ) {
        this.hit(e, s.flame, p);
        e.burn = t + 0.6;
      }
      if (e.health <= 0) continue;
      if (dist(e, p) < (e.boss ? 0.91 : 0.66) && !(e.ram > t)) {
        e.ram = t + 0.6;
        if (p.shield > 0) {
          this.hit(e, 6, p, true);
          if (e.health <= 0 && s.ram && b.health > 0)
            b.health = Math.min(b.max, b.health + 2 * s.ram);
        } else {
          this.damage(p, 3);
          this.hit(e, 2, p, true);
        }
        this.effect("slam", p);
      }
      if (e.health > 0 && !e.boss && dist(e, b) < 0.86) {
        this.damage(b, e.type === 1 ? (this.tier >= 4 ? 22 : 14) : 6);
        e.health = 0;
        this.effect("boom", e);
      }
    }
  }
  projectiles(dt) {
    this.shots = this.shots.filter((q) => {
      move(q, q.a, dt * pace * (q.type < 0 ? 10 : 2.7));
      if (Math.abs(q.x) > X || Math.abs(q.z) > Z) {
        this.effect("edge", q);
        return false;
      }
      if (q.type >= 0) {
        const unit =
          dist(q, this.p) < 0.4
            ? this.p
            : dist(q, this.base) < 0.56
              ? this.base
              : null;
        if (!unit) {
          // Count a graze only once the projectile has passed its closest point.
          const distance = dist(q, this.p);
          if (!q.passed && q.closest < 0.68 && distance > q.closest) {
            q.passed = true;
            this.dodge();
          }
          q.closest = Math.min(distance, q.closest ?? Infinity);
          return true;
        }
        this.damage(unit, unit === this.p ? 3 : 5);
        this.effect("shellImpact", q);
        return false;
      }
      for (const e of this.enemies) {
        if (
          e.health <= 0 ||
          q.seen.includes(e) ||
          dist(q, e) > (e.boss ? 0.68 : 0.39)
        )
          continue;
        this.effect("shellImpact", q);
        q.seen.push(e);
        this.hit(e, q.rail ? 3 : 1, q, q.rail);
        if (q.bounces > 0) {
          q.bounces--;
          const next = this.nearest(q, q.seen);
          if (next) {
            q.a = angle(q, next);
            return true;
          }
        }
        return q.rail;
      }
      return true;
    });
  }
  collect(dt) {
    const { p, t } = this;
    this.items = this.items.filter((i) => {
      const d = dist(i, p);
      if (i.kind === "xp") {
        if (!i.pull && t - i.born > 35) return false;
        if (d < 2.55 + 0.13 * (this.meta.magnet || 0)) i.pull = true;
        if (i.pull) move(i, angle(i, p), Math.min(d, dt * 10));
        if (d > 0.46) return true;
        this.xp = Math.min(this.need, this.xp + i.value);
        this.effect("xp", i);
      } else {
        if (d > 0.75) return true;
        if (i.kind === "rescue") {
          p.health = Math.min(p.max, p.health + 7);
          this.base.health = Math.min(this.base.max, this.base.health + 25);
          this.effect("rescue");
          return false;
        }
        this.scrap += 10;
        p.health = Math.min(p.max, p.health + 4);
        // Crates never fill a weapon slot without the player's choice.
        if (i.kind === "chest") {
          const available = Object.keys(this.skills).filter(
            (k) => this.skills[k] < 3,
          );
          const prize =
            available[Math.floor(Math.random() * available.length)] || "repair";
          this.effect("loot", prize);
          this.upgrade(prize);
        } else this.effect("loot");
      }
      return false;
    });
    if (
      this.xp >= this.need &&
      this.t >= this.nextDraft &&
      (!this.tier || this.remaining > 12)
    ) {
      this.xp -= this.need;
      this.level++;
      this.nextDraft = this.t + draftInterval;
      this.need = Math.ceil(6 + this.t * 0.023);
      this.draft = draw(this.skills);
    }
  }
  missionStep(input) {
    if (this.t >= 60 && !this.relief) {
      this.relief = true;
      this.nextGunner = 75;
      this.p.health = Math.min(this.p.max, this.p.health + 3);
      this.base.health = Math.min(this.base.max, this.base.health + 12);
      this.effect("relief");
    }
    if (this.strike && this.t >= this.strike.end) {
      const d = dist(this.strike, this.p);
      if (d < this.strike.radius) this.damage(this.p, 3);
      else if (d < this.strike.radius + 0.28) this.dodge();
      this.effect("impact", this.strike);
      this.strike = null;
    }
    if (this.t >= this.nextStrike && (this.t < 60 || this.t >= 75)) {
      // Mark the predicted route, then lock the target so a turn can evade it.
      const { p, base } = this;
      const radius = dist(p, base);
      const turn = (p.x * input.z - p.z * input.x) / radius;
      const predict =
        this.moving &&
        Math.abs(turn) > 0.52 &&
        this.t > 30 &&
        this.strikes % 3 === 0;
      this.strikes++;
      const a = angle(base, p) + (turn * pace * 3.6 * 1.55) / radius;
      const x = predict ? radius * Math.cos(a) : p.x + input.x * 2.3;
      const z = predict ? radius * Math.sin(a) : p.z + input.z * 2.3;
      this.strike = {
        x: clamp(x, X - 0.35),
        z: clamp(z, Z - 0.35),
        radius: 1.18,
        start: this.t,
        end: this.t + 1.55,
      };
      this.nextStrike = this.t + (this.t >= 150 ? 4.5 : 6.5);
    }
  }
  tick(dt, input = { x: 0, z: 0 }) {
    if (this.over || this.draft) return;
    const { p, base: b } = this;
    if (this.tier) dt = Math.min(this.remaining, dt);
    this.t += dt;
    if ((this.combo -= dt) <= 0) this.streak = 0;
    p.shield = Math.max(0, p.shield - dt);
    const oldX = p.x,
      oldZ = p.z;
    p.x += input.x * dt * pace * 3.6;
    p.z += input.z * dt * pace * 3.6;
    if (input.x || input.z) p.hull = Math.atan2(input.z, input.x);
    if (dist(p, b) < 0.95) move(p, angle(b, p), 0.95 - dist(p, b));
    confine(p);
    this.moving = Math.hypot(p.x - oldX, p.z - oldZ) > dt * 0.25;
    if (this.tier) this.missionStep(input);
    if (this.over) return;
    if (!this.tier && this.t >= 180 * (this.phase + 1)) {
      this.phase++;
    }
    if (this.t >= this.nextBoss) {
      this.nextBoss = this.tier
        ? (bossTimes.find((t) => t > this.t) ?? Infinity)
        : this.nextBoss + 60;
      this.spawn(Math.floor(Math.random() * 2), 4);
      this.effect("boss");
    }
    if (this.t >= this.nextCrate) {
      this.nextCrate += this.tier ? 68 : 45;
      this.items = this.items.filter((i) => i.kind !== "gold");
      this.items.push({
        kind: "gold",
        x: Math.random() < 0.5 ? -5.4 : 5.4,
        z: Math.random() * 4 - 2,
      });
    }
    if (this.t >= this.nextSpawn) {
      const pressure = this.tier ? wave(this.t) : null;
      this.nextSpawn += pressure
        ? pressure.spawn
        : Math.max(0.55, 1.18 / (1 + this.t * 0.003 + this.phase * 0.1));
      const gunner = this.t >= this.nextGunner;
      if (gunner) this.nextGunner = this.t + (pressure?.gun ?? 4.8);
      const r = Math.random();
      const type = gunner
        ? 2
        : (this.phase ||
              (this.tier && (this.t > 75 || (this.t > 32 && this.t < 60)))) &&
            r < (this.tier >= 3 ? 0.24 : 0.16)
          ? 3
          : this.t > 12 && r > 0.78
            ? 1
            : 0;
      if (gunner) {
        // Enter across open ground. Leave the player room to see and dodge the first shot.
        const nearEnd = Math.abs(p.x) > 2.6;
        this.spawn(nearEnd ? (p.z > 0 ? 2 : 3) : p.x > 0 ? 1 : 0, type);
        const gun = this.enemies.at(-1);
        if (nearEnd) gun.x = p.x * 0.72;
        gun.a = angle(gun, p);
        this.fire(gun, gun.a, 2);
        if (this.tier >= 2) {
          this.fire(gun, gun.a - 0.3, 2);
          this.fire(gun, gun.a + 0.3, 2);
        }
        this.effect("enemyFire", gun);
        gun.cool = 3.6;
      } else this.spawn(Math.floor(Math.random() * 4), type);
    }
    this.weapons(dt, input);
    this.enemiesStep(dt);
    this.projectiles(dt);
    this.enemies = this.enemies.filter((e) => e.health > 0);
    if (!this.over && this.tier && this.remaining < 1e-8) {
      this.t = duration;
      this.won = true;
      this.effect("victory", this.base);
    }
    if (!this.over) this.collect(dt);
  }
}
