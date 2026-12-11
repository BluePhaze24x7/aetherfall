import * as THREE from 'three';
import { damp, clamp } from '../utils/math.js';

// Core engine: renderer, isometric-style camera rig with zoom, fixed camera
// angle (D3-like), screen shake, cursor-to-world raycasting.
export class Engine {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

    this.camHeight = 26;
    this.camHeightMin = 16;
    this.camHeightMax = 40;
    this.camPitch = 0.98;                 // radians from horizontal-ish
    this.camYaw = Math.PI * 0.25;         // fixed diagonal view
    this.focus = new THREE.Vector3();
    this.focusTarget = new THREE.Vector3();
    this.shakeAmount = 0;
    this.shakeTime = 0;

    this.time = 0;
    this.updaters = [];
    this._raycaster = new THREE.Raycaster();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hit = new THREE.Vector3();

    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setFog(color, near = 30, far = 90) {
    this.scene.background = new THREE.Color(color);
    this.scene.fog = new THREE.Fog(color, near, far);
  }

  addUpdater(fn) { this.updaters.push(fn); return fn; }
  removeUpdater(fn) { const i = this.updaters.indexOf(fn); if (i >= 0) this.updaters.splice(i, 1); }

  clearScene() {
    // Remove everything except lights (added once at startup).
    for (const o of this.scene.children.slice()) {
      if (!o.isLight) this.scene.remove(o);
    }
  }

  setFocusAt(x, z) { this.focusTarget.set(x, 0, z); }

  updateFocus(dt, targetObj = null) {
    if (targetObj) this.focusTarget.set(targetObj.position.x, 0, targetObj.position.z);
    this.focus.x = damp(this.focus.x, this.focusTarget.x, 6, dt);
    this.focus.z = damp(this.focus.z, this.focusTarget.z, 6, dt);
    // Clamp focus inside world bounds if set by an area.
    if (this.focusBounds) {
      const b = this.focusBounds;
      this.focus.x = clamp(this.focus.x, b.minX, b.maxX);
      this.focus.z = clamp(this.focus.z, b.minZ, b.maxZ);
    }

    const dist = this.camHeight / Math.tan(this.camPitch);
    const ox = Math.sin(this.camYaw) * dist;
    const oz = Math.cos(this.camYaw) * dist;
    this.camera.position.set(this.focus.x + ox, this.camHeight, this.focus.z + oz);

    // Screen shake
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const s = this.shakeAmount * Math.min(this.shakeTime / 0.3, 1);
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.5;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.focus.x, 1.2, this.focus.z);
  }

  zoom(delta) {
    this.camHeight = clamp(this.camHeight + delta, this.camHeightMin, this.camHeightMax);
  }

  shake(amount, duration = 0.3) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  // Project screen coords to the y=0 ground plane.
  screenToGround(mouseNDC) {
    this._raycaster.setFromCamera(mouseNDC, this.camera);
    const p = this._raycaster.ray.intersectPlane(this._groundPlane, this._hit);
    return p ? p.clone() : null;
  }

  frame(dt, focusObj) {
    this.time += dt;
    for (const u of this.updaters) u(dt, this.time);
    this.updateFocus(dt, focusObj);
    this.renderer.render(this.scene, this.camera);
  }
}