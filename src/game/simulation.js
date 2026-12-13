// World units and seconds match the original orthographic arena.
export const X = 6.8,
  Z = 3.4;
export const hp = [14, 18, 22, 25];
const speed = [1.5, 1.9, 2, 2.1],
  reload = [1, 0.9, 0.85, 0.8];
const spread = [[0], [0, -30], [0, -30, 30], [0, -30, 30, -60, 60]];
const types = [
  { health: 1, speed: 0.25, ram: 3, delay: 10, range: 10 },
  { health: 5, speed: 0.14, ram: 10 },
  { health: 2, speed: 0.32, ram: 2, delay: 3, range: 5 },
  { health: 2, speed: 0.16, ram: 4, delay: 2, range: 5 },
];
const odds = [[100], [80, 100], [70, 87, 100], [63, 78, 90, 100]];
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n, r) => Math.max(-r, Math.min(n, r));
const move = (p, d) => {
  p.x += Math.cos(p.a) * d;
  p.z += Math.sin(p.a) * d;
};
const player = (x, z) => ({
  x,
  z,
  a: 0,
  health: 14,
  level: 0,
  shield: 2,
  shieldDuration: 2,
  slow: 0,
  cool: 0,
  queued: false,
  respawn: 0,
});
export class Run {
  constructor(effect = () => {}) {
    this.effect = effect;
    this.t = 0;
    this.score = 0;
    this.lives = 1;
    this.base = { x: 0, z: 0, health: 200 };
    this.p = player(1.3, 0);
    this.enemies = [];
    this.shots = [];
    this.items = [];
    this.nextDrop = 20;
    this.spawns = Array.from({ length: 4 }, () => this.interval());
    for (let i = 0; i < 4; i++) this.spawn(i, 0, 0);
  }
  interval() {
    const [max, extra] = [
      [5, 5],
      [4, 4],
      [3, 3],
      [2, 2],
      [2, 1],
    ][Math.min(4, Math.floor(this.t / 60))];
    return extra + 1 + Math.floor(Math.random() * max);
  }
  spawn(side, type, pos) {
    const x = side < 2 ? (side ? 1 : -1) * (X - 0.24) : pos * (X - 0.4);
    const z = side >= 2 ? (side === 2 ? 1 : -1) * (Z - 0.22) : pos * (Z - 0.4);
    const stats = types[type];
    // Unity compares the first shot to level time, then to the previous shot.
    const period = stats.range
      ? stats.delay + 1 + Math.floor(Math.random() * stats.range)
      : Infinity;
    this.enemies.push({
      x,
      z,
      type,
      a: Math.atan2(-z, -x),
      health: type === 0 && this.t >= 240 ? 2 : stats.health,
      period,
      cool: Math.max(0, period - this.t),
    });
  }
  drop(type) {
    let item;
    do {
      item = {
        type,
        x: (Math.random() * 2 - 1) * (X - 0.4),
        z: (Math.random() * 2 - 1) * (Z - 0.4),
      };
    } while (distance(item, this.base) < 1);
    this.items.push(item);
    this.effect("drop", item);
  }
  collect(i) {
    const p = this.p;
    if (i === 0) {
      p.level = Math.min(3, p.level + 1);
      p.health = hp[p.level];
    }
    if (i === 1) this.base.health = Math.min(200, this.base.health + 25);
    if (i === 2) p.shield = p.shieldDuration = 10;
    if (i === 3) {
      this.lives++;
      p.health = Math.min(hp[p.level], p.health + 2);
    }
    this.effect("pickup", p, i);
  }
  damage(target, n, slow = false) {
    if (target === this.p) {
      if (target.shield > 0 || target.respawn > 0) return;
      if (target.level === 3) n--;
      if (slow) target.slow = 4;
    }
    target.health = Math.max(0, target.health - n);
    this.effect("hit", target);
    if (target.health) return;
    if (target !== this.base) this.effect("boom", target);
    if (target === this.base) this.over = "HQ destroyed";
    else if (--this.lives === 0) this.over = "Last tank lost";
    else target.respawn = 2.04;
  }
  queueFire() {
    if (!this.p.respawn && !this.over) this.p.queued = true;
  }
  shoot(unit, type, angles) {
    for (const angle of angles) {
      const b = {
        x: unit.x,
        z: unit.z,
        a: unit.a + (angle * Math.PI) / 180,
        type,
      };
      move(b, type === 3 ? 0 : 0.36);
      this.shots.push(b);
    }
    this.effect(type === -1 ? "fire" : "enemyFire", unit);
  }
  tick(dt, input) {
    if (this.over) return;
    this.t += dt;
    const p = this.p;
    if (this.t >= this.nextDrop) {
      this.drop(
        this.nextDrop % 60 === 0 ? 0 : 1 + Math.floor(Math.random() * 3),
      );
      this.nextDrop += 20;
    }
    this.spawns.forEach((next, i) => {
      if (this.t < next) return;
      const roll = Math.random() * 100;
      this.spawn(
        i,
        odds[Math.min(3, Math.floor(this.t / 60))].findIndex((n) => roll < n),
        Math.random() * 2 - 1,
      );
      this.spawns[i] = this.t + this.interval();
    });
    if (p.respawn > 0) {
      if ((p.respawn -= dt) <= 0) {
        const a = (Math.floor(Math.random() * 4) * Math.PI) / 2;
        Object.assign(p, player(1.3 * Math.cos(a), 1.3 * Math.sin(a)));
      }
    } else {
      p.shield = Math.max(0, p.shield - dt);
      p.slow = Math.max(0, p.slow - dt);
      p.a += (input.turn * dt * (p.slow ? 1 : 2) * Math.PI) / 3;
      move(p, input.drive * dt * (speed[p.level] - (p.slow ? 0.8 : 0)));
      p.x = clamp(p.x, X - 0.35);
      p.z = clamp(p.z, Z - 0.35);
      const d = distance(p, this.base);
      if (d < 0.9) {
        p.x *= 0.9 / d;
        p.z *= 0.9 / d;
      }
      if ((p.cool -= dt) <= 0 && (input.fire || p.queued)) {
        p.queued = false;
        this.shoot(p, -1, spread[p.level]);
        p.cool = reload[p.level] + (p.slow ? 0.5 : 0);
      }
      this.items = this.items.filter((item) => {
        if (distance(p, item) > 0.55) return true;
        this.collect(item.type);
        return false;
      });
    }
    for (const e of this.enemies) {
      const stats = types[e.type],
        target = e.type === 2 && !p.respawn ? p : this.base;
      const delta = Math.atan2(target.z - e.z, target.x - e.x) - e.a;
      e.a += Math.atan2(Math.sin(delta), Math.cos(delta)) * 1.3 * dt;
      move(e, stats.speed * dt);
      const touched =
        !p.respawn && distance(e, p) < 0.62
          ? p
          : distance(e, this.base) < 0.88
            ? this.base
            : null;
      if (touched) {
        this.damage(touched, stats.ram);
        e.health = 0;
        this.effect("boom", e);
        if (this.over) return;
      } else if (e.type !== 1 && (e.cool -= dt) <= 0) {
        this.shoot(
          e,
          e.type,
          e.type === 3 ? Array.from({ length: 20 }, (_, i) => i * 18) : [0],
        );
        e.cool = e.period;
      }
    }
    this.shots = this.shots.filter((b) => {
      if (this.over) return false;
      move(
        b,
        dt *
          (b.type === -1
            ? 19.5
            : b.type === 2
              ? 8.8
              : b.type === 3
                ? 4.6
                : 4.9),
      );
      if (Math.abs(b.x) > X || Math.abs(b.z) > Z) {
        this.effect("impact", { x: clamp(b.x, X), z: clamp(b.z, Z) });
        return false;
      }
      if (b.type === -1) {
        const e = this.enemies.find(
          (e) => e.health && distance(e, b) < (e.type === 0 ? 0.34 : 0.43),
        );
        if (!e) return true;
        this.effect("impact", b);
        if (--e.health === 0) {
          this.score++;
          this.effect("boom", e);
          if (e.type === 1 && Math.random() < 0.4) this.drop(1);
          if (e.type === 2 && Math.random() < 0.15)
            this.drop(Math.random() < 0.5 ? 2 : 3);
        }
        return false;
      }
      if (
        b.type !== 2 &&
        this.shots.some(
          (other) => other.type === -1 && distance(b, other) < 0.16,
        )
      ) {
        this.effect("impact", b);
        return false;
      }
      if (!p.respawn && distance(p, b) < 0.34)
        this.damage(p, b.type === 3 ? 4 : 2, b.type === 2);
      else if (distance(this.base, b) < 0.6) {
        if (b.type !== 2) this.damage(this.base, b.type === 3 ? 4 : 2);
      } else return true;
      this.effect("impact", b);
      return false;
    });
    this.enemies = this.enemies.filter((e) => e.health);
  }
}
