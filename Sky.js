import * as THREE from 'three';
import { makeCanvas, toTexture } from './textures.js';

const HORIZON = '#e9d3b0';
const SUN_OFFSET = new THREE.Vector3(-70, 78, 46);

/** Hazy late-afternoon sky, sun with a shadow that follows the bus, and fog. */
export class Sky {
  constructor(scene, renderer, quality) {
    this.radius = quality.shadowRadius;
    scene.fog = new THREE.Fog(HORIZON, quality.viewDistance * 0.22, quality.viewDistance * 0.97);

    const canvas = makeCanvas(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6f9fc0');
      g.addColorStop(0.26, '#a5c0c9');
      g.addColorStop(0.42, '#dccfb2');
      g.addColorStop(0.5, HORIZON);
      g.addColorStop(1, HORIZON);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const material = new THREE.MeshBasicMaterial({ map: toTexture(canvas), side: THREE.BackSide, fog: false, depthWrite: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(quality.viewDistance * 0.92, 24, 16), material);
    this.dome.renderOrder = -1;
    this.dome.frustumCulled = false;

    // Reflections for the bus paint, glass and the river.
    const environment = new THREE.Scene();
    const reflected = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), material);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(49, 24),
      new THREE.MeshBasicMaterial({ color: '#6a675f' }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    environment.add(reflected, ground);
    const generator = new THREE.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(environment, 0.02).texture;
    scene.environmentIntensity = 0.75;
    generator.dispose();
    scene.add(this.dome);

    scene.add(new THREE.HemisphereLight('#dfe9ee', '#8d7a5c', 1.75));

    this.sun = new THREE.DirectionalLight('#ffdfae', 3.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(quality.shadowSize);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    const camera = this.sun.shadow.camera;
    camera.left = camera.bottom = -this.radius;
    camera.right = camera.top = this.radius;
    camera.near = 10;
    camera.far = 260;
    scene.add(this.sun, this.sun.target);

    // Axes of the shadow map, used to move it in whole texels.
    this.texel = (this.radius * 2) / quality.shadowSize;
    this.direction = SUN_OFFSET.clone().normalize();
    this.right = new THREE.Vector3(0, 1, 0).cross(this.direction).normalize();
    this.up = this.direction.clone().cross(this.right);
    this.focus = new THREE.Vector3();
  }

  update(focus, camera) {
    this.dome.position.copy(camera.position);
    const snap = (value) => Math.round(value / this.texel) * this.texel;
    this.focus
      .set(0, 0, 0)
      .addScaledVector(this.right, snap(focus.dot(this.right)))
      .addScaledVector(this.up, snap(focus.dot(this.up)))
      .addScaledVector(this.direction, focus.dot(this.direction));
    this.sun.target.position.copy(this.focus);
    this.sun.position.copy(this.focus).addScaledVector(this.direction, 130);
  }
}
