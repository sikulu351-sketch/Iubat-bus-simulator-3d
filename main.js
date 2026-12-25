import '@fontsource-variable/anek-bangla/wdth.css';
import { DEVICE } from './config.js';

const loaderText = document.getElementById('loader-text');

const useTouchControls = () => document.body.classList.add('touch-mode');
if (DEVICE.touch) useTouchControls();
// Laptops with a touchscreen get the on-screen controls on first touch.
window.addEventListener('touchstart', useTouchControls, { once: true, passive: true });

/** Signs are painted onto canvases, so both scripts must be ready first. */
async function loadFonts() {
  const family = '800 40px "Anek Bangla Variable"';
  const ready = Promise.all([document.fonts.load(family, 'IUBAT'), document.fonts.load(family, 'উত্তরা')]);
  const giveUp = new Promise((resolve) => setTimeout(resolve, 4000));
  await Promise.race([ready, giveUp]).catch(() => {});
}

async function boot() {
  try {
    const [{ Game }] = await Promise.all([import('./core/Game.js'), loadFonts()]);
    // Let the loading message paint before the city build blocks the page.
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    new Game(document.getElementById('view')).start();
  } catch (error) {
    console.error(error);
    loaderText.textContent =
      'The 3D view could not start. Turn on hardware acceleration (WebGL 2) in your browser settings, or try an up-to-date Chrome, then reload.';
  }
}

boot();
