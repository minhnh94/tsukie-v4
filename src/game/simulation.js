import { traverse } from "./motion.js";
import { duration, wave } from "./missions.js";
import { draw, pairs, instant, slots, cards } from "./upgrades.js";
// Scale motion and attack cadence while keeping the clock in real seconds.
const pace = 0.7;
const draftInterval = 25;
const bossTimes = [45, 105, 150];
export const hqClearance = 0.95;
export const X = 6.8,
  Z = 3.4;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const clamp = (v, r) => Math.min(r, Math.max(-r, v));
function move(p, a, d) {
  p.x += Math.cos(a) * d;
  p.z += Math.sin(a) * d;
}
export function confine(p) {
  p.x = clamp(p.x, X - 0.32);
  p.z = clamp(p.z, Z - 0.32);
}
function pointToSegmentDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax,
    vz = bz - az;
  const wx = px - ax,
    wz = pz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

export class Run {
  constructor(effect = () => {}, meta = {}) {
    this.effect = effect;
    this.meta = { ...meta };
    this.tier = meta.tier ?? 1;
    this.won = false;
    this.nextStrike = this.tier ? 18 : 34;
    this.strikeCount = 0;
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
    this.activeStrikes = [];
    this.blasts = [];
    this.fissures = [];
    this.storms = [];
    this.wind = null;
    this.nextWind = 26;
    this.nextFissure = 20;
    this.nextStorm = 24;
    this.burnCool = 0;
    this.empJammed = false;
    this.lavaSlow = false;
    this.skills = {};
    this.p.shield = 0;
    this.ramKills = 0;
    this.fusions = new Set();
    this.rerolls = meta.reroll || 0;
    this.nextSpawn = 1.35;
    this.nextBoss = this.tier ? bossTimes[0] : 60;
    this.nextCrate = this.tier === 5 ? 85 : this.tier ? 62 : 38;
    this.nextGunner = 5;
    this.nextPulse = Infinity;
    this.nextTrail = 0;
    this.spawn(2, 0);
    this.spawn(3, 0);
  }
  get threatLevel() {
    if (this.tier) return this.tier;
    if (this.t >= 230) return 5;
    if (this.t >= 165) return 4;
    if (this.t >= 105) return 3;
    if (this.t >= 50) return 2;
    return 1;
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
    const tl = this.threatLevel;
    const baseHp = [
      1, // 0: grunt
      tl >= 4 ? 4 : 3, // 1: heavy
      2, // 2: gunner
      1, // 3: speeder
      14, // 4: boss (overridden below)
      2, // 5: mortar
      1, // 6: sapper
      4, // 7: shieldbearer
    ][type];
    const health = boss
      ? Math.round(14 + this.t * 0.1 + (tl - 1) * 1.5) +
        (this.tier && this.t >= 150 ? 4 : 0)
      : baseHp + Math.floor(this.t / (this.tier ? 170 : 140));
    this.enemies.push({
      x: side < 2 ? edge * (X - 0.35) : pos * X,
      z: side < 2 ? pos * Z : edge * (Z - 0.35),
      type,
      boss,
      health,
      max: health,
      a: 0,
      cool: boss ? 1.2 : type === 5 ? 3.2 : 0.35,
      knock: 0,
      shielded: false,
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
  armSapper(e) {
    if (e.armed) return;
    e.armed = true;
    this.blasts.push({
      x: e.x,
      z: e.z,
      radius: 0.95,
      start: this.t,
      end: this.t + 0.85,
    });
  }
  hit(e, n, from, heavy = false) {
    if (e.health <= 0) return;
    const crit = Math.random() < 0.12;
    if (crit) n *= 2;
    if (e.shielded) n = Math.max(0.5, n * 0.68);
    e.health -= n;
    e.flash = true;
    e.push = angle(from, e);
    e.knock = e.boss ? 0.3 : e.type === 7 ? 0.45 : heavy ? 6 : 1.4;
    if (crit || e.boss) this.effect("number", e, { crit, n: Math.round(n * 10) / 10 });
    if (e.health > 0) {
      if (!from.seen) this.effect("impact", e);
      return;
    }
    if (e.type === 6) this.armSapper(e);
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
  queueStrike(x, z, radius = 1.18, fuse = 1.55) {
    this.activeStrikes.push({
      x: clamp(x, X - 0.35),
      z: clamp(z, Z - 0.35),
      radius,
      start: this.t,
      end: this.t + fuse,
    });
  }
  weapons(dt) {
    const { p, base: b, skills: s, t } = this;
    const target = this.nearest(p);
    this.charged = dist(p, b) <= 2.25;
    if (target) p.a = traverse(p.a, angle(p, target), dt, 0.8);
    if ((p.cool -= dt) <= 0 && target) {
      const rail = this.meta.chassis === "rail";
      const empScale = this.empJammed ? 0.72 : 1;
      p.cool =
        ((this.boosted ? 0.5 : 1) * (rail ? 0.72 : 0.36)) /
        (pace *
          empScale *
          (this.charged ? 1.3 : 1) *
          (1 + 0.05 * (this.meta.rate || 0)));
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
    const tl = this.threatLevel;
    // Update Shieldbearer aura flags
    const bearers = this.enemies.filter((e) => e.health > 0 && e.type === 7);
    for (const e of this.enemies) {
      e.shielded =
        e.type !== 7 && bearers.some((sb) => dist(e, sb) <= 1.45);
    }
    for (const e of this.enemies) {
      if (e.health <= 0) continue;
      const target =
        e.type === 2 || e.boss || e.type === 5 || (e.type === 6 && dist(e, p) < 3.6)
          ? p
          : b;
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
        if (tl >= 2) {
          this.fire(e, e.a - 0.28, 2);
          this.fire(e, e.a + 0.28, 2);
        }
        this.effect("enemyFire", e);
        e.cool = 4.2;
      } else if (e.type === 5 && e.cool <= 0) {
        // Mortar lobs a targeted bombing strike (cap active strikes to keep screen readable)
        if (this.activeStrikes.length < 3) {
          const aimX = p.x + (Math.random() - 0.5) * 1.1;
          const aimZ = p.z + (Math.random() - 0.5) * 1.1;
          this.queueStrike(aimX, aimZ, 0.96, 1.85);
          this.effect("enemyFire", e);
        }
        e.cool = Math.max(5.4, 6.8 - tl * 0.22);
      }

      const mortarHold =
        e.type === 5 &&
        dist(e, b) < 4.7 &&
        Math.abs(e.x) < X - 0.75 &&
        Math.abs(e.z) < Z - 0.5;
      const speeds = [0.53, 0.37, 0.55, 1.55, 0.44, 0.34, 0.98, 0.35];
      if (!e.beam && !mortarHold && (!e.boss || dist(e, p) > 3))
        move(e, e.a, dt * pace * (speeds[e.type] + t * 0.001));
      if (this.wind) {
        e.x += this.wind.x * dt * 0.25;
        e.z += this.wind.z * dt * 0.25;
      }
      if (e.knock > 0.01) {
        move(e, e.push, dt * e.knock);
        e.knock *= Math.exp(-9 * dt);
      }
      confine(e);

      // Sapper proximity detonation trigger
      if (
        e.type === 6 &&
        (dist(e, p) < 0.98 || dist(e, b) < 1.12)
      ) {
        this.armSapper(e);
        e.health = 0;
        this.effect("boom", e);
        continue;
      }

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
        this.damage(
          b,
          e.type === 1 || e.type === 7 ? (tl >= 4 ? 22 : 14) : 6,
        );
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
  hazardsStep(dt, input) {
    const { p, base, t } = this;
    const tl = this.threatLevel;

    // 1. Resolve active bombing strikes
    const remainingStrikes = [];
    for (const s of this.activeStrikes) {
      if (t >= s.end) {
        const d = dist(s, p);
        if (d < s.radius) this.damage(p, 3);
        else if (d < s.radius + 0.28) this.dodge();
        this.effect("strike", s);
      } else {
        remainingStrikes.push(s);
      }
    }
    this.activeStrikes = remainingStrikes;

    // 2. Resolve sapper delayed AoE blasts
    const remainingBlasts = [];
    for (const b of this.blasts) {
      if (t >= b.end) {
        if (dist(b, p) < b.radius) this.damage(p, 3);
        if (dist(b, base) < b.radius + 0.4) this.damage(base, 8);
        this.effect("strike", b);
      } else {
        remainingBlasts.push(b);
      }
    }
    this.blasts = remainingBlasts;

    // 3. Scheduled orbital strikes (all missions + Endless after 34s)
    const quiet = this.tier && t >= 60 && t < 75;
    if (t >= this.nextStrike && !quiet) {
      const radius = dist(p, base) || 1;
      const turn = (p.x * input.z - p.z * input.x) / radius;
      const predict =
        this.moving &&
        Math.abs(turn) > 0.52 &&
        t > 30 &&
        this.strikeCount % 3 === 0;
      this.strikeCount++;
      const a = angle(base, p) + (turn * pace * 3.6 * 1.55) / radius;
      const x = predict ? radius * Math.cos(a) : p.x + input.x * 2.3;
      const z = predict ? radius * Math.sin(a) : p.z + input.z * 2.3;
      this.queueStrike(x, z, 1.12, 1.7);
      // Stage 4+ drops occasional double salvo
      if (tl >= 4 && this.strikeCount % 2 === 0 && this.activeStrikes.length < 3) {
        const offsetA = Math.random() * Math.PI * 2;
        this.queueStrike(
          x + Math.cos(offsetA) * 2.0,
          z + Math.sin(offsetA) * 1.7,
          1.02,
          2.1,
        );
      }
      const interval =
        (t >= 150 ? 5.0 : 6.8) / (1 + Math.max(0, tl - 1) * 0.04);
      this.nextStrike = t + Math.max(4.4, interval);
    }

    // 4. Sandstorm Gusts (Stage 3+ & Endless 105s+)
    if (tl >= 3) {
      if (this.wind && t >= this.wind.end) this.wind = null;
      if (!this.wind && t >= this.nextWind) {
        const wa = Math.random() * Math.PI * 2;
        const strength = 0.65 + (tl - 3) * 0.1;
        this.wind = {
          x: Math.cos(wa) * strength,
          z: Math.sin(wa) * strength,
          a: wa,
          start: t,
          end: t + 5.0,
        };
        this.nextWind = t + 26;
        this.effect("hazard", "SANDSTORM");
      }
    }

    // 5. Volcanic Lava Fissures (Stage 4+ & Endless 165s+)
    this.lavaSlow = false;
    this.burnCool = Math.max(0, this.burnCool - dt);
    if (tl >= 4) {
      if (t >= this.nextFissure) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const fx = side * (2.3 + Math.random() * 2.7);
        const fz = (Math.random() - 0.5) * 4.2;
        const fa = Math.random() * Math.PI;
        const half = 1.05;
        this.fissures.push({
          x: fx,
          z: fz,
          ax: fx - Math.cos(fa) * half,
          az: fz - Math.sin(fa) * half,
          bx: fx + Math.cos(fa) * half,
          bz: fz + Math.sin(fa) * half,
          width: 0.42,
          start: t,
          activeAt: t + 1.8,
          end: t + 6.0,
        });
        this.nextFissure = t + (tl >= 5 ? 15 : 17);
      }
      this.fissures = this.fissures.filter((f) => t < f.end);
      for (const f of this.fissures) {
        if (t < f.activeAt) continue;
        const d = pointToSegmentDist(p.x, p.z, f.ax, f.az, f.bx, f.bz);
        if (d < f.width + 0.25) {
          this.lavaSlow = true;
          if (this.burnCool <= 0) {
            this.damage(p, 1);
            this.burnCool = 0.9;
          }
        }
      }
    }

    // 6. EMP Storm Cells (Stage 5 & Endless 230s+)
    this.empJammed = false;
    if (tl >= 5) {
      if (t >= this.nextStorm) {
        const fromLeft = Math.random() < 0.5;
        this.storms.push({
          x: fromLeft ? -X + 0.6 : X - 0.6,
          z: (Math.random() - 0.5) * 4.4,
          vx: (fromLeft ? 1 : -1) * (0.9 + Math.random() * 0.35),
          vz: (Math.random() - 0.5) * 0.45,
          radius: 1.15,
          start: t,
          end: t + 7.5,
        });
        this.nextStorm = t + 17;
      }
      this.storms = this.storms.filter((s) => t < s.end);
      for (const s of this.storms) {
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        if (Math.abs(s.z) > Z - 0.8) s.vz *= -1;
        if (dist(p, s) < s.radius) this.empJammed = true;
      }
    }
  }
  missionStep() {
    if (this.t >= 60 && !this.relief) {
      this.relief = true;
      this.nextGunner = 75;
      this.p.health = Math.min(this.p.max, this.p.health + 3);
      this.base.health = Math.min(this.base.max, this.base.health + 12);
      this.effect("relief");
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
    const speedMul = this.lavaSlow ? 0.78 : 1;
    p.x += input.x * dt * pace * 3.6 * speedMul;
    p.z += input.z * dt * pace * 3.6 * speedMul;
    if (this.wind) {
      p.x += this.wind.x * dt;
      p.z += this.wind.z * dt;
    }
    if (input.x || input.z) p.hull = Math.atan2(input.z, input.x);
    if (dist(p, b) < hqClearance)
      move(p, angle(b, p), hqClearance - dist(p, b));
    confine(p);
    this.moving = Math.hypot(p.x - oldX, p.z - oldZ) > dt * 0.25;
    if (this.tier) this.missionStep();
    this.hazardsStep(dt, input);
    if (this.over) return;
    if (!this.tier && this.t >= 180 * (this.phase + 1)) {
      this.phase++;
    }
    const tl = this.threatLevel;
    if (this.t >= this.nextBoss) {
      const finale = this.tier && this.remaining <= 35;
      this.nextBoss = this.tier
        ? (bossTimes.find((t) => t > this.t) ?? Infinity)
        : this.nextBoss + 60;
      if (tl >= 5 && finale) {
        // Twin boss finale in Cataclysm (scaled to 70% HP each for a fair climax)
        this.spawn(0, 4);
        this.spawn(1, 4);
        for (const b of this.enemies.slice(-2)) {
          b.health = b.max = Math.round(b.max * 0.72);
        }
      } else {
        this.spawn(Math.floor(Math.random() * 2), 4);
      }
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
      const pressure = this.tier ? wave(this.t, this.tier) : null;
      this.nextSpawn += pressure
        ? pressure.spawn
        : Math.max(0.38, 1.15 / (1 + this.t * 0.004 + this.phase * 0.14));
      const gunner = this.t >= this.nextGunner;
      if (gunner) this.nextGunner = this.t + (pressure?.gun ?? 4.6);
      const r = Math.random();
      const mortars = this.enemies.filter((e) => e.type === 5).length;
      const bearers = this.enemies.filter((e) => e.type === 7).length;
      let type = 0;
      if (gunner) {
        type = 2;
      } else if (tl >= 4 && this.t > 26 && bearers < 2 && r < 0.08) {
        type = 7; // Shieldbearer
      } else if (tl >= 3 && this.t > 18 && r < 0.18) {
        type = 6; // Kamikaze Sapper
      } else if (tl >= 2 && this.t > 16 && mortars < 2 && r < 0.27) {
        type = 5; // Mortar Tank
      } else if (
        (this.phase ||
          (this.tier && (this.t > 75 || (this.t > 32 && this.t < 60)))) &&
        r < (tl >= 3 ? 0.48 : 0.4)
      ) {
        type = 3; // Speeder
      } else if (this.t > 12 && r > 0.8) {
        type = 1; // Heavy
      }

      if (gunner) {
        const nearEnd = Math.abs(p.x) > 2.6;
        this.spawn(nearEnd ? (p.z > 0 ? 2 : 3) : p.x > 0 ? 1 : 0, type);
        const gun = this.enemies.at(-1);
        if (nearEnd) gun.x = p.x * 0.72;
        gun.a = angle(gun, p);
        this.fire(gun, gun.a, 2);
        if (tl >= 2) {
          this.fire(gun, gun.a - 0.3, 2);
          this.fire(gun, gun.a + 0.3, 2);
        }
        this.effect("enemyFire", gun);
        gun.cool = 3.6;
      } else {
        this.spawn(Math.floor(Math.random() * 4), type);
      }
    }
    this.weapons(dt);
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
