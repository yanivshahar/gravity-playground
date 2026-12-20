/**
 * Smooth 3D Follow & Orbit Camera Controller.
 * Supports two reference frames:
 * - "corotating": camera orbits with the spinning disc so stars spin around you
 *   and Coriolis curves are clearly visible on the disc surface.
 * - "inertial": camera stays fixed relative to the stars while the disc spins
 *   underneath, clearly showing straight-line tangential fly-off!
 */
import * as THREE from "three";

export class DiscCameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.frameMode = "corotating"; // "corotating" | "inertial"
    this.azimuthOffset = 0.55;     // user yaw offset (rad)
    this.polarAngle = 1.06;        // angle from +Y down (rad); ~60 deg looking down
    this.distance = 26;
    this.targetDistance = 26;
    this.minDistance = 8;
    this.maxDistance = 175;

    this.target = new THREE.Vector3();
    this.initialized = false;

    // Pointer drag state
    this._dragging = false;
    this._pointerId = null;
    this._lastX = 0;
    this._lastY = 0;

    this._bindEvents();
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this._dragging = true;
      this._pointerId = e.pointerId;
      this._lastX = e.clientX;
      this._lastY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    });

    el.addEventListener("pointermove", (e) => {
      if (!this._dragging || e.pointerId !== this._pointerId) return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;

      this.azimuthOffset -= dx * 0.0065;
      this.polarAngle = THREE.MathUtils.clamp(
        this.polarAngle - dy * 0.0055,
        0.16,
        Math.PI - 0.16
      );
    });

    const endDrag = (e) => {
      if (e.pointerId !== this._pointerId) return;
      this._dragging = false;
      this._pointerId = null;
    };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0011);
        this.targetDistance = THREE.MathUtils.clamp(
          this.targetDistance * factor,
          this.minDistance,
          this.maxDistance
        );
      },
      { passive: false }
    );
  }

  /**
   * Switches seamlessly between "corotating" and "inertial" without jumping the view angle!
   */
  setFrameMode(mode, discAngle) {
    if (mode === this.frameMode) return;
    if (mode === "inertial" && this.frameMode === "corotating") {
      // Preserve current world azimuth = discAngle + azimuthOffset
      this.azimuthOffset = this.azimuthOffset + discAngle;
    } else if (mode === "corotating" && this.frameMode === "inertial") {
      this.azimuthOffset = this.azimuthOffset - discAngle;
    }
    this.frameMode = mode;
  }

  snapBehindCharacter(physics) {
    // Position camera slightly outside the rim looking inward past the character
    const worldAngle = Math.atan2(physics.pos.x, physics.pos.z);
    if (this.frameMode === "corotating") {
      this.azimuthOffset = worldAngle - physics.discAngle + 0.45;
    } else {
      this.azimuthOffset = worldAngle + 0.45;
    }
    this.polarAngle = 1.08;
    this.targetDistance = Math.min(44, Math.max(18, physics.radius * 0.68));
    this.distance = this.targetDistance;
    this.target.set(physics.pos.x, physics.pos.y + 1.5, physics.pos.z);
    this.initialized = true;
  }

  update(dt, physics) {
    const desiredTarget = new THREE.Vector3(
      physics.pos.x,
      physics.pos.y + (physics.contact === "bottom" ? -1.4 : 1.4),
      physics.pos.z
    );

    if (!this.initialized) {
      this.target.copy(desiredTarget);
      this.initialized = true;
    } else {
      const followRate = physics.escaped ? 5.5 : 10.0;
      this.target.lerp(desiredTarget, Math.min(1, dt * followRate));
    }

    // Automatically zoom out slightly if flung far into space so you see the whole disc recede
    let effectiveTargetDist = this.targetDistance;
    if (physics.escaped) {
      const distOrigin = Math.hypot(physics.pos.x, physics.pos.y, physics.pos.z);
      effectiveTargetDist = Math.max(effectiveTargetDist, Math.min(140, distOrigin * 0.42));
    }
    this.distance = THREE.MathUtils.lerp(this.distance, effectiveTargetDist, Math.min(1, dt * 6));

    // World azimuth: Three.js disc rotates (+x -> -z) for +discAngle, which increases
    // spherical azimuth around +Y (where x = sin(az), z = cos(az)) by +discAngle!
    // Check: az=0 -> (0,0,1); rotating (0,0,1) by +theta around +Y gives (+sin(theta), 0, cos(theta))!
    const worldAzimuth =
      this.frameMode === "corotating"
        ? this.azimuthOffset + physics.discAngle
        : this.azimuthOffset;

    const sinP = Math.sin(this.polarAngle);
    const cosP = Math.cos(this.polarAngle);
    const ox = Math.sin(worldAzimuth) * sinP * this.distance;
    const oy = cosP * this.distance;
    const oz = Math.cos(worldAzimuth) * sinP * this.distance;

    this.camera.position.set(
      this.target.x + ox,
      this.target.y + oy,
      this.target.z + oz
    );
    this.camera.lookAt(this.target);
  }

  /**
   * Returns unit horizontal forward & right vectors in world XZ plane
   * for intuitive camera-relative WASD steering.
   */
  getHorizontalBasis() {
    const fx = this.target.x - this.camera.position.x;
    const fz = this.target.z - this.camera.position.z;
    const len = Math.hypot(fx, fz) || 1;
    const forwardX = fx / len;
    const forwardZ = fz / len;
    // Right-handed XZ plane with +Y up: right = forward x up = (-forwardZ, forwardX)
    return {
      forwardX,
      forwardZ,
      rightX: -forwardZ,
      rightZ: forwardX
    };
  }
}
