import { Minimap } from './Minimap.js';

const DIAL_MAX = 100;
const SWEEP = 240;
const ARROWS = {
  straight: 'M24 42 V8 M12 20 L24 8 L36 20',
  left: 'M34 42 V20 H10 M20 10 L10 20 L20 30',
  right: 'M14 42 V20 H38 M28 10 L38 20 L28 30',
  uturn: 'M34 42 V18 A10 10 0 0 0 14 18 V34 M5 26 L14 35 L23 26',
  arrive: 'M24 42 C10 26 10 8 24 8 C38 8 38 26 24 42 M24 19 V22',
};
const LABELS = { left: 'Turn left', right: 'Turn right', uturn: 'Turn around', arrive: 'Stop in the bay' };

const byId = (id) => document.getElementById(id);
const setText = (element, text) => {
  if (element.textContent !== text) element.textContent = text;
};

export function formatDistance(metres) {
  if (metres >= 1000) return `${(metres / 1000).toFixed(1)} km`;
  return `${Math.max(0, Math.round(metres / 10) * 10)} m`;
}

/** Speedometer, directions, map and messages. Reads state, never changes it. */
export class Hud {
  constructor(network, events) {
    this.minimap = new Minimap(network);
    this.speed = byId('speed-value');
    this.gear = byId('gear-value');
    this.needle = byId('dial-needle');
    this.arc = byId('dial-arc');
    this.toastElement = byId('toast');
    this.shifter = document.querySelectorAll('[data-gear]');
    this.shownGear = null;
    this.#drawDial();
    events.on('nav:update', (guidance) => this.#showGuidance(guidance));
  }

  #drawDial() {
    const point = (kmh, radius) => {
      const a = ((-SWEEP / 2 + (kmh / DIAL_MAX) * SWEEP) * Math.PI) / 180;
      return [100 + Math.sin(a) * radius, 100 - Math.cos(a) * radius];
    };
    const marks = [];
    for (let kmh = 0; kmh <= DIAL_MAX; kmh += 5) {
      const major = kmh % 20 === 0;
      const [x0, y0] = point(kmh, 84);
      const [x1, y1] = point(kmh, major ? 73 : 79);
      marks.push(`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" />`);
      if (major) {
        const [x, y] = point(kmh, 60);
        marks.push(`<text x="${x}" y="${y}">${kmh}</text>`);
      }
    }
    byId('dial-marks').innerHTML = marks.join('');
    const [x0, y0] = point(0, 90);
    const [x1, y1] = point(DIAL_MAX, 90);
    this.arc.setAttribute('d', `M${x0} ${y0} A90 90 0 1 1 ${x1} ${y1}`);
  }

  #showGuidance({ turn, distance, road, remaining }) {
    const far = distance > 160 && turn !== 'uturn';
    const arrow = far ? 'straight' : turn;
    if (arrow !== this.shownArrow) {
      byId('guide-path').setAttribute('d', ARROWS[arrow]);
      this.shownArrow = arrow;
    }
    let text = LABELS[turn];
    if (far) text = `Straight for ${formatDistance(distance)}`;
    else if (turn === 'left' || turn === 'right') text = distance < 25 ? `${text} now` : `${text} in ${formatDistance(distance)}`;
    setText(byId('guide-turn'), text);
    setText(byId('guide-road'), road);
    setText(byId('guide-remaining'), formatDistance(remaining));
  }

  toast(message, seconds = 2.4) {
    setText(this.toastElement, message);
    this.toastElement.classList.add('is-shown');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastElement.classList.remove('is-shown'), seconds * 1000);
  }

  update(dt, bus, guidance) {
    const kmh = Math.min(DIAL_MAX, bus.kmh);
    setText(this.speed, String(Math.round(kmh)));
    this.needle.style.transform = `rotate(${-SWEEP / 2 + (kmh / DIAL_MAX) * SWEEP}deg)`;
    this.arc.style.strokeDasharray = `${(kmh / DIAL_MAX) * 100} 200`;
    if (bus.gear !== this.shownGear) {
      this.shownGear = bus.gear;
      setText(this.gear, bus.gear);
      this.gear.classList.toggle('is-reverse', bus.gear === 'R');
      this.shifter.forEach((s) => s.classList.toggle('is-active', s.dataset.gear === bus.gear));
    }
    this.minimap.update(dt, bus, guidance);
  }
}
