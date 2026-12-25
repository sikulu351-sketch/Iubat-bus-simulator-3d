const KEYS = {
  KeyW: 'throttle', ArrowUp: 'throttle',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'brake',
  KeyH: 'horn',
};

const ACTIONS = {
  KeyC: 'action:camera',
  KeyR: 'action:gear',
  KeyM: 'action:mute',
  KeyP: 'action:pause',
  Escape: 'action:pause',
};

const WHEEL_LOCK = 2.1; // radians of on-screen wheel travel to full lock

/** Merges keyboard and touch into one control state. One-shot presses go out as events. */
export class Input {
  #held = new Set();
  #touch = { throttle: false, brake: false, horn: false };
  #wheelAngle = 0;
  #wheelPointer = null;
  #wheelLast = 0;

  constructor(events) {
    this.events = events;
    this.enabled = false;
    this.wheel = document.getElementById('touch-wheel');
    this.#bindKeyboard();
    this.#bindPedals();
    this.#bindWheel();
  }

  get state() {
    if (!this.enabled) return { throttle: 0, brake: 1, back: 0, steer: 0, horn: false };
    const held = (name) => (this.#held.has(name) ? 1 : 0);
    const keys = held('left') - held('right');
    return {
      throttle: held('throttle') || Number(this.#touch.throttle),
      brake: held('brake') || Number(this.#touch.brake),
      back: held('back'),
      steer: keys || Math.max(-1, Math.min(1, -this.#wheelAngle / WHEEL_LOCK)),
      horn: Boolean(held('horn')) || this.#touch.horn,
    };
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.release();
  }

  release() {
    this.#held.clear();
    this.#touch = { throttle: false, brake: false, horn: false };
    this.#wheelPointer = null;
    this.#wheelAngle = 0;
    document.querySelectorAll('[data-hold]').forEach((button) => button.classList.remove('is-held'));
  }

  /** Lets the on-screen wheel spring back when nobody is holding it. */
  update(dt) {
    if (this.#wheelPointer === null) this.#wheelAngle *= Math.exp(-7 * dt);
    this.wheel.style.transform = `rotate(${this.#wheelAngle}rad)`;
  }

  #bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (ACTIONS[event.code] && !event.repeat) this.events.emit(ACTIONS[event.code]);
      const control = KEYS[event.code];
      if (!control || !this.enabled) return;
      event.preventDefault();
      this.#held.add(control);
    });
    window.addEventListener('keyup', (event) => this.#held.delete(KEYS[event.code]));
    window.addEventListener('blur', () => this.release());
  }

  #bindPedals() {
    document.querySelectorAll('[data-hold]').forEach((button) => {
      const set = (down) => {
        this.#touch[button.dataset.hold] = down;
        button.classList.toggle('is-held', down);
      };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        set(true);
        if (event.pointerType === 'touch') navigator.vibrate?.(8);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => set(false));
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    });
  }

  #bindWheel() {
    const zone = this.wheel.parentElement;
    const angleOf = (event) => {
      const r = zone.getBoundingClientRect();
      return Math.atan2(event.clientY - (r.top + r.height / 2), event.clientX - (r.left + r.width / 2));
    };
    zone.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      zone.setPointerCapture(event.pointerId);
      this.#wheelPointer = event.pointerId;
      this.#wheelLast = angleOf(event);
    });
    zone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.#wheelPointer) return;
      const angle = angleOf(event);
      let delta = angle - this.#wheelLast;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      this.#wheelLast = angle;
      this.#wheelAngle = Math.max(-WHEEL_LOCK, Math.min(WHEEL_LOCK, this.#wheelAngle + delta));
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      zone.addEventListener(type, (event) => {
        if (event.pointerId === this.#wheelPointer) this.#wheelPointer = null;
      });
    }
    zone.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}
