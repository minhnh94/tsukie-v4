// Exact critically damped spring step. Angle errors wrap across the ±π seam.
export const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export class Turn {
  constructor(angle = 0) {
    this.angle = angle;
    this.velocity = 0;
  }
  follow(target, dt, rate = 26) {
    const error = delta(target, this.angle);
    const v = this.velocity + rate * error;
    const decay = Math.exp(-rate * dt);
    this.angle += (error + v * dt) * decay - error;
    this.velocity = (this.velocity - v * rate * dt) * decay;
    return this.angle;
  }
}
export const kick = (age) => {
  const t = age * 31;
  return t * Math.exp(1 - t);
};

// Keep the simulated barrel and every volley on the same heading.
export function traverse(current, target, dt, halfTurn) {
  const arc = delta(current, target);
  const step = (Math.PI * dt) / halfTurn;
  return current + Math.max(-step, Math.min(step, arc));
}

export class Mount {
  lastShot = -Infinity;
  update(unit, time, flash) {
    if (unit.firedAt != null && unit.firedAt !== this.lastShot) {
      this.lastShot = unit.firedAt;
      flash(unit.firedAngle);
    }
    this.recoil = unit.firedAt == null ? 0 : kick(time - this.lastShot);
    return unit.a;
  }
}
