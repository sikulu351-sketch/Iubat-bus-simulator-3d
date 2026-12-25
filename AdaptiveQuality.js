// Watches the frame rate and lowers render cost in steps on slower phones.
export class AdaptiveQuality {
  constructor(renderer, sun) {
    this.elapsed = 0;
    this.frames = 0;
    this.steps = [
      () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1)),
      () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.75)),
      () => {
        sun.castShadow = false;
      },
    ];
  }

  update(dt) {
    if (!this.steps.length) return;
    this.elapsed += dt;
    this.frames += 1;
    if (this.elapsed < 3) return;
    if (this.frames / this.elapsed < 32) this.steps.shift()();
    this.elapsed = 0;
    this.frames = 0;
  }
}
