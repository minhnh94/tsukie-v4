// Keep the original turn rate. A short drag aims in place, a longer drag drives.
export function steer(x, y, heading) {
  const strength = Math.min(1, Math.hypot(x, y));
  if (strength < 0.13) return { turn: 0, drive: 0 };
  const delta = Math.atan2(y, x) - heading;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  return {
    turn: Math.max(-1, Math.min(1, angle * 8)),
    drive: Math.max(0, (strength - 0.36) / 0.64) * Math.max(0, Math.cos(angle)),
  };
}

export function mobileControls(stick, fire, hint, queue, onLock) {
  let steering = null,
    pressing = null,
    locked = false,
    started = 0,
    x = 0,
    y = 0;
  function resetStick() {
    steering = null;
    x = y = 0;
    stick.firstElementChild.style.transform = "";
  }
  function drag(e) {
    if (e.pointerId !== steering) return;
    const b = stick.getBoundingClientRect();
    const dx = e.clientX - b.left - b.width / 2,
      dy = e.clientY - b.top - b.height / 2;
    const radius = b.width * 0.33,
      magnitude = Math.max(radius, Math.hypot(dx, dy));
    x = dx / magnitude;
    y = dy / magnitude;
    stick.firstElementChild.style.transform =
      "translate(" + x * radius + "px," + y * radius + "px)";
  }
  function display() {
    fire.setAttribute("aria-pressed", String(locked));
    fire.textContent = locked ? "AUTO" : "FIRE";
    hint.textContent = locked ? "Tap to stop" : "Hold 3s for auto";
    fire.style.setProperty("--progress", locked ? "100%" : "0%");
  }
  function update(now) {
    if (pressing === null || locked) return;
    const elapsed = now - started;
    if (elapsed >= 3000) {
      locked = true;
      display();
      onLock();
    } else
      fire.style.setProperty("--progress", Math.max(0, elapsed / 30) + "%");
  }
  stick.onpointerdown = (e) => {
    e.preventDefault();
    if (steering !== null) return;
    steering = e.pointerId;
    stick.setPointerCapture(steering);
    drag(e);
  };
  stick.onpointermove = drag;
  fire.onpointerdown = (e) => {
    e.preventDefault();
    if (pressing !== null) return;
    if (locked) {
      locked = false;
      display();
      return;
    }
    pressing = e.pointerId;
    fire.setPointerCapture(pressing);
    started = performance.now();
    queue();
  };
  function release(e) {
    if (e.pointerId === steering) resetStick();
    if (e.pointerId !== pressing) return;
    if (e.type === "pointerup") update(performance.now());
    pressing = null;
    display();
  }
  for (const button of [stick, fire]) {
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        release;
    button.oncontextmenu = (e) => e.preventDefault();
  }
  return {
    read(now, heading) {
      update(now);
      return {
        movement: steering === null ? null : steer(x, y, heading),
        fire: locked || pressing !== null,
      };
    },
    reset() {
      resetStick();
      pressing = null;
      locked = false;
      display();
    },
  };
}
