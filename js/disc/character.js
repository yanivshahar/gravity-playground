/**
 * Sleek Stylized Indie-Game 3D Character (Super Meat Boy 3D / Teeto / Astro Bot vibe)
 * + Dynamic Expressive Cartoon Face + Razor-Lean 3D Force Vector Arrows.
 */
import * as THREE from "three";
import { makeToonMat, addCartoonOutline } from "./textures.js?v=4";

const UP_Y = new THREE.Vector3(0, 1, 0);

/**
 * Custom sleek, lean 3D vector arrow (slender glowing shaft + crisp narrow cone head).
 * Much cleaner and less cluttered than Three.js's chunky default ArrowHelper.
 */
class SleekArrow {
  constructor(colorHex) {
    this.group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92
    });

    // Unit-height shaft (y: 0 -> 1)
    const shaftGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 8);
    shaftGeo.translate(0, 0.5, 0);
    this.shaft = new THREE.Mesh(shaftGeo, mat);

    // Slender crisp arrowhead
    const headGeo = new THREE.ConeGeometry(0.115, 0.42, 10);
    headGeo.translate(0, 0.21, 0);
    this.head = new THREE.Mesh(headGeo, mat);

    this.group.add(this.shaft, this.head);
    this._quat = new THREE.Quaternion();
  }

  setVector(dirX, dirY, dirZ, length) {
    const dir = new THREE.Vector3(dirX, dirY, dirZ).normalize();
    this._quat.setFromUnitVectors(UP_Y, dir);
    this.group.quaternion.copy(this._quat);

    const headLen = Math.min(0.46, Math.max(0.28, length * 0.2));
    const shaftLen = Math.max(0.05, length - headLen);
    this.shaft.scale.set(1, shaftLen, 1);
    this.head.position.y = shaftLen;
    const headScale = headLen / 0.42;
    this.head.scale.set(headScale, headScale, headScale);
  }

  get visible() {
    return this.group.visible;
  }

  set visible(v) {
    this.group.visible = v;
  }
}

function createFaceCanvasTexture(mood) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  // Warm bright face canvas
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(0, 0, 256, 256);

  // Soft rosy cartoon cheeks
  ctx.fillStyle = "#fb7185";
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(58, 152, 22, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(198, 152, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "#111827";
  ctx.fillStyle = "#111827";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (mood === "escaped") {
    const drawWideEye = (x, y) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    };
    drawWideEye(84, 108);
    drawWideEye(172, 108);

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(52, 74);
    ctx.lineTo(106, 62);
    ctx.moveTo(204, 74);
    ctx.lineTo(150, 62);
    ctx.stroke();

    ctx.fillStyle = "#be123c";
    ctx.beginPath();
    ctx.ellipse(128, 182, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.stroke();
  } else if (mood === "slipping") {
    const drawSurprisedEye = (x, y) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(x, y + 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x - 4, y, 4, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSurprisedEye(84, 110);
    drawSurprisedEye(172, 110);

    // Blue cartoon sweat drop
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(216, 48);
    ctx.quadraticCurveTo(234, 76, 216, 86);
    ctx.quadraticCurveTo(198, 76, 216, 48);
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(92, 178);
    ctx.quadraticCurveTo(110, 162, 128, 178);
    ctx.quadraticCurveTo(146, 194, 164, 178);
    ctx.stroke();
  } else if (mood === "jump") {
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.arc(84, 114, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(172, 114, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(128, 164, 32, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.stroke();
  } else if (mood === "strain") {
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(64, 96);
    ctx.lineTo(100, 112);
    ctx.lineTo(64, 128);
    ctx.moveTo(192, 96);
    ctx.lineTo(156, 112);
    ctx.lineTo(192, 128);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(106, 166);
    ctx.arcTo(160, 166, 160, 190, 10);
    ctx.arcTo(160, 190, 96, 190, 10);
    ctx.arcTo(96, 190, 96, 166, 10);
    ctx.arcTo(96, 166, 160, 166, 10);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 6.5;
    ctx.stroke();
  } else {
    const drawHappyEye = (x, y) => {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x - 5, y - 7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 5, y + 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    };
    drawHappyEye(84, 112);
    drawHappyEye(172, 112);

    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(128, 158, 27, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DiscCharacter {
  constructor() {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.squashGroup = new THREE.Group();
    this.yawGroup = new THREE.Group();

    this.bodyPivot.add(this.squashGroup);
    this.squashGroup.add(this.yawGroup);
    this.root.add(this.bodyPivot);

    this.suitMat = makeToonMat({ color: 0xffffff });
    this.accentMat = makeToonMat({ color: 0x38bdf8 });
    this.pantsMat = makeToonMat({ color: 0x2563eb });
    this.bootMat = makeToonMat({ color: 0xf97316 });
    this.packMat = makeToonMat({ color: 0x334155 });
    this.statusLightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    this.faceTextures = {
      happy: createFaceCanvasTexture("happy"),
      strain: createFaceCanvasTexture("strain"),
      slipping: createFaceCanvasTexture("slipping"),
      jump: createFaceCanvasTexture("jump"),
      escaped: createFaceCanvasTexture("escaped")
    };
    this.currentMood = "happy";
    this.faceMat = new THREE.MeshBasicMaterial({ map: this.faceTextures.happy });

    this._buildSleekRig();
    this._buildForceArrows();

    this.currentUp = new THREE.Vector3(0, 1, 0);
    this.walkPhase = 0;
    this.tumbleAngle = 0;
    this.squashAmt = 0;
  }

  _buildSleekRig() {
    // Sleek, subtle outline (1.045) for crisp indie-game silhouette without heavy black muddiness
    const makePiece = (geo, mat, outlineScale = 1.045) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      if (outlineScale > 1) addCartoonOutline(m, outlineScale, 0x111827);
      return m;
    };

    // Torso
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 1.14;
    this.yawGroup.add(this.torsoGroup);

    const torso = makePiece(new THREE.CapsuleGeometry(0.4, 0.42, 8, 16), this.suitMat, 1.05);
    torso.position.y = 0.08;
    this.torsoGroup.add(torso);

    const belt = makePiece(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16), this.accentMat, 1.04);
    belt.position.y = -0.14;
    this.torsoGroup.add(belt);

    const collar = makePiece(new THREE.TorusGeometry(0.35, 0.1, 10, 18), this.bootMat, 1.06);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.43;
    this.torsoGroup.add(collar);

    // Compact sleek jetpack on -Z
    const pack = makePiece(new THREE.BoxGeometry(0.48, 0.56, 0.28), this.packMat, 1.05);
    pack.position.set(0, 0.12, -0.4);
    this.torsoGroup.add(pack);

    // Glowing antenna bobble
    const antStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.3, 8),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    antStem.position.set(0.14, 0.52, -0.4);
    this.torsoGroup.add(antStem);

    const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), this.statusLightMat);
    addCartoonOutline(antBall, 1.14, 0x111827);
    antBall.position.set(0.14, 0.69, -0.4);
    this.torsoGroup.add(antBall);

    // Oversized expressive cartoon head
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.94;
    this.torsoGroup.add(this.headGroup);

    const head = makePiece(new THREE.SphereGeometry(0.54, 22, 18), this.suitMat, 1.045);
    this.headGroup.add(head);

    const earGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14);
    const earL = makePiece(earGeo, this.accentMat, 1.07);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.54, 0, 0);
    const earR = makePiece(earGeo, this.accentMat, 1.07);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(0.54, 0, 0);
    this.headGroup.add(earL, earR);

    // Crisp cartoon face seated cleanly outside front of helmet (+Z)
    const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.37, 24), this.faceMat);
    faceMesh.position.set(0, -0.02, 0.548);
    this.headGroup.add(faceMesh);

    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.375, 0.036, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    bezel.position.set(0, -0.02, 0.542);
    this.headGroup.add(bezel);

    // Arms & Legs
    this.leftArm = this._makeLimb(0.13, 0.48, this.suitMat, this.bootMat, false);
    this.leftArm.position.set(-0.49, 0.28, 0);
    this.torsoGroup.add(this.leftArm);

    this.rightArm = this._makeLimb(0.13, 0.48, this.suitMat, this.bootMat, false);
    this.rightArm.position.set(0.49, 0.28, 0);
    this.torsoGroup.add(this.rightArm);

    this.leftLeg = this._makeLimb(0.15, 0.56, this.pantsMat, this.bootMat, true);
    this.leftLeg.position.set(-0.21, 0.82, 0);
    this.yawGroup.add(this.leftLeg);

    this.rightLeg = this._makeLimb(0.15, 0.56, this.pantsMat, this.bootMat, true);
    this.rightLeg.position.set(0.21, 0.82, 0);
    this.yawGroup.add(this.rightLeg);

    // Soft dark contact shadow under feet
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0b1020,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    this.contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
  }

  _makeLimb(radius, length, mat, tipMat, isLeg) {
    const pivot = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length * 0.55, 6, 12), mat);
    shaft.castShadow = true;
    addCartoonOutline(shaft, 1.07, 0x111827);
    shaft.position.y = -length * 0.5;
    pivot.add(shaft);

    if (isLeg) {
      const bootGeo = new THREE.CapsuleGeometry(radius * 1.12, 0.22, 6, 12);
      bootGeo.rotateX(Math.PI / 2);
      const boot = new THREE.Mesh(bootGeo, tipMat);
      boot.castShadow = true;
      addCartoonOutline(boot, 1.07, 0x111827);
      boot.position.set(0, -length - 0.09, 0.13);
      pivot.add(boot);
    } else {
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.22, 12, 12), tipMat);
      mitten.castShadow = true;
      addCartoonOutline(mitten, 1.08, 0x111827);
      mitten.position.y = -length - 0.05;
      pivot.add(mitten);
    }
    return pivot;
  }

  _buildForceArrows() {
    this.arrowsGroup = new THREE.Group();
    this.arrowGravity = new SleekArrow(0xf59e0b);
    this.arrowCentrifugal = new SleekArrow(0xec4899);
    this.arrowCoriolis = new SleekArrow(0x22d3ee);
    this.arrowEffective = new SleekArrow(0xa3e635);

    this.arrowsGroup.add(
      this.arrowGravity.group,
      this.arrowCentrifugal.group,
      this.arrowCoriolis.group,
      this.arrowEffective.group
    );
  }

  applyTheme(theme) {
    this.suitMat.color.set(theme.suitColor || "#ffffff");
    this.accentMat.color.set(theme.suitTrim || theme.accentColor || "#38bdf8");
    this.pantsMat.color.set(theme.suitPants || "#2563eb");
    this.bootMat.color.set(theme.suitBoots || "#f97316");
  }

  setVectorsVisible(visible) {
    this.arrowsGroup.visible = visible;
  }

  _setMood(mood) {
    if (mood === this.currentMood) return;
    this.currentMood = mood;
    this.faceMat.map = this.faceTextures[mood] || this.faceTextures.happy;
    this.faceMat.needsUpdate = true;
  }

  update(dt, physics, inputMag) {
    this.root.position.set(physics.pos.x, physics.pos.y, physics.pos.z);

    const eff = physics.effGravityVec;
    const effLen = Math.hypot(eff.x, eff.y, eff.z);
    const targetUp = new THREE.Vector3();

    if (effLen > 0.25 && !physics.escaped) {
      targetUp.set(-eff.x / effLen, -eff.y / effLen, -eff.z / effLen);
    } else {
      targetUp.set(physics.surfaceNormal.x, physics.surfaceNormal.y, physics.surfaceNormal.z);
    }

    const alignRate = physics.contact === "air" ? 4.0 : 11.0;
    this.currentUp.lerp(targetUp, Math.min(1, dt * alignRate)).normalize();

    const alignQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, this.currentUp);
    this.bodyPivot.quaternion.copy(alignQuat);
    this.yawGroup.rotation.set(0, physics.facingYaw, 0);

    // Squash & stretch
    if (physics.justJumped) this.squashAmt = -0.32;
    if (physics.justLanded) this.squashAmt = 0.34;
    this.squashAmt = THREE.MathUtils.lerp(this.squashAmt, 0, Math.min(1, dt * 11));

    const sy = Math.max(0.66, 1 - this.squashAmt);
    const sxz = 1 / Math.sqrt(sy);
    this.squashGroup.scale.set(sxz, sy, sxz);

    const speed = physics.slipSpeed;
    const tiltRad = (physics.apparentTiltDeg * Math.PI) / 180;

    if (physics.escaped) {
      this.statusLightMat.color.setHex(0xf43f5e);
      this._setMood("escaped");
    } else if (physics.contact === "air") {
      this.statusLightMat.color.setHex(0xec4899);
      this._setMood(physics.altitude > 6 ? "escaped" : "jump");
    } else if (physics.isSlipping) {
      this.statusLightMat.color.setHex(0xf59e0b);
      this._setMood("slipping");
    } else if (tiltRad > 0.45 && (speed > 0.3 || inputMag > 0.1)) {
      this.statusLightMat.color.setHex(0xfacc15);
      this._setMood("strain");
    } else {
      this.statusLightMat.color.setHex(0x38bdf8);
      this._setMood("happy");
    }

    if (physics.contact === "air") {
      this.torsoGroup.position.y = 1.14;
      if (physics.escaped) {
        this.tumbleAngle += dt * 4.5;
        this.torsoGroup.rotation.x = Math.sin(this.tumbleAngle) * 0.55;
        this.torsoGroup.rotation.z = Math.cos(this.tumbleAngle * 0.9) * 0.45;
        this.headGroup.rotation.z = Math.sin(this.tumbleAngle * 2) * 0.25;
        this.leftArm.rotation.x = -2.2 + Math.sin(this.tumbleAngle * 4) * 0.6;
        this.rightArm.rotation.x = -2.2 - Math.sin(this.tumbleAngle * 4) * 0.6;
        this.leftArm.rotation.z = -0.88;
        this.rightArm.rotation.z = 0.88;
        this.leftLeg.rotation.x = Math.sin(this.tumbleAngle * 3.5) * 0.85;
        this.rightLeg.rotation.x = -Math.sin(this.tumbleAngle * 3.5) * 0.85;
      } else {
        this.torsoGroup.rotation.x = 0.18;
        this.torsoGroup.rotation.z = 0;
        this.headGroup.rotation.z = 0;
        this.leftArm.rotation.x = -1.55;
        this.rightArm.rotation.x = -1.55;
        this.leftArm.rotation.z = -0.58;
        this.rightArm.rotation.z = 0.58;
        this.leftLeg.rotation.x = -0.52;
        this.rightLeg.rotation.x = 0.38;
      }
    } else if (physics.isSlipping) {
      this.walkPhase += dt * (11 + speed * 1.1);
      this.torsoGroup.position.y = 1.06;
      this.torsoGroup.rotation.x = -0.24;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.18;
      this.headGroup.rotation.z = -Math.sin(this.walkPhase) * 0.15;

      this.leftArm.rotation.x = -1.2 + Math.sin(this.walkPhase * 1.8) * 0.9;
      this.rightArm.rotation.x = -1.2 - Math.sin(this.walkPhase * 1.8) * 0.9;
      this.leftArm.rotation.z = -0.9;
      this.rightArm.rotation.z = 0.9;

      this.leftLeg.rotation.x = -0.46 + Math.sin(this.walkPhase) * 0.22;
      this.rightLeg.rotation.x = 0.34 - Math.sin(this.walkPhase) * 0.22;
    } else if (speed > 0.35 || inputMag > 0.1) {
      const strain = Math.min(1, tiltRad / 0.8);
      const strideFreq = 5.0 + speed * 1.9 + strain * 2.5;
      this.walkPhase += dt * strideFreq;
      const swing = Math.min(1.12, 0.32 + speed * 0.14);

      const bounce = Math.abs(Math.sin(this.walkPhase)) * 0.16;
      this.torsoGroup.position.y = 1.12 + bounce;
      this.torsoGroup.rotation.x = 0.15 + strain * 0.36;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.11;
      this.headGroup.rotation.z = -Math.sin(this.walkPhase) * 0.08;

      this.leftLeg.rotation.x = Math.sin(this.walkPhase) * swing;
      this.rightLeg.rotation.x = -Math.sin(this.walkPhase) * swing;

      this.leftArm.rotation.x = -Math.sin(this.walkPhase) * swing * 1.0 - strain * 0.38;
      this.rightArm.rotation.x = Math.sin(this.walkPhase) * swing * 1.0 - strain * 0.38;
      this.leftArm.rotation.z = -0.2 - strain * 0.28;
      this.rightArm.rotation.z = 0.2 + strain * 0.28;
    } else {
      this.walkPhase += dt * 3.0;
      this.torsoGroup.position.y = 1.14 + Math.sin(this.walkPhase) * 0.035;
      this.torsoGroup.rotation.x = 0;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.035;
      this.headGroup.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.045;

      const spread = Math.min(0.5, tiltRad * 0.45);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0, Math.min(1, dt * 10));
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.z = -0.2 - spread;
      this.rightArm.rotation.z = 0.2 + spread;
    }

    // Contact shadow
    const r = Math.hypot(physics.pos.x, physics.pos.z);
    const overDisc = r <= physics.radius && physics.pos.y >= physics.halfThickness - 0.1;
    if (overDisc && physics.altitude < 24) {
      this.contactShadow.visible = true;
      this.contactShadow.position.set(physics.pos.x, physics.halfThickness + 0.04, physics.pos.z);
      const fade = Math.max(0, 1 - physics.altitude / 24);
      const scale = 0.55 + fade * 0.55;
      this.contactShadow.scale.set(scale, scale, 1);
      this.contactShadow.material.opacity = 0.36 * fade;
    } else {
      this.contactShadow.visible = false;
    }

    // Lean 3D Force Vector Arrows anchored at character chest
    const chestPos = new THREE.Vector3(physics.pos.x, physics.pos.y, physics.pos.z).addScaledVector(
      this.currentUp,
      1.4
    );
    this.arrowsGroup.position.copy(chestPos);

    this._setArrow(this.arrowGravity, physics.gVec, 1.0);
    this._setArrow(this.arrowCentrifugal, physics.centrifugalVec, 1.0);
    this._setArrow(this.arrowCoriolis, physics.coriolisVec, 1.35);
    this._setArrow(this.arrowEffective, physics.effGravityVec, 1.0);
  }

  _setArrow(arrow, vec, gain) {
    const mag = Math.hypot(vec.x, vec.y, vec.z);
    if (mag < 0.25) {
      arrow.visible = false;
      return;
    }
    arrow.visible = true;
    const len = Math.min(6.0, Math.max(1.0, Math.log1p(mag * 0.35 * gain) * 2.25));
    arrow.setVector(vec.x, vec.y, vec.z, len);
  }
}
