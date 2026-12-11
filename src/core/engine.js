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

    // Warm counter-rim light opposite the sun for shape definition.
    this.rim = new THREE.DirectionalLight(0xff9a5c, 0.22);
    this.rim.position.set(35, 18, -28);
    this.scene.add(this.rim);

    this.camHeight = 26;
    this.camHeightMin = 16;
    this.camHeightMax = 44;
    this.camPitch = 0.98;                 // radians from horizontal-ish
    this.camYaw = Math.PI * 0.25;         // fixed diagonal view
    this.focus = new THREE.Vector3();
    this.focusTarget = new THREE.Vector3();
    // Optional height-field support for overworld regions.
    // world.heightAt(x, z) => y; used for camera follow and cursor raycasts.
    this.heightAt = null;
    this.baseY = 0;                       // smoothed focus ground height
    this.slopeLimit = 1.1;                // max |dh| allowed before collision push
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
    const c = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.12);
    this.scene.background = c;
    this.scene.fog = new THREE.FogExp2(color, 3.0 / Math.max(far, 1));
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
    // Terrain following: smooth the focus toward ground height at focus pos.
    if (this.heightAt) {
      const h = this.heightAt(this.focus.x, this.focus.z);
      this.baseY = damp(this.baseY, h, 8, dt);
    } else {
      this.baseY = damp(this.baseY, 0, 8, dt);
    }

    const dist = this.camHeight / Math.tan(this.camPitch);
    const ox = Math.sin(this.camYaw) * dist;
    const oz = Math.cos(this.camYaw) * dist;
    this.camera.position.set(this.focus.x + ox, this.baseY + this.camHeight, this.focus.z + oz);

    // Screen shake
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const s = this.shakeAmount * Math.min(this.shakeTime / 0.3, 1);
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.5;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.focus.x, this.baseY + 1.2, this.focus.z);
  }

  zoom(delta) {
    this.camHeight = clamp(this.camHeight + delta, this.camHeightMin, this.camHeightMax);
  }

  shake(amount, duration = 0.3) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  // Project screen coords onto the ground plane (y=0) or a height field.
  screenToGround(mouseNDC) {
    this._raycaster.setFromCamera(mouseNDC, this.camera);
    if (!this.heightAt) {
      const p = this._raycaster.ray.intersectPlane(this._groundPlane, this._hit);
      return p ? p.clone() : null;
    }
    // march the ray from the camera and refine against the height field
    const ray = this._raycaster.ray;
    const p = new THREE.Vector3();
    const pm = new THREE.Vector3();
    let t = 2;
    const step = 1.5;
    let prevT = t;
    const maxT = 400;
    for (; t < maxT; prevT = t, t += step) {
      p.copy(ray.origin).addScaledVector(ray.direction, t);
      const h = this.heightAt(p.x, p.z);
      if (p.y <= h) {
        // binary refine between prevT and t
        let lo = prevT, hi = t;
        for (let k = 0; k < 16; k++) {
          const mid = (lo + hi) / 2;
          pm.copy(ray.origin).addScaledVector(ray.direction, mid);
          if (pm.y <= this.heightAt(pm.x, pm.z)) hi = mid; else lo = mid;
        }
        const fp = ray.origin.clone().addScaledVector(ray.direction, hi);
        fp.y = this.heightAt(fp.x, fp.z);
        return fp;
      }
    }
    // ray never came down to terrain (looking at the sky) → project onto plane
    const pl = ray.origin.clone().addScaledVector(ray.direction, Math.min(maxT, 200));
    pl.y = this.heightAt(pl.x, pl.z);
    return pl;
  }

  frame(dt, focusObj) {
    this.time += dt;
    for (const u of this.updaters) u(dt, this.time);
    this.updateFocus(dt, focusObj);
    this.renderer.render(this.scene, this.camera);
  }
}