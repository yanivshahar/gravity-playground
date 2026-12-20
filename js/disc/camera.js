/**
 * Smooth 3D Follow & Orbit Camera Controller (Desktop Mouse + Mobile Touch).
 * Supports:
 * - Single-finger / left-mouse drag to orbit
 * - Two-finger pinch-to-zoom (phones & tablets) + mouse scroll wheel
 * - Seamless switching between "corotating" (On-Disc) and "inertial" (Space) frames
 */
import * as THREE from "three";

export class DiscCameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.frameMode = "corotating"; // "corotating" | "inertial"
    this.azimuthOffset = 0.55;
    this.polarAngle = 1.06;
    this.distance = 24;
    this.targetDistance = 24;
    this.minDistance = 8;
    this.maxDistance = 175;

    this.target = new THREE.Vector3();
    this.initialized = false;

    // Multi-pointer tracking for both 1-finger orbit and 2-finger pinch zoom
    this._pointers = new Map();
    this._lastPinchDist = null;

    this._bindEvents();
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._pointers.size === 2) {
        this._lastPinchDist = this._getPinchDistance();
      }
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic event errors
      }
    });

    el.addEventListener("pointermove", (e) => {
      const prev = this._pointers.get(e.pointerId);
      if (!prev) return;

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (this._pointers.size === 1) {
        // Single-finger or mouse drag orbit
        const sens = e.pointerType === "touch" ? 0.0085 : 0.0065;
        this.azimuthOffset -= dx * sens;
        this.polarAngle = THREE.MathUtils.clamp(
          this.polarAngle - dy * (sens * 0.85),
          0.16,
          Math.PI - 0.16
        );
      } else if (this._pointers.size === 2) {
        // Two-finger pinch zoom!
        const dist = this._getPinchDistance();
        if (this._lastPinchDist && dist > 1) {
          const ratio = this._lastPinchDist / dist;
          this.targetDistance = THREE.MathUtils.clamp(
            this.targetDistance * ratio,
            this.minDistance,
            this.maxDistance
          );
        }
        this._lastPinchDist = dist;
      }
    });

    const endPointer = (e) => {
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) {
        this._lastPinchDist = null;
      }
    };
    el.addEventListener("pointerup", endPointer);
    el.addEventListener("pointercancel", endPointer);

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

  _getPinchDistance() {
    const pts = Array.from(this._pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  setFrameMode(mode, discAngle) {
    if (mode === this.frameMode) return;
    if (mode === "inertial" && this.frameMode === "corotating") {
      this.azimuthOffset = this.azimuthOffset + discAngle;
    } else if (mode === "corotating" && this.frameMode === "inertial") {
      this.azimuthOffset = this.azimuthOffset - discAngle;
    }
    this.frameMode = mode;
  }

  snapBehindCharacter(physics) {
    const worldAngle = Math.atan2(physics.pos.x, physics.pos.z);
    if (this.frameMode === "corotating") {
      this.azimuthOffset = worldAngle - physics.discAngle + 0.45;
    } else {
      this.azimuthOffset = worldAngle + 0.45;
    }
    this.polarAngle = 1.06;
    this.targetDistance = Math.min(38, Math.max(16, physics.radius * 0.58));
    this.distance = this.targetDistance;
    this.target.set(physics.pos.x, physics.pos.y + 1.5, physics.pos.z);
    this.initialized = true;
  }

  update(dt, physics) {
    const desiredTarget = new THREE.Vector3(
      physics.pos.x,
      physics.pos.y + (physics.contact === "bottom" ? -1.5 : 1.5),
      physics.pos.z
    );

    if (!this.initialized) {
      this.target.copy(desiredTarget);
      this.initialized = true;
    } else {
      const followRate = physics.escaped ? 5.5 : 10.0;
      this.target.lerp(desiredTarget, Math.min(1, dt * followRate));
    }

    let effectiveTargetDist = this.targetDistance;
    if (physics.escaped) {
      const distOrigin = Math.hypot(physics.pos.x, physics.pos.y, physics.pos.z);
      effectiveTargetDist = Math.max(effectiveTargetDist, Math.min(140, distOrigin * 0.42));
    }
    this.distance = THREE.MathUtils.lerp(this.distance, effectiveTargetDist, Math.min(1, dt * 6));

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

  getHorizontalBasis() {
    const fx = this.target.x - this.camera.position.x;
    const fz = this.target.z - this.camera.position.z;
    const len = Math.hypot(fx, fz) || 1;
    const forwardX = fx / len;
    const forwardZ = fz / len;
    return {
      forwardX,
      forwardZ,
      rightX: -forwardZ,
      rightZ: forwardX
    };
  }
}
