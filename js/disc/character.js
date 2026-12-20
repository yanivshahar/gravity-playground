/**
 * 3D Articulated Explorer Character + Live 3D Force Vector Arrows.
 *
 * Visually conveys flat-disc physics:
 * - Smoothly aligns body posture to local perceived "up" (-g_eff), so standing
 *   near a stationary rim leans dramatically outward like climbing a cliff, while
 *   fast rotation banks the character inward!
 * - Procedural walk, steep uphill scramble, sliding/slipping, airborne jump,
 *   and zero-g deep-space tumble animations.
 */
import * as THREE from "three";

const UP_Y = new THREE.Vector3(0, 1, 0);

export class DiscCharacter {
  constructor() {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group(); // rotated so +Y aligns with local effective up
    this.yawGroup = new THREE.Group();  // faces walking direction around local up
    this.bodyPivot.add(this.yawGroup);
    this.root.add(this.bodyPivot);

    // Materials (updated dynamically when switching themes)
    this.suitMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.42,
      metalness: 0.1
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.3,
      metalness: 0.25,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35
    });
    this.darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.2
    });
    this.visorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.85,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22
    });
    this.statusLightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    this._buildRig();
    this._buildForceArrows();

    // Animation state
    this.currentUp = new THREE.Vector3(0, 1, 0);
    this.walkPhase = 0;
    this.tumbleAngle = 0;
    this.crouch = 0;
  }

  _buildRig() {
    // Character total height ~ 2.4 m (feet at y = 0 in local yawGroup space)
    const castShadow = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      return mesh;
    };

    // Torso group (allows crouch & forward lean)
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 1.25;
    this.yawGroup.add(this.torsoGroup);

    // Chest
    const torsoGeo = new THREE.CapsuleGeometry(0.28, 0.46, 6, 12);
    const torso = castShadow(new THREE.Mesh(torsoGeo, this.suitMat));
    torso.position.y = 0.08;
    this.torsoGroup.add(torso);

    // Accent chest belt/stripe
    const beltGeo = new THREE.CylinderGeometry(0.295, 0.295, 0.13, 14);
    const belt = castShadow(new THREE.Mesh(beltGeo, this.accentMat));
    belt.position.y = -0.1;
    this.torsoGroup.add(belt);

    // Backpack (on -Z side so +Z is forward!)
    const packGeo = new THREE.BoxGeometry(0.42, 0.54, 0.24);
    const pack = castShadow(new THREE.Mesh(packGeo, this.darkMat));
    pack.position.set(0, 0.12, -0.32);
    this.torsoGroup.add(pack);

    // Backpack live status beacon (cyan = grip, amber = slipping, magenta = airborne/flung)
    const beaconGeo = new THREE.SphereGeometry(0.08, 10, 10);
    const beacon = new THREE.Mesh(beaconGeo, this.statusLightMat);
    beacon.position.set(0, 0.24, -0.46);
    this.torsoGroup.add(beacon);

    // Head + Helmet
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.62;
    this.torsoGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(0.32, 16, 14);
    const head = castShadow(new THREE.Mesh(headGeo, this.suitMat));
    this.headGroup.add(head);

    // Visor on +Z face (clearly shows which direction character is facing!)
    const visorGeo = new THREE.SphereGeometry(0.26, 14, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.46);
    const visor = new THREE.Mesh(visorGeo, this.visorMat);
    visor.position.set(0, 0.02, 0.12);
    visor.rotation.y = Math.PI * 0.5;
    this.headGroup.add(visor);

    // Helmet rim stripe
    const rimGeo = new THREE.TorusGeometry(0.31, 0.035, 8, 20);
    const rim = new THREE.Mesh(rimGeo, this.accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.18;
    this.headGroup.add(rim);

    // Arms
    this.leftArm = this._makeLimb(0.1, 0.58, this.suitMat, this.accentMat);
    this.leftArm.position.set(-0.37, 0.34, 0);
    this.torsoGroup.add(this.leftArm);

    this.rightArm = this._makeLimb(0.1, 0.58, this.suitMat, this.accentMat);
    this.rightArm.position.set(0.37, 0.34, 0);
    this.torsoGroup.add(this.rightArm);

    // Legs (pivoted at hips)
    this.leftLeg = this._makeLimb(0.12, 0.74, this.suitMat, this.darkMat, true);
    this.leftLeg.position.set(-0.16, 0.92, 0);
    this.yawGroup.add(this.leftLeg);

    this.rightLeg = this._makeLimb(0.12, 0.74, this.suitMat, this.darkMat, true);
    this.rightLeg.position.set(0.16, 0.92, 0);
    this.yawGroup.add(this.rightLeg);

    // Contact shadow circle underneath feet
    const shadowGeo = new THREE.CircleGeometry(0.62, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
  }

  _makeLimb(radius, length, mat, tipMat, isLeg = false) {
    const pivot = new THREE.Group();
    const shaftGeo = new THREE.CapsuleGeometry(radius, length * 0.65, 5, 10);
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.castShadow = true;
    shaft.position.y = -length * 0.5;
    pivot.add(shaft);

    if (isLeg) {
      const bootGeo = new THREE.BoxGeometry(radius * 2.1, 0.16, radius * 3.1);
      const boot = new THREE.Mesh(bootGeo, tipMat);
      boot.castShadow = true;
      boot.position.set(0, -length - 0.08, 0.07);
      pivot.add(boot);
    } else {
      const gloveGeo = new THREE.SphereGeometry(radius * 1.15, 8, 8);
      const glove = new THREE.Mesh(gloveGeo, tipMat);
      glove.position.y = -length - 0.04;
      pivot.add(glove);
    }
    return pivot;
  }

  _buildForceArrows() {
    this.arrowsGroup = new THREE.Group();

    this.arrowGravity = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1, 0xf59e0b, 0.55, 0.32);
    this.arrowCentrifugal = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, 0xec4899, 0.55, 0.32);
    this.arrowCoriolis = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0x22d3ee, 0.55, 0.32);
    this.arrowEffective = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1, 0xa3e635, 0.6, 0.36);

    this.arrowsGroup.add(this.arrowGravity);
    this.arrowsGroup.add(this.arrowCentrifugal);
    this.arrowsGroup.add(this.arrowCoriolis);
    this.arrowsGroup.add(this.arrowEffective);
  }

  applyTheme(planet) {
    const accent = new THREE.Color(planet.accentColor || "#38bdf8");
    this.accentMat.color.copy(accent);
    this.accentMat.emissive.copy(accent);
    this.visorMat.emissive.copy(accent);

    // Keep character crisp & high-contrast against bright or dark surfaces
    const suitHex = planet.id === "earth" || planet.id === "arrakis" || planet.id === "sun" ? 0xf8fafc : 0xe2e8f0;
    this.suitMat.color.setHex(suitHex);
  }

  setVectorsVisible(visible) {
    this.arrowsGroup.visible = visible;
  }

  update(dt, physics, inputMag) {
    // Move root to feet position
    this.root.position.set(physics.pos.x, physics.pos.y, physics.pos.z);

    // Determine desired "up" direction for character posture: opposite of effective gravity!
    const eff = physics.effGravityVec;
    const effLen = Math.hypot(eff.x, eff.y, eff.z);
    const targetUp = new THREE.Vector3();

    if (effLen > 0.25 && !physics.escaped) {
      targetUp.set(-eff.x / effLen, -eff.y / effLen, -eff.z / effLen);
    } else {
      targetUp.set(physics.surfaceNormal.x, physics.surfaceNormal.y, physics.surfaceNormal.z);
    }

    // Smoothly align character's up axis to perceived local up
    const alignRate = physics.contact === "air" ? 3.5 : 10.0;
    this.currentUp.lerp(targetUp, Math.min(1, dt * alignRate)).normalize();

    const alignQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, this.currentUp);
    this.bodyPivot.quaternion.copy(alignQuat);

    // Facing yaw around local up axis
    this.yawGroup.rotation.set(0, physics.facingYaw, 0);

    // Landing squash recovery
    if (physics.justLanded) this.crouch = 0.85;
    this.crouch = Math.max(0, this.crouch - dt * 4.5);

    // Status light color
    if (physics.escaped) {
      this.statusLightMat.color.setHex(0xf43f5e); // rose red: flung into space
    } else if (physics.contact === "air") {
      this.statusLightMat.color.setHex(0xec4899); // magenta: airborne
    } else if (physics.isSlipping) {
      this.statusLightMat.color.setHex(0xf59e0b); // amber: slipping!
    } else {
      this.statusLightMat.color.setHex(0x38bdf8); // cyan: grounded grip
    }

    // Limb animation states
    const speed = physics.slipSpeed;
    const tiltRad = (physics.apparentTiltDeg * Math.PI) / 180;

    if (physics.contact === "air") {
      // Airborne jump / space fling pose
      const lift = Math.min(1, Math.abs(physics.vel.y) / 10);
      this.torsoGroup.position.y = 1.25;
      this.torsoGroup.rotation.x = 0.15;
      this.torsoGroup.rotation.z = 0;

      if (physics.escaped) {
        this.tumbleAngle += dt * 2.8;
        this.torsoGroup.rotation.x = Math.sin(this.tumbleAngle) * 0.45;
        this.torsoGroup.rotation.z = Math.cos(this.tumbleAngle * 0.8) * 0.35;
        this.leftArm.rotation.x = -1.6 + Math.sin(this.tumbleAngle * 3) * 0.4;
        this.rightArm.rotation.x = -1.6 - Math.sin(this.tumbleAngle * 3) * 0.4;
        this.leftArm.rotation.z = -0.8;
        this.rightArm.rotation.z = 0.8;
        this.leftLeg.rotation.x = Math.sin(this.tumbleAngle * 2.5) * 0.55;
        this.rightLeg.rotation.x = -Math.sin(this.tumbleAngle * 2.5) * 0.55;
      } else {
        this.leftArm.rotation.x = -0.7 - lift * 0.6;
        this.rightArm.rotation.x = -0.7 - lift * 0.6;
        this.leftArm.rotation.z = -0.45;
        this.rightArm.rotation.z = 0.45;
        this.leftLeg.rotation.x = -0.38;
        this.rightLeg.rotation.x = 0.25;
      }
    } else if (physics.isSlipping) {
      // Slipping / skidding pose: wide unstable stance + flailing arms!
      this.walkPhase += dt * (8 + speed * 0.8);
      this.torsoGroup.position.y = 1.15 - this.crouch * 0.18;
      this.torsoGroup.rotation.x = -0.18; // leaning back on heels
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.12;

      this.leftArm.rotation.x = -0.9 + Math.sin(this.walkPhase * 1.4) * 0.45;
      this.rightArm.rotation.x = -0.9 - Math.sin(this.walkPhase * 1.4) * 0.45;
      this.leftArm.rotation.z = -0.75;
      this.rightArm.rotation.z = 0.75;

      this.leftLeg.rotation.x = -0.35 + Math.sin(this.walkPhase) * 0.15;
      this.rightLeg.rotation.x = 0.28 - Math.sin(this.walkPhase) * 0.15;
    } else if (speed > 0.35 || inputMag > 0.1) {
      // Walking or steep-slope scrambling
      const strain = Math.min(1, tiltRad / 0.85);
      const strideFreq = 4.2 + speed * 1.65 + strain * 2.2;
      this.walkPhase += dt * strideFreq;
      const swing = Math.min(0.95, 0.22 + speed * 0.11);

      const bob = Math.abs(Math.sin(this.walkPhase)) * 0.09;
      this.torsoGroup.position.y = 1.24 + bob - this.crouch * 0.22;
      // Lean forward when climbing hard or running
      this.torsoGroup.rotation.x = 0.12 + strain * 0.34;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.05;

      this.leftLeg.rotation.x = Math.sin(this.walkPhase) * swing;
      this.rightLeg.rotation.x = -Math.sin(this.walkPhase) * swing;

      this.leftArm.rotation.x = -Math.sin(this.walkPhase) * swing * 0.85 - strain * 0.35;
      this.rightArm.rotation.x = Math.sin(this.walkPhase) * swing * 0.85 - strain * 0.35;
      this.leftArm.rotation.z = -0.12 - strain * 0.22;
      this.rightArm.rotation.z = 0.12 + strain * 0.22;
    } else {
      // Idle breathing stance (balanced against tilt!)
      this.walkPhase += dt * 2.2;
      this.torsoGroup.position.y = 1.25 + Math.sin(this.walkPhase) * 0.02 - this.crouch * 0.22;
      this.torsoGroup.rotation.x = 0;
      this.torsoGroup.rotation.z = 0;

      const spread = Math.min(0.4, tiltRad * 0.35);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0, Math.min(1, dt * 10));
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.z = -0.14 - spread;
      this.rightArm.rotation.z = 0.14 + spread;
    }

    // Update contact shadow position on disc surface
    const r = Math.hypot(physics.pos.x, physics.pos.z);
    const overDisc = r <= physics.radius && physics.pos.y >= physics.halfThickness - 0.1;
    if (overDisc && physics.altitude < 22) {
      this.contactShadow.visible = true;
      this.contactShadow.position.set(physics.pos.x, physics.halfThickness + 0.04, physics.pos.z);
      const fade = Math.max(0, 1 - physics.altitude / 22);
      const scale = 0.55 + fade * 0.55;
      this.contactShadow.scale.set(scale, scale, 1);
      this.contactShadow.material.opacity = 0.42 * fade;
    } else {
      this.contactShadow.visible = false;
    }

    // Update live 3D force vector arrows anchored at character's chest
    const chestPos = new THREE.Vector3(physics.pos.x, physics.pos.y, physics.pos.z).addScaledVector(
      this.currentUp,
      1.35
    );
    this.arrowsGroup.position.copy(chestPos);

    this._setArrow(this.arrowGravity, physics.gVec, 1.0);
    this._setArrow(this.arrowCentrifugal, physics.centrifugalVec, 1.0);
    this._setArrow(this.arrowCoriolis, physics.coriolisVec, 1.35); // slightly boosted for visual clarity
    this._setArrow(this.arrowEffective, physics.effGravityVec, 1.0);
  }

  _setArrow(arrow, vec, gain) {
    const mag = Math.hypot(vec.x, vec.y, vec.z);
    if (mag < 0.25) {
      arrow.visible = false;
      return;
    }
    arrow.visible = true;
    const dir = new THREE.Vector3(vec.x / mag, vec.y / mag, vec.z / mag);
    // Smooth logarithmic-like display length so both gentle and huge forces stay readable
    const len = Math.min(7.5, Math.max(0.9, Math.log1p(mag * 0.38 * gain) * 2.65));
    arrow.setDirection(dir);
    arrow.setLength(len, Math.min(0.65, len * 0.28), Math.min(0.36, len * 0.16));
  }
}
