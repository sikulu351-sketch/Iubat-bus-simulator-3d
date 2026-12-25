import { BUS } from '../config.js';

/** Engine, road noise, air brakes and horn, all synthesised. No audio files. */
export class BusAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.wasBraking = false;
  }

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  start() {
    if (!this.context) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.#build();
    }
    this.context.resume();
  }

  suspend() {
    this.context?.suspend();
  }

  setMuted(muted) {
    this.muted = muted;
    this.master?.gain.setTargetAtTime(muted ? 0 : 0.7, this.context.currentTime, 0.03);
  }

  #gain(value, destination) {
    const node = this.context.createGain();
    node.gain.value = value;
    node.connect(destination);
    return node;
  }

  #oscillator(type, frequency, destination, detune = 0) {
    const node = this.context.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    node.detune.value = detune;
    node.connect(destination);
    node.start();
    return node;
  }

  #filter(type, frequency, destination, q = 0.8) {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(destination);
    return node;
  }

  #build() {
    const ctx = this.context;
    this.master = this.#gain(this.muted ? 0 : 0.7, ctx.destination);

    this.engineGain = this.#gain(0, this.master);
    this.engineTone = this.#filter('lowpass', 260, this.engineGain, 1.1);
    this.engine = [
      { ratio: 1, node: this.#oscillator('sawtooth', 40, this.engineTone) },
      { ratio: 0.5, node: this.#oscillator('square', 20, this.engineTone, 7) },
      { ratio: 2.01, node: this.#oscillator('triangle', 80, this.engineTone, -5) },
    ];

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.noise = buffer;
    const road = ctx.createBufferSource();
    road.buffer = buffer;
    road.loop = true;
    this.roadGain = this.#gain(0, this.master);
    road.connect(this.#filter('lowpass', 420, this.roadGain));
    road.start();

    // Two-tone air horn.
    this.hornGain = this.#gain(0, this.master);
    const hornTone = this.#filter('lowpass', 1900, this.hornGain, 2);
    this.#oscillator('sawtooth', 311, hornTone);
    this.#oscillator('sawtooth', 392, hornTone, 4);
    this.#oscillator('square', 155.5, hornTone);
  }

  #burst(type, frequency, volume, duration) {
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const gain = this.#gain(volume, this.master);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(this.#filter(type, frequency, gain));
    source.start(now, Math.random());
    source.stop(now + duration);
    source.onended = () => gain.disconnect();
  }

  collision(impact) {
    if (this.context) this.#burst('lowpass', 240, Math.min(1.4, 0.35 + impact * 0.12), 0.45);
  }

  update(bus, horn) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const pace = Math.abs(bus.speed);

    // Pretend six-speed gearbox: revs climb, then drop at each change.
    const steps = [0, 3.2, 6, 9.4, 13.4, 18, BUS.maxForwardSpeed + 1];
    const gear = Math.max(1, steps.findIndex((limit) => pace < limit));
    const within = (pace - steps[gear - 1]) / (steps[gear] - steps[gear - 1]);
    const revs = Math.min(1, (gear === 1 ? within : 0.42 + within * 0.58) * 0.85 + bus.throttle * 0.15);
    const pitch = 34 + revs * 62;
    for (const { ratio, node } of this.engine) node.frequency.setTargetAtTime(pitch * ratio, now, 0.09);
    this.engineTone.frequency.setTargetAtTime(190 + revs * 420 + bus.throttle * 260, now, 0.1);
    this.engineGain.gain.setTargetAtTime(0.13 + bus.throttle * 0.1 + revs * 0.05, now, 0.08);
    this.roadGain.gain.setTargetAtTime(Math.min(0.2, pace * 0.008) * (bus.onRoad ? 1 : 2), now, 0.1);
    this.hornGain.gain.setTargetAtTime(horn ? 0.2 : 0, now, 0.018);

    // Air-brake hiss when the pedal is released at a stop.
    if (this.wasBraking && !bus.braking && pace < 0.5) this.#burst('highpass', 2600, 0.14, 0.5);
    this.wasBraking = bus.braking;
  }
}
