/**
 * Chunky Cel-Shaded Cartoon Explorer Character + Bold Comic Ink Outlines +
 * Dynamic Expressive Cartoon Face + Live 3D Force Vector Arrows.
 *
 * Features:
 * - Chibi cartoon proportions (oversized head, chunky boots, expressive eyes & mouth!)
 * - Crisp MeshToonMaterial cel-shading + inverted-hull black ink outlines on every limb
 * - Squash-and-stretch on jump takeoff & landing
 * - Facial expressions react live to physics: happy, strained uphill, panicked slipping,
 *   joyful jumping, and dizzy/panicked when flung off the edge into space!
 */
import * as THREE from "three";
import { makeToonMat, addCartoonOutline } from "./textures.js";

const UP_Y = new THREE.Vector3(0, 1, 0);

function createFaceCanvasTexture(mood) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  // Warm bright cartoon face skin/display backdrop
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(0, 0, 256, 256);

  // Rosy cartoon cheeks
  ctx.fillStyle = "#fb7185";
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(58, 152, 22, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(198, 152, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "#0b1020";
  ctx.fillStyle = "#0b1020";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (mood === "escaped") {
    // Huge panicked cartoon spiral/X_X wide eyes + screaming mouth!
    const drawWideEye = (x, y) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = "#0b1020";
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    };
    drawWideEye(84, 108);
    drawWideEye(172, 108);

    // Panicked arched eyebrows
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(52, 74);
    ctx.lineTo(106, 62);
    ctx.moveTo(204, 74);
    ctx.lineTo(150, 62);
    ctx.stroke();

    // Big 'O' screaming mouth
    ctx.fillStyle = "#be123c";
    ctx.beginPath();
    ctx.ellipse(128, 182, 26, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (mood === "slipping") {
    // Wide surprised eyes + cartoon sweat drop + wavy 'uh-oh' mouth!
    const drawSurprisedEye = (x, y) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = "#0b1020";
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

    // Blue anime/cartoon sweat drop!
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(216, 48);
    ctx.quadraticCurveTo(234, 76, 216, 86);
    ctx.quadraticCurveTo(198, 76, 216, 48);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.stroke();

    // Wavy nervous mouth
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(92, 178);
    ctx.quadraticCurveTo(110, 162, 128, 178);
    ctx.quadraticCurveTo(146, 194, 164, 178);
    ctx.stroke();
  } else if (mood === "jump") {
    // Super happy crescent eyes + big open grin!
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(84, 114, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(172, 114, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    // Big cheerful 'D' smile
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(128, 164, 34, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (mood === "strain") {
    // Determined squinting >_< climbing eyes + gritted smile!
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(64, 96);
    ctx.lineTo(100, 112);
    ctx.lineTo(64, 128);
    ctx.moveTo(192, 96);
    ctx.lineTo(156, 112);
    ctx.lineTo(192, 128);
    ctx.stroke();

    // Determined flat-grit mouth
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(96, 166, 64, 24, 10);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.stroke();
  } else {
    // Default cheerful cartoon explorer face!
    const drawHappyEye = (x, y) => {
      ctx.fillStyle = "#0b1020";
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

    // Friendly cartoon smile
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(128, 158, 28, Math.PI * 0.15, Math.PI * 0.85);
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
    this.squashGroup = new THREE.Group(); // cartoon squash & stretch!
    this.yawGroup = new THREE.Group();

    this.bodyPivot.add(this.squashGroup);
    this.squashGroup.add(this.yawGroup);
    this.root.add(this.bodyPivot);

    // Bold cartoon cel-shaded materials
    this.suitMat = makeToonMat({ color: 0xffffff });
    this.accentMat = makeToonMat({ color: 0x38bdf8 });
    this.pantsMat = makeToonMat({ color: 0x2563eb });
    this.bootMat = makeToonMat({ color: 0xf97316 });
    this.packMat = makeToonMat({ color: 0x334155 });
    this.statusLightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Pre-generate reactive cartoon face textures
    this.faceTextures = {
      happy: createFaceCanvasTexture("happy"),
      strain: createFaceCanvasTexture("strain"),
      slipping: createFaceCanvasTexture("slipping"),
      jump: createFaceCanvasTexture("jump"),
      escaped: createFaceCanvasTexture("escaped")
    };
    this.currentMood = "happy";
    this.faceMat = new THREE.MeshBasicMaterial({ map: this.faceTextures.happy });

    this._buildCartoonRig();
    this._buildForceArrows();

    this.currentUp = new THREE.Vector3(0, 1, 0);
    this.walkPhase = 0;
    this.tumbleAngle = 0;
    this.squashAmt = 0; // >0 = squash wide, <0 = stretch tall
  }

  _buildCartoonRig() {
    // Chunky, adorable chibi explorer (~2.7m tall so super clear even on phones!)
    const makeOutlined = (geo, mat, outlineScale = 1.09) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      addCartoonOutline(m, outlineScale, 0x0b1020);
      return m;
    };

    // Torso group
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 1.16;
    this.yawGroup.add(this.torsoGroup);

    // Chubby rounded cartoon jacket/torso
    const torsoGeo = new THREE.CapsuleGeometry(0.42, 0.42, 8, 16);
    const torso = makeOutlined(torsoGeo, this.suitMat, 1.09);
    torso.position.y = 0.08;
    this.torsoGroup.add(torso);

    // Chunky colored belt
    const beltGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.18, 16);
    const belt = makeOutlined(beltGeo, this.accentMat, 1.07);
    belt.position.y = -0.14;
    this.torsoGroup.add(belt);

    // Cute scarf/collar ring
    const collarGeo = new THREE.TorusGeometry(0.36, 0.11, 10, 18);
    const collar = makeOutlined(collarGeo, this.bootMat, 1.12);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.44;
    this.torsoGroup.add(collar);

    // Chunky cartoon jetpack/backpack on -Z
    const packGeo = new THREE.BoxGeometry(0.54, 0.62, 0.32);
    const pack = makeOutlined(packGeo, this.packMat, 1.1);
    pack.position.set(0, 0.12, -0.44);
    this.torsoGroup.add(pack);

    // Glowing antenna + status bobble on top of backpack!
    const antStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8),
      new THREE.MeshBasicMaterial({ color: 0x0b1020 })
    );
    antStem.position.set(0.16, 0.56, -0.44);
    this.torsoGroup.add(antStem);

    const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), this.statusLightMat);
    addCartoonOutline(antBall, 1.24, 0x0b1020);
    antBall.position.set(0.16, 0.74, -0.44);
    this.torsoGroup.add(antBall);

    // Oversized expressive cartoon head!
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.96;
    this.torsoGroup.add(this.headGroup);

    // Helmet shell
    const headGeo = new THREE.SphereGeometry(0.56, 20, 18);
    const head = makeOutlined(headGeo, this.suitMat, 1.08);
    this.headGroup.add(head);

    // Cartoon explorer cap/ear-muff pods on sides of helmet
    const earGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14);
    const earL = makeOutlined(earGeo, this.accentMat, 1.14);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.56, 0, 0);
    this.headGroup.add(earL);

    const earR = makeOutlined(earGeo, this.accentMat, 1.14);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(0.56, 0, 0);
    this.headGroup.add(earR);

    // Big flat-ish cartoon face screen on +Z side (unmistakable expression & direction!)
    const facePlaneGeo = new THREE.CircleGeometry(0.43, 24);
    const faceMesh = new THREE.Mesh(facePlaneGeo, this.faceMat);
    faceMesh.position.set(0, -0.02, 0.45);
    this.headGroup.add(faceMesh);

    // Dark comic bezel framing the face
    const bezelGeo = new THREE.TorusGeometry(0.43, 0.05, 10, 24);
    const bezel = new THREE.Mesh(bezelGeo, new THREE.MeshBasicMaterial({ color: 0x0b1020 }));
    bezel.position.set(0, -0.02, 0.44);
    this.headGroup.add(bezel);

    // Glossy translucent cartoon bubble visor gleam
    const gleamGeo = new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const gleamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false
    });
    const gleam = new THREE.Mesh(gleamGeo, gleamMat);
    gleam.rotation.x = Math.PI * 0.5;
    gleam.position.set(0, -0.02, 0.12);
    this.headGroup.add(gleam);

    // Chunky cartoon arms
    this.leftArm = this._makeCartoonLimb(0.14, 0.5, this.suitMat, this.bootMat, false);
    this.leftArm.position.set(-0.52, 0.3, 0);
    this.torsoGroup.add(this.leftArm);

    this.rightArm = this._makeCartoonLimb(0.14, 0.5, this.suitMat, this.bootMat, false);
    this.rightArm.position.set(0.52, 0.3, 0);
    this.torsoGroup.add(this.rightArm);

    // Chunky cartoon legs + oversized boots!
    this.leftLeg = this._makeCartoonLimb(0.16, 0.58, this.pantsMat, this.bootMat, true);
    this.leftLeg.position.set(-0.22, 0.84, 0);
    this.yawGroup.add(this.leftLeg);

    this.rightLeg = this._makeCartoonLimb(0.16, 0.58, this.pantsMat, this.bootMat, true);
    this.rightLeg.position.set(0.22, 0.84, 0);
    this.yawGroup.add(this.rightLeg);

    // Bold dark cartoon contact shadow blob underneath feet
    const shadowGeo = new THREE.CircleGeometry(0.76, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0b1020,
      transparent: true,
      opacity: 0.48,
      depthWrite: false
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
  }

  _makeCartoonLimb(radius, length, mat, tipMat, isLeg) {
    const pivot = new THREE.Group();

    const shaftGeo = new THREE.CapsuleGeometry(radius, length * 0.55, 6, 12);
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.castShadow = true;
    addCartoonOutline(shaft, 1.15, 0x0b1020);
    shaft.position.y = -length * 0.5;
    pivot.add(shaft);

    if (isLeg) {
      // Big chunky cartoon boot!
      const bootGeo = new THREE.CapsuleGeometry(radius * 1.15, 0.24, 6, 12);
      bootGeo.rotateX(Math.PI / 2);
      const boot = new THREE.Mesh(bootGeo, tipMat);
      boot.castShadow = true;
      addCartoonOutline(boot, 1.14, 0x0b1020);
      boot.position.set(0, -length - 0.1, 0.14);
      pivot.add(boot);
    } else {
      // Chunky cartoon mitten hand!
      const mittenGeo = new THREE.SphereGeometry(radius * 1.28, 12, 12);
      const mitten = new THREE.Mesh(mittenGeo, tipMat);
      mitten.castShadow = true;
      addCartoonOutline(mitten, 1.16, 0x0b1020);
      mitten.position.y = -length - 0.06;
      pivot.add(mitten);
    }

    return pivot;
  }

  _buildForceArrows() {
    this.arrowsGroup = new THREE.Group();
    this.arrowGravity = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1, 0xf59e0b, 0.72, 0.45);
    this.arrowCentrifugal = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, 0xec4899, 0.72, 0.45);
    this.arrowCoriolis = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0x22d3ee, 0.72, 0.45);
    this.arrowEffective = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1, 0xa3e635, 0.78, 0.48);

    this.arrowsGroup.add(
      this.arrowGravity,
      this.arrowCentrifugal,
      this.arrowCoriolis,
      this.arrowEffective
    );
  }

  applyTheme(planet) {
    const accent = new THREE.Color(planet.accentColor || "#38bdf8");
    this.accentMat.color.copy(accent);
    // Keep bright contrasting cartoon suit & coral/orange boots!
    this.suitMat.color.setHex(0xffffff);
    this.pantsMat.color.setHex(planet.id === "earth" ? 0x1d4ed8 : 0x334155);
    this.bootMat.color.setHex(planet.id === "mars" || planet.id === "vulcan" ? 0x38bdf8 : 0xf97316);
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

    // Align character up-vector with local perceived "up" (-g_eff)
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

    // Cartoon squash & stretch spring!
    if (physics.justJumped) this.squashAmt = -0.34; // stretch tall on jump!
    if (physics.justLanded) this.squashAmt = 0.36;  // squash flat on land!
    this.squashAmt = THREE.MathUtils.lerp(this.squashAmt, 0, Math.min(1, dt * 11));

    const sy = Math.max(0.65, 1 - this.squashAmt);
    const sxz = 1 / Math.sqrt(sy);
    this.squashGroup.scale.set(sxz, sy, sxz);

    // Antenna beacon color + expressive cartoon facial mood!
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

    // Exaggerated cartoon limb poses
    if (physics.contact === "air") {
      this.torsoGroup.position.y = 1.16;
      if (physics.escaped) {
        this.tumbleAngle += dt * 4.5;
        this.torsoGroup.rotation.x = Math.sin(this.tumbleAngle) * 0.55;
        this.torsoGroup.rotation.z = Math.cos(this.tumbleAngle * 0.9) * 0.45;
        this.headGroup.rotation.z = Math.sin(this.tumbleAngle * 2) * 0.25;
        this.leftArm.rotation.x = -2.2 + Math.sin(this.tumbleAngle * 4) * 0.6;
        this.rightArm.rotation.x = -2.2 - Math.sin(this.tumbleAngle * 4) * 0.6;
        this.leftArm.rotation.z = -0.9;
        this.rightArm.rotation.z = 0.9;
        this.leftLeg.rotation.x = Math.sin(this.tumbleAngle * 3.5) * 0.85;
        this.rightLeg.rotation.x = -Math.sin(this.tumbleAngle * 3.5) * 0.85;
      } else {
        this.torsoGroup.rotation.x = 0.18;
        this.torsoGroup.rotation.z = 0;
        this.headGroup.rotation.z = 0;
        this.leftArm.rotation.x = -1.6;
        this.rightArm.rotation.x = -1.6;
        this.leftArm.rotation.z = -0.6;
        this.rightArm.rotation.z = 0.6;
        this.leftLeg.rotation.x = -0.55;
        this.rightLeg.rotation.x = 0.4;
      }
    } else if (physics.isSlipping) {
      // Wild cartoon banana-peel skid + windmill arms!
      this.walkPhase += dt * (11 + speed * 1.1);
      this.torsoGroup.position.y = 1.08;
      this.torsoGroup.rotation.x = -0.26;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.18;
      this.headGroup.rotation.z = -Math.sin(this.walkPhase) * 0.16;

      this.leftArm.rotation.x = -1.2 + Math.sin(this.walkPhase * 1.8) * 0.95;
      this.rightArm.rotation.x = -1.2 - Math.sin(this.walkPhase * 1.8) * 0.95;
      this.leftArm.rotation.z = -0.95;
      this.rightArm.rotation.z = 0.95;

      this.leftLeg.rotation.x = -0.48 + Math.sin(this.walkPhase) * 0.22;
      this.rightLeg.rotation.x = 0.36 - Math.sin(this.walkPhase) * 0.22;
    } else if (speed > 0.35 || inputMag > 0.1) {
      // Bouncy exaggerated cartoon walk / uphill scramble!
      const strain = Math.min(1, tiltRad / 0.8);
      const strideFreq = 5.0 + speed * 1.9 + strain * 2.5;
      this.walkPhase += dt * strideFreq;
      const swing = Math.min(1.15, 0.32 + speed * 0.14);

      const bounce = Math.abs(Math.sin(this.walkPhase)) * 0.18;
      this.torsoGroup.position.y = 1.14 + bounce;
      this.torsoGroup.rotation.x = 0.16 + strain * 0.38;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase) * 0.12;
      this.headGroup.rotation.z = -Math.sin(this.walkPhase) * 0.08;

      this.leftLeg.rotation.x = Math.sin(this.walkPhase) * swing;
      this.rightLeg.rotation.x = -Math.sin(this.walkPhase) * swing;

      this.leftArm.rotation.x = -Math.sin(this.walkPhase) * swing * 1.05 - strain * 0.4;
      this.rightArm.rotation.x = Math.sin(this.walkPhase) * swing * 1.05 - strain * 0.4;
      this.leftArm.rotation.z = -0.22 - strain * 0.3;
      this.rightArm.rotation.z = 0.22 + strain * 0.3;
    } else {
      // Bouncy cartoon idle breathing
      this.walkPhase += dt * 3.0;
      this.torsoGroup.position.y = 1.16 + Math.sin(this.walkPhase) * 0.04;
      this.torsoGroup.rotation.x = 0;
      this.torsoGroup.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.04;
      this.headGroup.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.05;

      const spread = Math.min(0.55, tiltRad * 0.48);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0, Math.min(1, dt * 10));
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0, Math.min(1, dt * 10));
      this.leftArm.rotation.z = -0.22 - spread;
      this.rightArm.rotation.z = 0.22 + spread;
    }

    // Contact shadow
    const r = Math.hypot(physics.pos.x, physics.pos.z);
    const overDisc = r <= physics.radius && physics.pos.y >= physics.halfThickness - 0.1;
    if (overDisc && physics.altitude < 24) {
      this.contactShadow.visible = true;
      this.contactShadow.position.set(physics.pos.x, physics.halfThickness + 0.05, physics.pos.z);
      const fade = Math.max(0, 1 - physics.altitude / 24);
      const scale = 0.55 + fade * 0.6;
      this.contactShadow.scale.set(scale, scale, 1);
      this.contactShadow.material.opacity = 0.46 * fade;
    } else {
      this.contactShadow.visible = false;
    }

    // 3D Force Vector Arrows anchored at character chest
    const chestPos = new THREE.Vector3(physics.pos.x, physics.pos.y, physics.pos.z).addScaledVector(
      this.currentUp,
      1.45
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
    const dir = new THREE.Vector3(vec.x / mag, vec.y / mag, vec.z / mag);
    const len = Math.min(7.8, Math.max(1.0, Math.log1p(mag * 0.38 * gain) * 2.75));
    arrow.setDirection(dir);
    arrow.setLength(len, Math.min(0.78, len * 0.3), Math.min(0.45, len * 0.18));
  }
}
