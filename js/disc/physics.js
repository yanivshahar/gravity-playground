/**
 * Pure 3D Rotating Flat-Disc Physics Engine
 *
 * Computes true Newtonian gravity of a finite-thickness uniform cylinder
 * (radius R, thickness tau * R, mass M) via a precomputed 2D axisymmetric
 * lookup table (analytic z-integration + polar quadrature), alongside an
 * optional "Uniform Downward" flat-earth comparison mode.
 *
 * Character dynamics are integrated in the 3D inertial frame using substeps,
 * which yields exact centrifugal, Coriolis, and tangential fly-off behavior
 * without approximation artifacts.
 */

export const G_CONST = 6.6743e-11;
export const EARTH_G = 9.81;
export const THICKNESS_RATIO = 0.14; // disc thickness / radius (half-thickness H = 0.07 R)

export const MIN_RADIUS = 15;
export const MAX_RADIUS = 80;
export const MIN_MASS = 1.0e12;      // kg
export const MAX_MASS = 4.5e15;      // kg
export const MAX_RPM = 12.0;

// Non-uniform 1D sampling grids concentrated around rim (rho=1) and surface (zeta=tau/2)
function buildNonUniformGrid(segments) {
  const vals = [0];
  for (const [end, steps] of segments) {
    const start = vals[vals.length - 1];
    for (let i = 1; i <= steps; i++) {
      vals.push(start + ((end - start) * i) / steps);
    }
  }
  return new Float64Array(vals);
}

function findBracket(arr, x) {
  let lo = 0;
  let hi = arr.length - 1;
  if (x <= arr[0]) return [0, 0, 0];
  if (x >= arr[hi]) return [hi, hi, 0];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= x) lo = mid;
    else hi = mid;
  }
  const t = (x - arr[lo]) / (arr[hi] - arr[lo]);
  return [lo, hi, t];
}

/**
 * Precomputes dimensionless gravitational acceleration (g_r, g_y)
 * for a unit cylinder: radius = 1, mass = 1, z in [-tau/2, +tau/2].
 * Multiply lookup results by (G * M / R^2) for physical m/s^2.
 */
function buildDiscGravityLUT(tau = THICKNESS_RATIO) {
  const rhoGrid = buildNonUniformGrid([
    [0.7, 14],
    [0.92, 10],
    [1.08, 12],
    [1.5, 10],
    [3.6, 10]
  ]);
  const zetaGrid = buildNonUniformGrid([
    [tau * 0.5, 6],
    [tau * 1.5, 8],
    [0.5, 10],
    [1.5, 10],
    [3.6, 10]
  ]);

  const nRho = rhoGrid.length;
  const nZeta = zetaGrid.length;
  const grTable = new Float32Array(nRho * nZeta);
  const gyTable = new Float32Array(nRho * nZeta);

  // Polar quadrature parameters
  const nR = 24;
  const nPhi = 32;
  const dr = 1.0 / nR;
  const dPhi = Math.PI / nPhi;
  const eps2 = 0.012 * 0.012; // tiny softening prevents rim-corner singularity
  const prefactor = -2.0 / (Math.PI * tau); // factor 2 for phi in [0, pi] symmetry
  const halfTau = tau * 0.5;

  // Precompute radial & angular quadrature nodes
  const rNodes = new Float64Array(nR);
  const cosNodes = new Float64Array(nPhi);
  for (let i = 0; i < nR; i++) rNodes[i] = (i + 0.5) * dr;
  for (let j = 0; j < nPhi; j++) cosNodes[j] = Math.cos((j + 0.5) * dPhi);

  for (let zi = 0; zi < nZeta; zi++) {
    const zeta = zetaGrid[zi];
    const uMinus = zeta - halfTau;
    const uPlus = zeta + halfTau;
    const uMinus2 = uMinus * uMinus;
    const uPlus2 = uPlus * uPlus;

    for (let ri = 0; ri < nRho; ri++) {
      const rho = rhoGrid[ri];
      let sumGr = 0;
      let sumGy = 0;

      for (let i = 0; i < nR; i++) {
        const rp = rNodes[i];
        const weight = rp * dr * dPhi;
        const rho2PlusRp2 = rho * rho + rp * rp + eps2;
        const twoRhoRp = 2 * rho * rp;

        for (let j = 0; j < nPhi; j++) {
          const cosP = cosNodes[j];
          const s2 = rho2PlusRp2 - twoRhoRp * cosP;
          const dMinus = Math.sqrt(s2 + uMinus2);
          const dPlus = Math.sqrt(s2 + uPlus2);

          // Exact analytic z-integral for vertical & radial acceleration
          sumGy += (1.0 / dMinus - 1.0 / dPlus) * weight;
          sumGr += ((rho - rp * cosP) / s2) * (uPlus / dPlus - uMinus / dMinus) * weight;
        }
      }

      const idx = zi * nRho + ri;
      grTable[idx] = prefactor * sumGr;
      gyTable[idx] = prefactor * sumGy;
    }
  }

  // Exact center surface vertical magnitude for mass/gravity conversions
  const [zLo, zHi, zT] = findBracket(zetaGrid, halfTau);
  const centerGyUnit = Math.abs(
    gyTable[zLo * nRho] * (1 - zT) + gyTable[zHi * nRho] * zT
  );

  // Quadrupole moment coefficient for far-field blending (d > 3.5)
  const j2 = 0.25 - (tau * tau) / 12.0;

  function sampleUnit(rho, zetaAbs) {
    const maxRho = rhoGrid[nRho - 1];
    const maxZeta = zetaGrid[nZeta - 1];

    if (rho >= maxRho || zetaAbs >= maxZeta) {
      const d2 = rho * rho + zetaAbs * zetaAbs;
      const d = Math.sqrt(d2);
      const invD3 = 1.0 / (d2 * d);
      const invD5 = invD3 / d2;
      const z2 = zetaAbs * zetaAbs;
      // Point mass + oblate J2 correction
      const corrR = 1.0 + 1.5 * j2 * (1.0 - 5.0 * (z2 / d2)) * (1.0 / d2);
      const corrZ = 1.0 + 1.5 * j2 * (3.0 - 5.0 * (z2 / d2)) * (1.0 / d2);
      return {
        gr: -rho * invD3 * corrR,
        gy: -zetaAbs * invD3 * corrZ
      };
    }

    const [r0, r1, rt] = findBracket(rhoGrid, rho);
    const [z0, z1, zt] = findBracket(zetaGrid, zetaAbs);

    const i00 = z0 * nRho + r0;
    const i10 = z0 * nRho + r1;
    const i01 = z1 * nRho + r0;
    const i11 = z1 * nRho + r1;

    const gr0 = grTable[i00] + (grTable[i10] - grTable[i00]) * rt;
    const gr1 = grTable[i01] + (grTable[i11] - grTable[i01]) * rt;
    const gy0 = gyTable[i00] + (gyTable[i10] - gyTable[i00]) * rt;
    const gy1 = gyTable[i01] + (gyTable[i11] - gyTable[i01]) * rt;

    return {
      gr: gr0 + (gr1 - gr0) * zt,
      gy: gy0 + (gy1 - gy0) * zt
    };
  }

  return {
    tau,
    centerGyUnit,
    sampleUnit
  };
}

export const DISC_LUT = buildDiscGravityLUT(THICKNESS_RATIO);

export function rpmToOmega(rpm) {
  return (rpm * Math.PI * 2) / 60;
}

export function omegaToRpm(omega) {
  return (omega * 60) / (Math.PI * 2);
}

export function centerGravityForMass(mass, radius) {
  return ((G_CONST * mass) / (radius * radius)) * DISC_LUT.centerGyUnit;
}

export function massForCenterGravity(targetG, radius) {
  return (targetG * radius * radius) / (G_CONST * DISC_LUT.centerGyUnit);
}

/**
 * Computes the equilibrium RPM at a given fractional radius (e.g. 0.90 R)
 * where outward centrifugal acceleration cancels inward disc gravity.
 */
export function balancedRimRpm(mass, radius, frac = 0.88) {
  const { gr } = DISC_LUT.sampleUnit(frac, THICKNESS_RATIO * 0.5);
  const gScale = (G_CONST * mass) / (radius * radius);
  const inwardG = Math.abs(gr * gScale);
  const r = frac * radius;
  if (r <= 0 || inwardG <= 0) return 0;
  const omega = Math.sqrt(inwardG / r);
  return omegaToRpm(omega);
}

export class FlatDiscPhysics {
  constructor() {
    this.radius = 40; // meters
    this.mass = massForCenterGravity(EARTH_G, this.radius);
    this.rpm = 0; // signed RPM (+ = counter-clockwise from above)
    this.gravityModel = "disc"; // "disc" (Newtonian finite disc) | "uniform" (flat-earth downward)

    // Tuning constants
    this.walkSpeed = 7.2;       // m/s max intended walk speed on flat ground
    this.walkDriveGain = 5.4;   // s^-1 (moderate gain so Coriolis visibly curves walking!)
    this.staticMu = 1.05;       // boot static friction (~46 deg max standing tilt before slipping)
    this.kineticMu = 0.78;      // sliding friction once boots lose traction
    this.jumpSpeed = 8.4;       // m/s takeoff impulse
    this.airControl = 1.4;      // tiny air steering nudge (m/s^2)

    // Disc rotation angle (rad, matches Three.js mesh.rotation.y)
    this.discAngle = 0;

    // Character state in 3D inertial world coordinates (feet position)
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.facingYaw = 0; // radians in world frame
    this.contact = "top"; // "top" | "bottom" | "rim" | "air"
    this.airTime = 0;
    this.groundedTime = 0;
    this.coyoteTimer = 0;

    // Live diagnostics for HUD & character animation
    this.gVec = { x: 0, y: -EARTH_G, z: 0 };
    this.centrifugalVec = { x: 0, y: 0, z: 0 };
    this.coriolisVec = { x: 0, y: 0, z: 0 };
    this.effGravityVec = { x: 0, y: -EARTH_G, z: 0 };
    this.relVel = { x: 0, y: 0, z: 0 };
    this.surfaceNormal = { x: 0, y: 1, z: 0 };
    this.apparentTiltDeg = 0;
    this.normalForce = EARTH_G;
    this.isSlipping = false;
    this.slipSpeed = 0;
    this.escaped = false;
    this.justLanded = false;
    this.justJumped = false;
    this.lastSpawnMode = "edge";

    this.spawn("edge");
  }

  get halfThickness() {
    return this.radius * THICKNESS_RATIO * 0.5;
  }

  get omega() {
    return rpmToOmega(this.rpm);
  }

  get centerGravity() {
    return centerGravityForMass(this.mass, this.radius);
  }

  /**
   * Computes gravitational acceleration vector at world position (x, y, z).
   */
  computeGravityAt(x, y, z) {
    if (this.gravityModel === "uniform") {
      return { x: 0, y: -this.centerGravity, z: 0 };
    }

    const r = Math.hypot(x, z);
    const rho = r / this.radius;
    const zetaAbs = Math.abs(y) / this.radius;
    const { gr, gy } = DISC_LUT.sampleUnit(rho, zetaAbs);
    const scale = (G_CONST * this.mass) / (this.radius * this.radius);

    const gRadial = gr * scale; // negative (inward)
    const gVert = (y >= 0 ? 1 : -1) * gy * scale; // pulls toward y = 0 midplane

    let gx = 0;
    let gz = 0;
    if (r > 1e-6) {
      gx = (x / r) * gRadial;
      gz = (z / r) * gRadial;
    }

    return { x: gx, y: gVert, z: gz };
  }

  /**
   * Inertial velocity of a point bolted to the rotating disc at (x, z).
   * Matches Three.js rotation.y = +discAngle: (+x rotates toward -z).
   */
  discVelocityAt(x, z) {
    const w = this.omega;
    return {
      x: w * z,
      y: 0,
      z: -w * x
    };
  }

  /**
   * Places the character on the disc co-moving with the surface.
   * mode: "edge" (0.76 R) | "rim-lip" (0.90 R) | "center" (0 R)
   */
  spawn(mode = "edge") {
    this.lastSpawnMode = mode;
    const H = this.halfThickness;
    let frac = 0.76;
    if (mode === "center") frac = 0.0;
    else if (mode === "rim-lip") frac = 0.9;

    // Place along the current disc +X spoke so spawn feels consistent relative to disc markings
    const r = frac * this.radius;
    const cosA = Math.cos(this.discAngle);
    const sinA = Math.sin(this.discAngle);
    this.pos.x = r * cosA;
    this.pos.y = H;
    this.pos.z = -r * sinA;

    const vDisc = this.discVelocityAt(this.pos.x, this.pos.z);
    this.vel.x = vDisc.x;
    this.vel.y = 0;
    this.vel.z = vDisc.z;

    this.contact = "top";
    this.airTime = 0;
    this.groundedTime = 0;
    this.coyoteTimer = 0.12;
    this.isSlipping = false;
    this.slipSpeed = 0;
    this.escaped = false;
    this.facingYaw = Math.atan2(-cosA, sinA); // face inward toward the disc center when near the edge
    this._updateDiagnostics();
  }

  /**
   * Adjusts disc radius smoothly while keeping a grounded character attached to the surface.
   */
  setRadius(newRadius) {
    const oldR = this.radius;
    const clamped = Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, newRadius));
    if (clamped === oldR) return;
    const ratio = clamped / oldR;
    this.radius = clamped;

    if (this.contact !== "air") {
      this.pos.x *= ratio;
      this.pos.z *= ratio;
      if (this.contact === "top") this.pos.y = this.halfThickness;
      else if (this.contact === "bottom") this.pos.y = -this.halfThickness;
      else if (this.contact === "rim") {
        this.pos.y *= ratio;
        const r = Math.hypot(this.pos.x, this.pos.z) || 1;
        this.pos.x = (this.pos.x / r) * this.radius;
        this.pos.z = (this.pos.z / r) * this.radius;
      }
      const vDisc = this.discVelocityAt(this.pos.x, this.pos.z);
      this.vel.x = vDisc.x + this.relVel.x;
      this.vel.z = vDisc.z + this.relVel.z;
    }
    this._updateDiagnostics();
  }

  /**
   * Adjusts RPM smoothly; if grounded and not slipping, updates inertial velocity
   * by the tiny delta so changing the slider feels like spinning up a turntable under your feet.
   */
  setRpm(newRpm) {
    const oldW = this.omega;
    this.rpm = Math.max(-MAX_RPM, Math.min(MAX_RPM, newRpm));
    const newW = this.omega;
    if (this.contact !== "air") {
      const dw = newW - oldW;
      // Preserve relative velocity as the turntable accelerates gently
      this.vel.x += dw * this.pos.z;
      this.vel.z += -dw * this.pos.x;
    }
    this._updateDiagnostics();
  }

  /**
   * Advance simulation by dt seconds (clamped and substepped for stability).
   * input: { moveX, moveZ, jumpQueued } where (moveX, moveZ) is desired world horizontal direction (len <= 1).
   */
  step(dt, input) {
    const clampedDt = Math.min(dt, 0.05);
    const substeps = 4;
    const h = clampedDt / substeps;

    this.justLanded = false;
    this.justJumped = false;
    let jumpConsumed = false;

    for (let s = 0; s < substeps; s++) {
      this._substep(h, input, !jumpConsumed && input.jumpQueued, () => {
        jumpConsumed = true;
      });
    }

    this._updateDiagnostics();
  }

  _substep(dt, input, wantJump, consumeJump) {
    const w = this.omega;
    const R = this.radius;
    const H = this.halfThickness;

    // Advance disc rotation angle
    this.discAngle += w * dt;

    // Rotate character's facing yaw with the disc when grounded
    if (this.contact !== "air") {
      this.facingYaw += w * dt;
      this.coyoteTimer = 0.12;
      this.groundedTime += dt;
      this.airTime = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airTime += dt;
      this.groundedTime = 0;
    }

    const g = this.computeGravityAt(this.pos.x, this.pos.y, this.pos.z);
    const vDisc = this.discVelocityAt(this.pos.x, this.pos.z);
    const vRelX = this.vel.x - vDisc.x;
    const vRelY = this.vel.y;
    const vRelZ = this.vel.z - vDisc.z;

    // Handle Jump impulse
    if (wantJump && (this.contact !== "air" || this.coyoteTimer > 0)) {
      consumeJump();
      const n = this.surfaceNormal;
      // Blend surface normal with local perceived "up" so jumping near a steep edge feels natural
      const effX = g.x + w * w * this.pos.x;
      const effY = g.y;
      const effZ = g.z + w * w * this.pos.z;
      const effLen = Math.hypot(effX, effY, effZ) || 1;
      const upX = -effX / effLen;
      const upY = -effY / effLen;
      const upZ = -effZ / effLen;

      // 72% surface normal + 28% perceived up, normalized
      let jx = n.x * 0.72 + upX * 0.28;
      let jy = n.y * 0.72 + upY * 0.28;
      let jz = n.z * 0.72 + upZ * 0.28;
      const jLen = Math.hypot(jx, jy, jz) || 1;
      jx /= jLen;
      jy /= jLen;
      jz /= jLen;

      // Ensure clear separation from surface
      this.vel.x += jx * this.jumpSpeed;
      this.vel.y += jy * this.jumpSpeed;
      this.vel.z += jz * this.jumpSpeed;
      this.pos.x += n.x * 0.08;
      this.pos.y += n.y * 0.08;
      this.pos.z += n.z * 0.08;

      this.contact = "air";
      this.coyoteTimer = 0;
      this.isSlipping = false;
      this.justJumped = true;
    }

    const prevX = this.pos.x;
    const prevY = this.pos.y;
    const prevZ = this.pos.z;

    if (this.contact === "top" || this.contact === "bottom") {
      const ny = this.contact === "top" ? 1 : -1;
      const gn = g.y * ny; // negative when gravity pulls into the face

      if (gn >= 0) {
        // Gravity pulls away from this face -> lift off!
        this.contact = "air";
      } else {
        const N = -gn; // normal force per unit mass (> 0)
        const maxStaticF = this.staticMu * N;
        const maxKineticF = this.kineticMu * N;

        // Horizontal effective external acceleration in rotating frame: g_horiz + centrifugal
        const extX = g.x + w * w * this.pos.x;
        const extZ = g.z + w * w * this.pos.z;
        const extMag = Math.hypot(extX, extZ);

        const inputMag = Math.hypot(input.moveX, input.moveZ);
        let fx = 0;
        let fz = 0;

        if (inputMag > 0.05) {
          // Player is trying to walk!
          // Scale max walking speed down when fighting a steep apparent slope
          const tiltRad = Math.atan2(extMag, Math.max(N, 0.01));
          const slopePenalty = Math.max(0.28, Math.cos(tiltRad));
          const targetSpeed = this.walkSpeed * Math.min(1, inputMag) * slopePenalty;
          const dirX = input.moveX / inputMag;
          const dirZ = input.moveZ / inputMag;
          const targetVx = dirX * targetSpeed;
          const targetVz = dirZ * targetSpeed;

          // Desired boot traction force: proportional drive toward desired relative speed
          // PLUS partial brace against static slope/centrifugal pull,
          // deliberately NOT cancelling Coriolis (-2 w x v_rel) so walking curves on a spinning disc!
          const braceRatio = 0.78;
          let desX = this.walkDriveGain * (targetVx - vRelX) - extX * braceRatio;
          let desZ = this.walkDriveGain * (targetVz - vRelZ) - extZ * braceRatio;

          // Cap boot force by physical leg strength + traction (mu * N)
          const legCap = Math.max(14.0, 2.2 * N);
          const cap = Math.min(maxStaticF, legCap);
          const desMag = Math.hypot(desX, desZ);

          if (desMag > cap) {
            // Traction limit exceeded — boots slip!
            const s = maxKineticF / desMag;
            fx = desX * s;
            fz = desZ * s;
            this.isSlipping = true;
          } else {
            fx = desX;
            fz = desZ;
            this.isSlipping = false;
          }

          // Smoothly rotate facing toward intended walk direction
          const desiredYaw = Math.atan2(dirX, dirZ);
          this.facingYaw = lerpAngle(this.facingYaw, desiredYaw, Math.min(1, dt * 10));
        } else {
          // Standing still: static friction tries to keep character locked to the disc surface
          const relSpeed = Math.hypot(vRelX, vRelZ);
          // Required holding force to stay pinned to rotating disc:
          // counter horizontal gravity + provide centripetal accel (-w^2 r) + damp residual relative velocity
          const stopGain = 14.0;
          const holdX = -extX - vRelX * stopGain;
          const holdZ = -extZ - vRelZ * stopGain;
          const holdMag = Math.hypot(holdX, holdZ);

          if (relSpeed < 0.35 && extMag <= maxStaticF) {
            // Static friction holds firmly!
            const clampedMag = Math.min(holdMag, maxStaticF);
            const scale = holdMag > 1e-6 ? clampedMag / holdMag : 0;
            fx = holdX * scale;
            fz = holdZ * scale;
            this.isSlipping = false;
          } else if (holdMag <= maxStaticF && relSpeed < 0.6) {
            fx = holdX;
            fz = holdZ;
            this.isSlipping = false;
          } else {
            // Kinetic friction opposes sliding velocity (or impending motion if just breaking free)
            this.isSlipping = true;
            if (relSpeed > 0.05) {
              fx = -(vRelX / relSpeed) * maxKineticF;
              fz = -(vRelZ / relSpeed) * maxKineticF;
            } else if (extMag > 1e-6) {
              fx = -(extX / extMag) * maxKineticF;
              fz = -(extZ / extMag) * maxKineticF;
            }
          }
        }

        // Integrate inertial horizontal velocity: a = g_horiz + boot_traction
        this.vel.x += (g.x + fx) * dt;
        this.vel.z += (g.z + fz) * dt;
        this.vel.y = 0;

        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        this.pos.y = ny * H;

        // Check if character stepped or slid past the disc edge!
        const newR = Math.hypot(this.pos.x, this.pos.z);
        if (newR > R) {
          this.contact = "air";
          this.isSlipping = false;
        }
      }
    } else if (this.contact === "rim") {
      // Standing sideways on the outer cylindrical edge wall!
      const r = Math.hypot(this.pos.x, this.pos.z) || 1;
      const nx = this.pos.x / r;
      const nz = this.pos.z / r;

      // Radial inward gravity vs outward centrifugal acceleration
      const gRadial = g.x * nx + g.z * nz; // negative = pulls into rim wall
      const aCentrifugal = w * w * r;      // positive = pushes off rim wall
      const netOutward = gRadial + aCentrifugal;

      if (netOutward >= -0.05) {
        // Centrifugal force flings character right off the rim!
        this.contact = "air";
        this.pos.x += nx * 0.05;
        this.pos.z += nz * 0.05;
      } else {
        const N = -netOutward;
        const maxF = this.staticMu * N;
        // Tangent vector along rim circumference (CCW from above)
        const tx = -nz;
        const tz = nx;

        const vRelTang = vRelX * tx + vRelZ * tz;
        const inputTang = input.moveX * tx + input.moveZ * tz;
        // Pushing radially inward (towards center) climbs toward the top face
        const inputInward = -(input.moveX * nx + input.moveZ * nz);

        const targetTang = inputTang * this.walkSpeed * 0.75;
        const targetVy = inputInward * this.walkSpeed * 0.7;

        let fTang = this.walkDriveGain * (targetTang - vRelTang);
        let fY = this.walkDriveGain * (targetVy - vRelY) - g.y * 0.85;
        const fMag = Math.hypot(fTang, fY);
        if (fMag > maxF) {
          fTang *= maxF / fMag;
          fY *= maxF / fMag;
          this.isSlipping = true;
        } else {
          this.isSlipping = false;
        }

        // Apply tangential & vertical acceleration; keep pinned to cylinder radius R
        const aTang = fTang;
        const aY = g.y + fY;
        const nextVTang = (this.vel.x * tx + this.vel.z * tz) + aTang * dt;
        const nextVy = this.vel.y + aY * dt;

        // Reconstruct velocity on cylinder surface (zero radial velocity)
        this.vel.x = nextVTang * tx;
        this.vel.z = nextVTang * tz;
        this.vel.y = nextVy;

        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        this.pos.y += this.vel.y * dt;

        // Re-project onto rim radius
        const nr = Math.hypot(this.pos.x, this.pos.z) || 1;
        this.pos.x = (this.pos.x / nr) * R;
        this.pos.z = (this.pos.z / nr) * R;

        // Climb over the top or bottom lip onto the flat face!
        if (this.pos.y > H) {
          this.pos.y = H;
          this.pos.x *= 0.985;
          this.pos.z *= 0.985;
          this.vel.y = 0;
          this.contact = "top";
        } else if (this.pos.y < -H) {
          this.pos.y = -H;
          this.pos.x *= 0.985;
          this.pos.z *= 0.985;
          this.vel.y = 0;
          this.contact = "bottom";
        }
      }
    }

    // Airborne ballistic motion (pure Newtonian gravity in inertial frame!)
    if (this.contact === "air") {
      // Very gentle air control only when close to the disc so jumping stays fun
      const dist = Math.hypot(this.pos.x, this.pos.y, this.pos.z);
      const nearDisc = dist < R * 2.2;
      const ax = g.x + (nearDisc ? input.moveX * this.airControl : 0);
      const ay = g.y;
      const az = g.z + (nearDisc ? input.moveZ * this.airControl : 0);

      this.vel.x += ax * dt;
      this.vel.y += ay * dt;
      this.vel.z += az * dt;

      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;
      this.pos.z += this.vel.z * dt;

      // Rigid cylinder collision check (top, bottom, and cylindrical rim)
      const rNow = Math.hypot(this.pos.x, this.pos.z);
      if (rNow <= R && Math.abs(this.pos.y) <= H) {
        const prevR = Math.hypot(prevX, prevZ);
        const penTop = H - this.pos.y;
        const penBottom = this.pos.y + H;
        const penRim = R - rNow;

        if (prevY >= H - 0.15 || (penTop <= penBottom && penTop <= penRim)) {
          this.pos.y = H;
          if (this.vel.y < 0) this.vel.y = 0;
          this.contact = "top";
          this.justLanded = true;
        } else if (prevY <= -H + 0.15 || (penBottom <= penTop && penBottom <= penRim)) {
          this.pos.y = -H;
          if (this.vel.y > 0) this.vel.y = 0;
          this.contact = "bottom";
          this.justLanded = true;
        } else if (prevR >= R - 0.2 || penRim <= penTop) {
          const nx = rNow > 1e-6 ? this.pos.x / rNow : 1;
          const nz = rNow > 1e-6 ? this.pos.z / rNow : 0;
          this.pos.x = nx * R;
          this.pos.z = nz * R;
          // Cancel inward radial velocity
          const vr = this.vel.x * nx + this.vel.z * nz;
          if (vr < 0) {
            this.vel.x -= vr * nx;
            this.vel.z -= vr * nz;
          }
          this.contact = "rim";
          this.justLanded = true;
        }
      }
    }
  }

  _updateDiagnostics() {
    const w = this.omega;
    const R = this.radius;
    const H = this.halfThickness;

    const g = this.computeGravityAt(this.pos.x, this.pos.y, this.pos.z);
    this.gVec = g;

    const vDisc = this.discVelocityAt(this.pos.x, this.pos.z);
    this.relVel = {
      x: this.vel.x - vDisc.x,
      y: this.vel.y,
      z: this.vel.z - vDisc.z
    };

    // Centrifugal acceleration in rotating frame: w^2 * r_horiz
    const cX = w * w * this.pos.x;
    const cZ = w * w * this.pos.z;
    this.centrifugalVec = { x: cX, y: 0, z: cZ };

    // Coriolis acceleration in rotating frame: -2 * (omega x v_rel)
    // omega = (0, w, 0) => omega x v_rel = (w * v_rel_z, 0, -w * v_rel_x)
    // -2 * (omega x v_rel) = (-2 * w * v_rel_z, 0, +2 * w * v_rel_x)
    this.coriolisVec = {
      x: -2 * w * this.relVel.z,
      y: 0,
      z: 2 * w * this.relVel.x
    };

    // Effective gravity (gravity + centrifugal) defines local perceived "down"
    this.effGravityVec = {
      x: g.x + cX,
      y: g.y,
      z: g.z + cZ
    };

    // Surface normal
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (this.contact === "top") {
      this.surfaceNormal = { x: 0, y: 1, z: 0 };
    } else if (this.contact === "bottom") {
      this.surfaceNormal = { x: 0, y: -1, z: 0 };
    } else if (this.contact === "rim") {
      this.surfaceNormal = r > 1e-6 ? { x: this.pos.x / r, y: 0, z: this.pos.z / r } : { x: 1, y: 0, z: 0 };
    } else {
      // Airborne: reference top/bottom/rim normal loosely for HUD tilt
      this.surfaceNormal = this.pos.y >= 0 ? { x: 0, y: 1, z: 0 } : { x: 0, y: -1, z: 0 };
    }

    // Apparent tilt angle between surface normal and local perceived "up" (-effGravity)
    const effLen = Math.hypot(this.effGravityVec.x, this.effGravityVec.y, this.effGravityVec.z);
    if (effLen > 1e-5) {
      const upDotN =
        (-this.effGravityVec.x * this.surfaceNormal.x -
          this.effGravityVec.y * this.surfaceNormal.y -
          this.effGravityVec.z * this.surfaceNormal.z) /
        effLen;
      const clampedDot = Math.max(-1, Math.min(1, upDotN));
      this.apparentTiltDeg = (Math.acos(clampedDot) * 180) / Math.PI;
    } else {
      this.apparentTiltDeg = 0;
    }

    this.normalForce = Math.max(
      0,
      -(
        this.effGravityVec.x * this.surfaceNormal.x +
        this.effGravityVec.y * this.surfaceNormal.y +
        this.effGravityVec.z * this.surfaceNormal.z
      )
    );

    this.slipSpeed = Math.hypot(this.relVel.x, this.relVel.z);

    // Distance from disc surface
    const dr = Math.max(0, r - R);
    const dy = Math.max(0, Math.abs(this.pos.y) - H);
    this.altitude = Math.hypot(dr, dy);
    this.radialDistance = r;
    this.radialRatio = r / R;

    // Detect escape into deep space
    const distFromOrigin = Math.hypot(this.pos.x, this.pos.y, this.pos.z);
    const radialOutVel =
      distFromOrigin > 1e-5
        ? (this.pos.x * this.vel.x + this.pos.y * this.vel.y + this.pos.z * this.vel.z) / distFromOrigin
        : 0;
    this.escaped = this.contact === "air" && (distFromOrigin > R * 3.8 || (distFromOrigin > R * 2.2 && radialOutVel > 12));
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
