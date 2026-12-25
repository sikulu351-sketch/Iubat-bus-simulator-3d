import { DESTINATION } from '../config.js';

const SCALE = 0.72; // canvas pixels per metre
const INTERVAL = 0.08;

/** Round heading-up map with the live route. */
export class Minimap {
  constructor(network) {
    this.network = network;
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.timer = 0;
  }

  update(dt, bus, guidance) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = INTERVAL;

    const { ctx, canvas } = this;
    const centre = canvas.width / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#26352c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // World to map: turn so the bus always points up the screen.
    ctx.translate(centre, centre * 1.25);
    ctx.rotate(bus.heading);
    ctx.scale(SCALE, SCALE);
    ctx.translate(-bus.x, -bus.z);
    ctx.lineCap = ctx.lineJoin = 'round';

    ctx.fillStyle = '#4d7784';
    ctx.fillRect(-900, -1400, 460, 2000);
    ctx.strokeStyle = '#8d968c';
    for (const road of this.network.roads) {
      ctx.lineWidth = road.width;
      ctx.beginPath();
      if (road.axis === 'x') {
        ctx.moveTo(road.from, road.at);
        ctx.lineTo(road.to, road.at);
      } else {
        ctx.moveTo(road.at, road.from);
        ctx.lineTo(road.at, road.to);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = '#ffc20e';
    ctx.lineWidth = 11;
    ctx.beginPath();
    guidance.points.forEach((p) => ctx.lineTo(p.x, p.z));
    ctx.stroke();

    // Keep the destination pin on the rim when it is off the map.
    const dx = DESTINATION.x - bus.x;
    const dz = DESTINATION.z - bus.z;
    const cos = Math.cos(bus.heading);
    const sin = Math.sin(bus.heading);
    let px = centre + (dx * cos - dz * sin) * SCALE;
    let py = centre * 1.25 + (dx * sin + dz * cos) * SCALE;
    const reach = Math.hypot(px - centre, py - centre);
    const rim = centre - 20;
    if (reach > rim) {
      px = centre + ((px - centre) / reach) * rim;
      py = centre + ((py - centre) / reach) * rim;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#e0402f';
    ctx.strokeStyle = '#f6f1e1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // The bus.
    ctx.translate(centre, centre * 1.25);
    ctx.fillStyle = '#f6f1e1';
    ctx.strokeStyle = '#10201a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(12, 13);
    ctx.lineTo(0, 7);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
