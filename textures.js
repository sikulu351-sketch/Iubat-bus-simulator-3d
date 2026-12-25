import * as THREE from 'three';
import { createRandom } from '../core/random.js';

export const FONT = '"Anek Bangla Variable", "Noto Sans Bengali", sans-serif';

export function makeCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

export function toTexture(canvas, { repeat = false } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Draws text at the largest size that fits the box. */
export function fitText(ctx, text, x, y, maxWidth, maxHeight, { weight = 800, align = 'center' } = {}) {
  let size = maxHeight;
  ctx.font = `${weight} ${size}px ${FONT}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) {
    size *= maxWidth / width;
    ctx.font = `${weight} ${size}px ${FONT}`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + size * 0.04);
}

/** Text on a flat board, as a mesh facing +Z. */
export function textBoard(width, height, lines, { background, color, border, glow = false } = {}) {
  const pxWidth = Math.min(2048, Math.round((256 * width) / height));
  const pxHeight = Math.round((pxWidth * height) / width);
  const canvas = makeCanvas(pxWidth, pxHeight, (ctx, w, h) => {
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
    }
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = h * 0.03;
      ctx.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92);
    }
    ctx.fillStyle = color;
    const row = (h * 0.84) / lines.length;
    lines.forEach((line, i) => fitText(ctx, line, w / 2, h * 0.08 + row * (i + 0.5), w * 0.92, row * 0.86));
  });
  const map = toTexture(canvas);
  const Material = glow ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new Material({ map, transparent: !background, alphaTest: background ? 0 : 0.1 }),
  );
}

function speckle(ctx, w, h, random, count, colors, size = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = random.pick(colors);
    ctx.fillRect(random.next() * w, random.next() * h, random.range(1, size), random.range(1, size));
  }
}

function asphalt(random) {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#56565a';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, random, 9000, ['#4b4b50', '#626267', '#5b5a5c', '#46464a'], 3);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(40,40,44,0.28)';
      ctx.fillRect(random.range(0, 400), random.range(0, 400), random.range(40, 110), random.range(30, 90));
    }
  });
}

function paving(random) {
  return makeCanvas(256, 256, (ctx) => {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = (i + j) % 2 ? random.pick(['#a5604c', '#9b5946']) : random.pick(['#aba597', '#a19b8d']);
        ctx.fillRect(i * 32, j * 32, 31, 31);
      }
    }
  });
}

function grass(random) {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#76804d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = random.pick(['rgba(140,122,82,0.16)', 'rgba(84,108,52,0.2)']);
      ctx.beginPath();
      ctx.arc(random.next() * w, random.next() * h, random.range(20, 70), 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, w, h, random, 7000, ['#697544', '#84905a', '#8b8254', '#5d6c3e'], 4);
  });
}

function kerb() {
  return makeCanvas(64, 16, (ctx) => {
    ctx.fillStyle = '#d9b43a';
    ctx.fillRect(0, 0, 32, 16);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(32, 0, 32, 16);
  });
}

// Each facade tile covers 4 bays (3.2 m) by 4 floors (3.3 m).
const TILE = 512;
const BAY = TILE / 4;

function facade(random, base, drawBay) {
  return makeCanvas(TILE, TILE, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, TILE, TILE);
    // Rain streaks, the signature of every Dhaka wall.
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(60,50,40,${random.range(0.02, 0.07)})`;
      ctx.fillRect(random.next() * TILE, random.next() * TILE, random.range(2, 9), random.range(30, 150));
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) drawBay(ctx, i * BAY, j * BAY, random);
  });
}

function windowPane(ctx, x, y, w, h, random) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, random.pick(['#5d7480', '#4a5f6b', '#6d8088']));
  g.addColorStop(1, '#27333b');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  if (random.chance(0.35)) {
    ctx.fillStyle = random.pick(['rgba(214,196,160,0.5)', 'rgba(160,70,60,0.4)', 'rgba(70,120,110,0.45)']);
    ctx.fillRect(x, y, w * random.range(0.3, 0.6), h);
  }
}

function apartmentBay(ctx, x, y, random) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(x, y + BAY - 7, BAY, 7);
  ctx.fillStyle = '#f4f0e6';
  ctx.fillRect(x + 22, y + 24, 84, 72);
  windowPane(ctx, x + 27, y + 29, 74, 62, random);
  ctx.strokeStyle = 'rgba(235,235,230,0.75)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 27 + i * 12.4, y + 29);
    ctx.lineTo(x + 27 + i * 12.4, y + 91);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x + 20, y + 97, 88, 5);
  if (random.chance(0.3)) {
    ctx.fillStyle = '#e3e3de';
    ctx.fillRect(x + 74, y + 100, 34, 20);
    ctx.fillStyle = '#8b8b88';
    ctx.beginPath();
    ctx.arc(x + 88, y + 110, 8, 0, 7);
    ctx.fill();
  }
}

function balconyBay(ctx, x, y, random) {
  const open = Math.round(x / BAY) % 2 === 0;
  if (!open) return apartmentBay(ctx, x, y, random);
  ctx.fillStyle = '#3a3a38';
  ctx.fillRect(x + 6, y + 12, BAY - 12, 102);
  windowPane(ctx, x + 34, y + 22, 56, 82, random);
  if (random.chance(0.5)) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = random.pick(['#c8443a', '#e6d7b0', '#3f7fa8', '#d8a136', '#7a4a86']);
      ctx.fillRect(x + 14 + i * 25, y + 32, 17, random.range(22, 38));
    }
  }
  ctx.fillStyle = '#e9e4d8';
  ctx.fillRect(x, y + 82, BAY, 38);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 12; i++) ctx.fillRect(x + 6 + i * 10, y + 88, 5, 26);
}

function officeBay(ctx, x, y, random) {
  windowPane(ctx, x + 3, y + 20, BAY / 2 - 5, BAY - 24, random);
  windowPane(ctx, x + BAY / 2 + 2, y + 20, BAY / 2 - 5, BAY - 24, random);
}

function glassBay(ctx, x, y, random) {
  const g = ctx.createLinearGradient(x, y, x, y + BAY);
  g.addColorStop(0, random.pick(['#8fb3bd', '#7fa5b2', '#9bbcc2']));
  g.addColorStop(1, random.pick(['#466a78', '#50727e']));
  ctx.fillStyle = g;
  ctx.fillRect(x + 2, y + 2, BAY - 4, BAY - 4);
  ctx.fillStyle = 'rgba(20,40,50,0.4)';
  ctx.fillRect(x + BAY / 2 - 1, y, 3, BAY);
  ctx.fillRect(x, y + 86, BAY, 4);
}

function brick(random) {
  return facade(random, '#a85f48', (ctx, x, y) => {
    ctx.strokeStyle = 'rgba(225,200,180,0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < BAY; i += 8) {
      ctx.beginPath();
      ctx.moveTo(x, y + i);
      ctx.lineTo(x + BAY, y + i);
      ctx.stroke();
    }
    ctx.fillStyle = '#ded5c4';
    ctx.fillRect(x, y + BAY - 14, BAY, 14);
    apartmentBay(ctx, x, y, random);
  });
}

// Four shopfront rows, each four shops of 4 m wide by 4 m high.
function shopfronts(random) {
  return makeCanvas(1024, 1024, (ctx) => {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 4; i++) {
        const x = i * 256;
        const y = row * 256;
        ctx.fillStyle = '#8d8578';
        ctx.fillRect(x, y, 256, 256);
        if (random.chance(0.28)) {
          ctx.fillStyle = random.pick(['#6e7f86', '#7d8a5f', '#8a6a55', '#4f6f8c']);
          ctx.fillRect(x + 16, y + 74, 224, 182);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          for (let k = 0; k < 14; k++) ctx.fillRect(x + 16, y + 78 + k * 13, 224, 4);
        } else {
          const g = ctx.createLinearGradient(0, y + 74, 0, y + 256);
          g.addColorStop(0, '#ffe7ad');
          g.addColorStop(1, '#5b4330');
          ctx.fillStyle = g;
          ctx.fillRect(x + 16, y + 74, 224, 182);
          for (let s = 0; s < 4; s++) {
            for (let k = 0; k < 11; k++) {
              ctx.fillStyle = random.pick(['#c8443a', '#2f7f5d', '#e7b13a', '#3f6fa8', '#f1ead8', '#8a4a86']);
              const height = random.range(14, 30);
              ctx.fillRect(x + 24 + k * 19, y + 124 + s * 34 - height, 15, height);
            }
            ctx.fillStyle = '#4a3626';
            ctx.fillRect(x + 20, y + 124 + s * 34, 216, 4);
          }
        }
      }
    }
  });
}

const SHOP_NAMES = [
  ['ঢাকা ফার্মেসি', '#0b6b47', '#ffffff'],
  ['মায়ের দোয়া হোটেল', '#c5281f', '#ffe14d'],
  ['Uttara Mobile Zone', '#14213d', '#ffffff'],
  ['রাজধানী মিষ্টান্ন', '#f2b21b', '#8a1010'],
  ['KACCHI GHAR', '#5b1420', '#ffd36b'],
  ['বই ঘর  Book Corner', '#f6f1e1', '#1f3f6e'],
  ['আধুনিক সেলুন', '#1b6fa3', '#ffffff'],
  ['Rupali Fashion', '#e9dfe6', '#8b1d57'],
  ['কফি আড্ডা', '#3b2415', '#f3d9b1'],
  ['Sobuj Grocery', '#3f8a2e', '#fff7c2'],
  ['নিউ স্টার ইলেকট্রনিক্স', '#ffffff', '#c5281f'],
  ['Padma Tailors', '#26335c', '#f4c95d'],
  ['ফ্রেশ বেকারি', '#ef7d22', '#ffffff'],
  ['Meghna Hardware', '#d8d3c5', '#253238'],
  ['স্টুডেন্ট লাইব্রেরি', '#ffd21f', '#12402c'],
  ['City Dental Care', '#e8f5f7', '#0a6d84'],
];

export const SIGN_CELLS = SHOP_NAMES.length;

/** UV rectangle for one shop sign in the atlas (2 columns × 8 rows). */
export function signUv(index) {
  const column = index % 2;
  const row = Math.floor(index / 2);
  return [column / 2, 1 - (row + 1) / 8, (column + 1) / 2, 1 - row / 8];
}

function signAtlas() {
  return makeCanvas(1024, 768, (ctx) => {
    SHOP_NAMES.forEach(([text, background, color], i) => {
      const x = (i % 2) * 512;
      const y = Math.floor(i / 2) * 96;
      ctx.fillStyle = background;
      ctx.fillRect(x, y, 512, 96);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 6, y + 6, 500, 84);
      ctx.fillStyle = color;
      fitText(ctx, text, x + 256, y + 48, 450, 64);
    });
  });
}

const lambert = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, vertexColors: true, ...extra });

export const FACADES = ['apartment', 'balcony', 'office', 'glass', 'brick'];

/** All shared city materials, keyed by the names GeometryBatch uses. */
export function createCityMaterials() {
  const random = createRandom(71);
  const tiled = (canvas) => toTexture(canvas, { repeat: true });
  return {
    asphalt: lambert(tiled(asphalt(random))),
    paving: lambert(tiled(paving(random))),
    grass: lambert(tiled(grass(random))),
    kerb: lambert(tiled(kerb())),
    marking: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    plain: new THREE.MeshLambertMaterial({ vertexColors: true }),
    apartment: lambert(tiled(facade(random, '#e8e0d0', apartmentBay))),
    balcony: lambert(tiled(facade(random, '#e2d9c8', balconyBay))),
    office: lambert(tiled(facade(random, '#d5d3cb', officeBay))),
    glass: lambert(tiled(facade(random, '#c9d3d4', glassBay))),
    brick: lambert(tiled(brick(random))),
    shops: lambert(tiled(shopfronts(random))),
    signs: lambert(toTexture(signAtlas())),
  };
}
