/**
 * Main Three.js Cel-Shaded Cartoon Scene & UI Orchestrator
 * for the 3D Flat Disc World mode.
 */
import * as THREE from "three";
import {
  FlatDiscPhysics,
  THICKNESS_RATIO,
  MIN_MASS,
  MAX_MASS,
  EARTH_G,
  massForCenterGravity,
  balancedRimRpm
} from "./physics.js";
import {
  createDiscFaceTexture,
  createDiscRimTexture,
  createSkyDomeTexture,
  makeToonMat,
  addCartoonOutline
} from "./textures.js";
import { DiscCharacter } from "./character.js";
import { DiscCameraController } from "./camera.js";

if (window.location.protocol === "file:") {
  const warn = document.getElementById("fileProtocolWarning");
  if (warn) warn.classList.add("visible");
}

const planets = window.PLANETS || [];
const modesApi = window.GRAVITY_PLAYGROUND_MODES;

// DOM references
const canvas = document.getElementById("discCanvas");
const planetDotEl = document.getElementById("planetDot");
const planetNameEl = document.getElementById("planetName");
const planetSubtitleEl = document.getElementById("planetSubtitle");
const planetFactEl = document.getElementById("planetFact");
const statusBannerEl = document.getElementById("statusBanner");

const statRadiusEl = document.getElementById("statRadius");
const statTiltEl = document.getElementById("statTilt");
const statSpeedEl = document.getElementById("statSpeed");
const statAltitudeEl = document.getElementById("statAltitude");

const radiusSlider = document.getElementById("radiusSlider");
const radiusReadout = document.getElementById("radiusReadout");
const massSlider = document.getElementById("massSlider");
const massReadout = document.getElementById("massReadout");
const rpmSlider = document.getElementById("rpmSlider");
const rpmReadout = document.getElementById("rpmReadout");
const btnZeroRpm = document.getElementById("btnZeroRpm");

const prevTiltEl = document.getElementById("prevTilt");
const prevRimSpeedEl = document.getElementById("prevRimSpeed");
const prevCentrifugalEl = document.getElementById("prevCentrifugal");
const prevStateEl = document.getElementById("prevState");

const toggleVectors = document.getElementById("toggleVectors");
const toggleNeedles = document.getElementById("toggleNeedles");
const toggleTrail = document.getElementById("toggleTrail");
const forceLegendEl = document.getElementById("forceLegend");

const themeGridSolarEl = document.getElementById("themeGridSolar");
const themeGridSciFiEl = document.getElementById("themeGridSciFi");

const btnSpawnEdge = document.getElementById("btnSpawnEdge");
const btnSpawnCenter = document.getElementById("btnSpawnCenter");
const btnCamMobile = document.getElementById("btnCamMobile");

const segCameraButtons = document.querySelectorAll("[data-camera-frame]");
const segGravityButtons = document.querySelectorAll("[data-gravity-model]");
const scenarioButtons = document.querySelectorAll("[data-scenario]");

// Physics engine
const physics = new FlatDiscPhysics();

// Three.js Renderer (crisp, saturated cartoon colors — no realistic filmic desaturation!)
const isCompactDevice = window.innerWidth < 860;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.25, 1600);
const camCtrl = new DiscCameraController(camera, canvas);

// Bright, punchy cartoon lighting
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 1.45);
sunLight.position.set(68, 98, 58);
sunLight.castShadow = true;
const shadowRes = isCompactDevice ? 1024 : 2048;
sunLight.shadow.mapSize.set(shadowRes, shadowRes);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 320;
const shadowBound = 92;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0008;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.5);
rimLight.position.set(-80, -35, -60);
scene.add(rimLight);

// Sky Dome + Chunky Cartoon Stars + Theme Sky Features
const skyGeo = new THREE.SphereGeometry(900, 28, 20);
const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

const starfield = createStarfield();
scene.add(starfield);

const skyFeatureGroup = new THREE.Group();
scene.add(skyFeatureGroup);

// Rotating Cel-Shaded Flat Disc (unit radius = 1, scaled to physics.radius!)
const discGroup = new THREE.Group();
scene.add(discGroup);

const discGeo = new THREE.CylinderGeometry(1, 1, THICKNESS_RATIO, 72, 1, false);
const rimMat = makeToonMat({});
const topMat = makeToonMat({});
const botMat = makeToonMat({});
const discMesh = new THREE.Mesh(discGeo, [rimMat, topMat, botMat]);
discMesh.receiveShadow = true;
discMesh.castShadow = true;
discGroup.add(discMesh);

// Bold black comic ink silhouette outline around the entire disc!
const discOutlineGeo = new THREE.CylinderGeometry(1.016, 1.016, THICKNESS_RATIO * 1.16, 72, 1, false);
const discOutlineMat = new THREE.MeshBasicMaterial({
  color: 0x0b1020,
  side: THREE.BackSide
});
const discOutline = new THREE.Mesh(discOutlineGeo, discOutlineMat);
discGroup.add(discOutline);

// Bold comic rim trim ring on top & bottom edges
const edgeRingGeo = new THREE.TorusGeometry(1.003, 0.011, 8, 72);
const edgeRingMat = new THREE.MeshBasicMaterial({ color: 0x0b1020 });
const edgeRingTop = new THREE.Mesh(edgeRingGeo, edgeRingMat);
edgeRingTop.rotation.x = Math.PI / 2;
edgeRingTop.position.y = THICKNESS_RATIO * 0.5;
discGroup.add(edgeRingTop);

// Theme-matched 3D Cartoon Props (trees, craters, crystals, center flag, rim cones!)
const propsGroup = new THREE.Group();
discGroup.add(propsGroup);
let centerFlagPennant = null;

// Perceived-Up Gravity Tilt Needles
const needlesGroup = new THREE.Group();
discGroup.add(needlesGroup);
const needleEntries = buildGravityNeedles(needlesGroup);

// Chunky Cartoon Character + Contact Shadow + 3D Force Vectors
const character = new DiscCharacter();
scene.add(character.root);
scene.add(character.contactShadow);
scene.add(character.arrowsGroup);

// Dual-frame Trajectory Trails
const MAX_TRAIL_POINTS = 260;
const trailRotPoints = [];
const trailInertialPoints = [];

const trailRotGeo = new THREE.BufferGeometry();
const trailRotMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
const trailRotLine = new THREE.Line(trailRotGeo, trailRotMat);
discGroup.add(trailRotLine);

const trailInertialGeo = new THREE.BufferGeometry();
const trailInertialMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
const trailInertialLine = new THREE.Line(trailInertialGeo, trailInertialMat);
scene.add(trailInertialLine);

let trailTimer = 0;

// Cartoon Outlined White Comic Cloud Puffs!
const particles = [];
const puffGeo = new THREE.IcosahedronGeometry(0.28, 1);
const puffOutlineMat = new THREE.MeshBasicMaterial({ color: 0x0b1020, side: THREE.BackSide });
const particleGroup = new THREE.Group();
scene.add(particleGroup);

// Active theme
const savedWorldId = modesApi ? modesApi.getSavedWorldId() : "earth";
let activePlanet =
  planets.find((p) => p.id === savedWorldId) ||
  planets.find((p) => p.id === "earth") ||
  planets[0];

// Input state
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jumpQueued: false
};

// ===== Procedural Cartoon Props & Scenery =====

function createStarfield() {
  const count = isCompactDevice ? 900 : 1400;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const u = ((i * 73.137) % 1000) / 1000;
    const v = ((i * 191.77 + 37) % 1000) / 1000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 680 + (i % 7) * 18;

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    // Playful pastel cartoon star tints
    const palette = [
      [1.0, 1.0, 1.0],
      [0.85, 0.95, 1.0],
      [1.0, 0.94, 0.72]
    ];
    const c = palette[i % palette.length];
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 3.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  return new THREE.Points(geo, mat);
}

function disposeGroupChildren(group) {
  while (group.children.length > 0) {
    const obj = group.children.pop();
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }
}

/**
 * Populates the disc surface with cute, bold cel-shaded cartoon 3D props
 * matching the active theme! All placed in normalized disc coords (radius = 1).
 */
function rebuildCartoonProps(planet) {
  disposeGroupChildren(propsGroup);
  centerFlagPennant = null;

  const surfaceY = THICKNESS_RATIO * 0.5;
  const accentHex = new THREE.Color(planet.accentColor || "#38bdf8");

  const makePropMesh = (geo, color, outlineScale = 1.12) => {
    const m = new THREE.Mesh(geo, makeToonMat({ color }));
    m.castShadow = true;
    m.receiveShadow = true;
    addCartoonOutline(m, outlineScale, 0x0b1020);
    return m;
  };

  // 1. Center Flagpole (fun landmark right at the bullseye!)
  const flagGroup = new THREE.Group();
  flagGroup.position.set(0, surfaceY, 0);
  const pole = makePropMesh(new THREE.CylinderGeometry(0.005, 0.006, 0.16, 8), 0xe2e8f0, 1.35);
  pole.position.y = 0.08;
  flagGroup.add(pole);

  const finial = makePropMesh(new THREE.SphereGeometry(0.011, 10, 10), 0xfacc15, 1.2);
  finial.position.y = 0.165;
  flagGroup.add(finial);

  const pennantGeo = new THREE.ConeGeometry(0.028, 0.085, 4);
  pennantGeo.rotateZ(-Math.PI / 2);
  pennantGeo.translate(0.045, 0, 0);
  centerFlagPennant = makePropMesh(pennantGeo, accentHex, 1.14);
  centerFlagPennant.position.y = 0.135;
  flagGroup.add(centerFlagPennant);
  propsGroup.add(flagGroup);

  // 2. Cute Cartoon Edge Warning Cones around the 93% rim!
  const coneCount = 12;
  for (let i = 0; i < coneCount; i++) {
    const angle = (i * Math.PI * 2) / coneCount + 0.18;
    const coneGroup = new THREE.Group();
    coneGroup.position.set(Math.cos(angle) * 0.935, surfaceY, Math.sin(angle) * 0.935);

    const base = makePropMesh(new THREE.BoxGeometry(0.026, 0.007, 0.026), 0x1e293b, 1.15);
    base.position.y = 0.0035;
    const cone = makePropMesh(new THREE.ConeGeometry(0.013, 0.038, 10), 0xf97316, 1.18);
    cone.position.y = 0.022;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.0095, 0.01, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stripe.position.y = 0.024;
    coneGroup.add(base, cone, stripe);
    propsGroup.add(coneGroup);
  }

  // 3. Theme-Specific Cartoon Scenery (placed cleanly away from spawn spoke angle ~0)
  const style = planet.surfaceStyle || "rocky";
  const spots = [
    { r: 0.34, a: 0.65, s: 1.0 },
    { r: 0.48, a: 1.45, s: 1.15 },
    { r: 0.62, a: 2.25, s: 0.9 },
    { r: 0.42, a: 3.1, s: 1.05 },
    { r: 0.7, a: 3.85, s: 0.85 },
    { r: 0.54, a: 4.6, s: 1.1 },
    { r: 0.66, a: 5.35, s: 0.95 },
    { r: 0.36, a: 5.85, s: 0.8 },
    { r: 0.78, a: 1.0, s: 0.85 },
    { r: 0.8, a: 2.75, s: 0.8 },
    { r: 0.77, a: 4.3, s: 0.9 }
  ];

  spots.forEach(({ r, a, s }, idx) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, surfaceY, Math.sin(a) * r);
    g.scale.setScalar(s);

    if (style === "grass") {
      // Chunky cartoon puffy bubble tree!
      const trunk = makePropMesh(new THREE.CylinderGeometry(0.01, 0.014, 0.055, 8), 0x92400e, 1.18);
      trunk.position.y = 0.027;
      g.add(trunk);

      const leafColor = idx % 2 === 0 ? 0x22c55e : 0x4ade80;
      const crown1 = makePropMesh(new THREE.IcosahedronGeometry(0.036, 1), leafColor, 1.12);
      crown1.position.set(0, 0.072, 0);
      const crown2 = makePropMesh(new THREE.IcosahedronGeometry(0.025, 1), 0x86efac, 1.13);
      crown2.position.set(0.018, 0.09, 0.01);
      g.add(crown1, crown2);
    } else if (style === "biolum") {
      // Glowing cartoon Pandora mushroom!
      const stem = makePropMesh(new THREE.CylinderGeometry(0.008, 0.013, 0.05, 8), 0xc4b5fd, 1.18);
      stem.position.y = 0.025;
      const cap = makePropMesh(
        new THREE.SphereGeometry(0.038, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        idx % 2 === 0 ? 0x2dd4bf : 0xa855f7,
        1.12
      );
      cap.position.y = 0.045;
      g.add(stem, cap);
    } else if (style === "cratered") {
      // Chunky raised 3D cartoon crater rim + tiny moon rock
      const rim = makePropMesh(new THREE.TorusGeometry(0.042, 0.011, 8, 18), 0x94a3b8, 1.14);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.005;
      g.add(rim);
    } else if (style === "icy" || style === "crystal") {
      // Bold cartoon crystal cluster!
      const col = style === "crystal" ? 0xfb7185 : 0x7dd3fc;
      const c1 = makePropMesh(new THREE.OctahedronGeometry(0.032, 0), col, 1.14);
      c1.scale.set(0.6, 1.8, 0.6);
      c1.position.y = 0.045;
      c1.rotation.z = 0.14;
      const c2 = makePropMesh(new THREE.OctahedronGeometry(0.024, 0), 0xe0f2fe, 1.15);
      c2.scale.set(0.6, 1.5, 0.6);
      c2.position.set(0.02, 0.03, 0.01);
      c2.rotation.z = -0.32;
      g.add(c1, c2);
    } else if (style === "clouds" || style === "water" || style === "plasma") {
      // Stylized chunky cloud/bubble cluster or plasma spire
      const col = style === "plasma" ? 0xfacc15 : style === "water" ? 0xe0f2fe : 0xffffff;
      const b1 = makePropMesh(new THREE.SphereGeometry(0.028, 10, 10), col, 1.13);
      b1.position.set(0, 0.022, 0);
      const b2 = makePropMesh(new THREE.SphereGeometry(0.02, 10, 10), col, 1.14);
      b2.position.set(0.022, 0.018, 0.008);
      g.add(b1, b2);
    } else {
      // Chunky cartoon desert mesa / canyon boulders (Mars, Arrakis, Vulcan, Venus, Vegeta)
      const rockCol = new THREE.Color(planet.groundDetail || planet.groundTop);
      const mesa = makePropMesh(new THREE.CylinderGeometry(0.022, 0.038, 0.055, 7), rockCol, 1.14);
      mesa.position.y = 0.026;
      const pebble = makePropMesh(new THREE.DodecahedronGeometry(0.018, 0), planet.groundBottom, 1.16);
      pebble.position.set(0.035, 0.014, 0.012);
      g.add(mesa, pebble);
    }

    propsGroup.add(g);
  });
}

function buildGravityNeedles(parent) {
  const entries = [];
  const radiiFrac = [0.25, 0.5, 0.75, 0.91];
  const spokeCount = 8;

  const baseGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.006, 8);
  const stemGeo = new THREE.CylinderGeometry(0.004, 0.005, 0.095, 8);
  stemGeo.translate(0, 0.0475, 0);
  const tipGeo = new THREE.ConeGeometry(0.012, 0.028, 8);
  tipGeo.translate(0, 0.105, 0);

  const baseMat = new THREE.MeshBasicMaterial({ color: 0x0b1020 });
  const stemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const makeNeedle = () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(baseGeo, baseMat));
    const pivot = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    const tip = new THREE.Mesh(tipGeo, stemMat);
    addCartoonOutline(tip, 1.22, 0x0b1020);
    pivot.add(stem, tip);
    group.add(pivot);
    return { group, pivot };
  };

  const centerNode = makeNeedle();
  centerNode.group.position.set(0, THICKNESS_RATIO * 0.5, 0);
  parent.add(centerNode.group);
  entries.push({ frac: 0, angle: 0, pivot: centerNode.pivot, mat: stemMat });

  for (let s = 0; s < spokeCount; s++) {
    const angle = (s * Math.PI * 2) / spokeCount;
    for (const frac of radiiFrac) {
      const node = makeNeedle();
      node.group.position.set(
        Math.cos(angle) * frac,
        THICKNESS_RATIO * 0.5,
        Math.sin(angle) * frac
      );
      parent.add(node.group);
      entries.push({ frac, angle, pivot: node.pivot, mat: stemMat });
    }
  }
  return entries;
}

function updateGravityNeedles() {
  if (!needlesGroup.visible) return;
  const R = physics.radius;
  const H = physics.halfThickness;
  const w2 = physics.omega * physics.omega;
  const upY = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();

  for (const entry of needleEntries) {
    const r = entry.frac * R;
    const lx = Math.cos(entry.angle) * r;
    const lz = Math.sin(entry.angle) * r;

    const g = physics.computeGravityAt(lx, H, lz);
    const effX = g.x + w2 * lx;
    const effY = g.y;
    const effZ = g.z + w2 * lz;

    const len = Math.hypot(effX, effY, effZ) || 1;
    dir.set(-effX / len, -effY / len, -effZ / len);
    entry.pivot.quaternion.setFromUnitVectors(upY, dir);
  }
}

function rebuildSkyFeature(planet) {
  disposeGroupChildren(skyFeatureGroup);
  const feat = planet.skyFeature;

  // Floating chunky cartoon clouds for Earth!
  if (feat === "clouds") {
    const cloudMat = makeToonMat({ color: 0xffffff });
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const cg = new THREE.Group();
      cg.position.set(Math.cos(a) * 145, 58 + (i % 3) * 16, Math.sin(a) * 145);
      const puffs = [
        [0, 0, 0, 14],
        [-12, -2, 2, 10],
        [12, -1, -2, 11],
        [4, 7, 1, 9]
      ];
      puffs.forEach(([px, py, pz, pr]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), cloudMat);
        addCartoonOutline(m, 1.07, 0x0b1020);
        m.position.set(px, py, pz);
        cg.add(m);
      });
      skyFeatureGroup.add(cg);
    }
    return;
  }

  if (!feat) return;

  if (feat === "earth") {
    const earth = new THREE.Mesh(new THREE.SphereGeometry(56, 20, 16), makeToonMat({ color: 0x38bdf8 }));
    addCartoonOutline(earth, 1.05, 0x0b1020);
    earth.position.set(-220, 210, -340);
    skyFeatureGroup.add(earth);
  } else if (feat === "blackHole") {
    const core = new THREE.Mesh(new THREE.SphereGeometry(52, 20, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(96, 12, 12, 56),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    addCartoonOutline(ring, 1.08, 0x0b1020);
    ring.rotation.x = Math.PI * 0.43;
    ring.rotation.y = 0.25;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(62, 6, 10, 44),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    const bhGroup = new THREE.Group();
    bhGroup.add(core, ring, halo);
    bhGroup.position.set(-240, 175, -360);
    bhGroup.lookAt(0, 0, 0);
    skyFeatureGroup.add(bhGroup);
  } else if (feat === "gasGiant") {
    const giant = new THREE.Mesh(new THREE.SphereGeometry(94, 20, 16), makeToonMat({ color: 0x2dd4bf }));
    addCartoonOutline(giant, 1.04, 0x0b1020);
    giant.position.set(-260, 195, -350);
    skyFeatureGroup.add(giant);
  } else if (feat === "twinMoons") {
    const m1 = new THREE.Mesh(new THREE.SphereGeometry(34, 18, 14), makeToonMat({ color: 0xfef3c7 }));
    addCartoonOutline(m1, 1.06, 0x0b1020);
    m1.position.set(-210, 230, -340);
    const m2 = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), makeToonMat({ color: 0xfde68a }));
    addCartoonOutline(m2, 1.07, 0x0b1020);
    m2.position.set(-140, 265, -370);
    skyFeatureGroup.add(m1, m2);
  } else if (feat === "redSun" || feat === "bigSun") {
    const isRed = feat === "redSun";
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(isRed ? 74 : 86, 20, 16),
      new THREE.MeshBasicMaterial({ color: isRed ? 0xef4444 : 0xfde047 })
    );
    addCartoonOutline(sun, 1.05, 0x0b1020);
    sun.position.set(220, 195, -340);
    skyFeatureGroup.add(sun);
  } else if (feat === "rings") {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(190, 290, 64),
      new THREE.MeshBasicMaterial({
        color: planet.accentColor || 0xfde68a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35
      })
    );
    ring.position.set(0, 120, -280);
    ring.rotation.x = Math.PI * 0.42;
    ring.rotation.z = -0.25;
    skyFeatureGroup.add(ring);
  }
}

// ===== Theme Application =====

let cachedTextures = [];

function disposeCachedTextures() {
  cachedTextures.forEach((tex) => tex.dispose());
  cachedTextures = [];
}

function applyTheme(planet, syncMassToPlanet = true) {
  activePlanet = planet;
  if (modesApi) modesApi.saveWorldId(planet.id);

  disposeCachedTextures();
  const topTex = createDiscFaceTexture(planet, false);
  const botTex = createDiscFaceTexture(planet, true);
  const rimTex = createDiscRimTexture(planet);
  const skyTex = createSkyDomeTexture(planet);
  cachedTextures.push(topTex, botTex, rimTex, skyTex);

  topMat.map = topTex;
  topMat.needsUpdate = true;
  botMat.map = botTex;
  botMat.needsUpdate = true;
  rimMat.map = rimTex;
  rimMat.needsUpdate = true;
  skyMat.map = skyTex;
  skyMat.needsUpdate = true;

  const accentColor = new THREE.Color(planet.accentColor || "#38bdf8");
  rimLight.color.copy(accentColor);
  trailRotMat.color.copy(accentColor);
  trailInertialMat.color.copy(accentColor);
  if (needleEntries.length > 0) needleEntries[0].mat.color.copy(accentColor);

  starfield.material.opacity = Math.max(0.28, planet.stars ?? 0.65);
  hemiLight.color.set(planet.skyHorizon || "#bae6fd");
  hemiLight.groundColor.set(planet.groundBottom || "#1e293b");

  character.applyTheme(planet);
  rebuildCartoonProps(planet);
  rebuildSkyFeature(planet);

  document.documentElement.style.setProperty("--accent", planet.accentColor || "#38bdf8");

  if (syncMassToPlanet) {
    physics.mass = massForCenterGravity(planet.gravity, physics.radius);
    syncSlidersFromPhysics();
  }

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.id === planet.id);
  });

  updateHeaderBadge();
}

// ===== Sliders & Formatting =====

function sliderToMass(val) {
  const t = Math.max(0, Math.min(1, val / 1000));
  return MIN_MASS * Math.pow(MAX_MASS / MIN_MASS, t);
}

function massToSlider(mass) {
  const clamped = Math.max(MIN_MASS, Math.min(MAX_MASS, mass));
  const t = Math.log(clamped / MIN_MASS) / Math.log(MAX_MASS / MIN_MASS);
  return Math.round(t * 1000);
}

function formatMass(kg) {
  const exp = Math.floor(Math.log10(kg));
  const mant = kg / Math.pow(10, exp);
  const supMap = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  const expStr = String(exp)
    .split("")
    .map((c) => supMap[c] || c)
    .join("");
  return `${mant.toFixed(2)}×10${expStr} kg`;
}

function syncSlidersFromPhysics() {
  radiusSlider.value = String(Math.round(physics.radius));
  radiusReadout.textContent = `${Math.round(physics.radius)} m (diam ${Math.round(physics.radius * 2)} m)`;

  massSlider.value = String(massToSlider(physics.mass));
  const g0 = physics.centerGravity;
  massReadout.textContent = `${formatMass(physics.mass)} · ${(g0 / EARTH_G).toFixed(2)}g`;

  rpmSlider.value = physics.rpm.toFixed(1);
  const dir = physics.rpm > 0.05 ? "CCW" : physics.rpm < -0.05 ? "CW" : "Still";
  rpmReadout.textContent = `${physics.rpm >= 0 ? "+" : ""}${physics.rpm.toFixed(1)} RPM (${dir})`;
}

function updateHeaderBadge() {
  const g0 = physics.centerGravity;
  const modelLabel = physics.gravityModel === "disc" ? "Real Disc Gravity" : "Uniform Downward";
  planetNameEl.textContent = `${activePlanet.name} Disc`;
  planetSubtitleEl.textContent = `R=${Math.round(physics.radius)}m · ${physics.rpm.toFixed(1)} RPM · ${(g0 / EARTH_G).toFixed(2)}g center`;
  planetDotEl.style.background = activePlanet.dotColor || "#38bdf8";
  planetDotEl.style.color = activePlanet.dotColor || "#38bdf8";

  if (physics.gravityModel === "uniform") {
    planetFactEl.textContent =
      Math.abs(physics.rpm) < 0.2
        ? `${modelLabel}: flat ground everywhere — spin the disc to feel pure centrifugal & Coriolis effects.`
        : `${modelLabel}: spin pushes outward & curves walks sideways; step off the edge to fly tangentially!`;
  } else if (Math.abs(physics.rpm) < 0.2) {
    planetFactEl.textContent =
      "Stationary flat disc: gravity pulls toward the center of mass, so the rim feels like a steep uphill cliff!";
  } else {
    const eqRpm = balancedRimRpm(physics.mass, physics.radius, 0.88);
    if (Math.abs(physics.rpm) < eqRpm * 0.72) {
      planetFactEl.textContent =
        "Moderate spin: walking toward or away from the center visibly curves sideways (Coriolis deflection)!";
    } else if (Math.abs(physics.rpm) <= eqRpm * 1.22) {
      planetFactEl.textContent =
        "Balanced rim zone: outward centrifugal force cancels inward disc gravity so the edge feels flat again!";
    } else {
      planetFactEl.textContent =
        "Super-critical spin: centrifugal force overpowers gravity near the rim — lose grip and get flung tangentially!";
    }
  }
}

// ===== Trails & Cartoon Cloud Puffs =====

function clearTrails() {
  trailRotPoints.length = 0;
  trailInertialPoints.length = 0;
  trailRotGeo.setFromPoints([]);
  trailInertialGeo.setFromPoints([]);
}

function recordTrailPoint() {
  const wx = physics.pos.x;
  const wy = physics.pos.y + (physics.contact === "bottom" ? -0.18 : 0.18);
  const wz = physics.pos.z;

  trailInertialPoints.push(new THREE.Vector3(wx, wy, wz));
  if (trailInertialPoints.length > MAX_TRAIL_POINTS) trailInertialPoints.shift();

  const cosA = Math.cos(physics.discAngle);
  const sinA = Math.sin(physics.discAngle);
  const invR = 1 / physics.radius;
  const lx = (wx * cosA - wz * sinA) * invR;
  const ly = wy * invR;
  const lz = (wx * sinA + wz * cosA) * invR;

  trailRotPoints.push(new THREE.Vector3(lx, ly, lz));
  if (trailRotPoints.length > MAX_TRAIL_POINTS) trailRotPoints.shift();

  trailRotGeo.setFromPoints(trailRotPoints);
  trailInertialGeo.setFromPoints(trailInertialPoints);
}

function spawnDustBurst(count, colorHex = 0xffffff) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    const outline = new THREE.Mesh(puffGeo, puffOutlineMat);
    outline.scale.setScalar(1.2);
    mesh.add(outline);

    mesh.position.set(
      physics.pos.x + (Math.random() - 0.5) * 0.85,
      physics.pos.y + 0.24,
      physics.pos.z + (Math.random() - 0.5) * 0.85
    );
    const vDisc = physics.discVelocityAt(physics.pos.x, physics.pos.z);
    particleGroup.add(mesh);
    particles.push({
      mesh,
      vx: vDisc.x + (Math.random() - 0.5) * 4.0,
      vy: 1.4 + Math.random() * 2.8,
      vz: vDisc.z + (Math.random() - 0.5) * 4.0,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particleGroup.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    const ratio = p.life / p.maxLife;
    // Cartoon pop-shrink effect!
    p.mesh.scale.setScalar(0.35 + Math.sin(ratio * Math.PI * 0.8) * 1.15);
    p.mesh.material.opacity = Math.min(1, ratio * 1.4);
  }
}

// ===== Scenarios =====

function applyScenario(id) {
  scenarioButtons.forEach((b) => b.classList.toggle("active", b.dataset.scenario === id));

  const eqRpm = balancedRimRpm(physics.mass, physics.radius, 0.88);
  if (id === "stationary-edge") {
    physics.gravityModel = "disc";
    physics.setRpm(0);
    physics.spawn("edge");
    setCameraFrameUI("corotating");
  } else if (id === "coriolis-walk") {
    physics.gravityModel = "disc";
    physics.setRpm(Math.min(12, Math.max(2.8, eqRpm * 0.68)));
    physics.spawn("edge");
    setCameraFrameUI("corotating");
  } else if (id === "balanced-rim") {
    physics.gravityModel = "disc";
    physics.setRpm(Math.min(12, eqRpm));
    physics.spawn("rim-lip");
    setCameraFrameUI("corotating");
  } else if (id === "centrifuge-fling") {
    physics.setRpm(Math.min(12, Math.max(8.5, eqRpm * 1.65)));
    physics.spawn("rim-lip");
    setCameraFrameUI("inertial");
  }

  syncGravityModelUI();
  syncSlidersFromPhysics();
  clearTrails();
  camCtrl.snapBehindCharacter(physics);
  updateHeaderBadge();
}

function setCameraFrameUI(frame) {
  camCtrl.setFrameMode(frame, physics.discAngle);
  segCameraButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.cameraFrame === frame);
  });
  if (btnCamMobile) {
    btnCamMobile.textContent = frame === "corotating" ? "CAM: DISC" : "CAM: SPACE";
  }
}

function syncGravityModelUI() {
  segGravityButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.gravityModel === physics.gravityModel);
  });
}

// ===== Build Theme Buttons from shared planets.js =====

function buildThemeButtons() {
  themeGridSolarEl.innerHTML = "";
  themeGridSciFiEl.innerHTML = "";

  planets.forEach((planet) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-btn";
    btn.dataset.id = planet.id;
    btn.title = `${planet.name} (${planet.gravity} m/s²)`;
    btn.innerHTML = `
      <span class="preset-orb ${planet.ringed ? "ringed" : ""}" style="background:${planet.orbColor}"></span>
      <span class="preset-info">
        <span class="preset-name">${planet.name}</span>
      </span>
    `;
    btn.addEventListener("click", () => {
      applyTheme(planet, true);
      btn.blur();
    });

    if (planet.category === "scifi") {
      themeGridSciFiEl.appendChild(btn);
    } else {
      themeGridSolarEl.appendChild(btn);
    }
  });
}

// ===== UI Event Bindings =====

radiusSlider.addEventListener("input", () => {
  physics.setRadius(parseFloat(radiusSlider.value));
  syncSlidersFromPhysics();
  updateHeaderBadge();
});

massSlider.addEventListener("input", () => {
  physics.mass = sliderToMass(parseFloat(massSlider.value));
  syncSlidersFromPhysics();
  updateHeaderBadge();
});

rpmSlider.addEventListener("input", () => {
  physics.setRpm(parseFloat(rpmSlider.value));
  scenarioButtons.forEach((b) => b.classList.remove("active"));
  syncSlidersFromPhysics();
  updateHeaderBadge();
});

btnZeroRpm.addEventListener("click", () => {
  physics.setRpm(0);
  syncSlidersFromPhysics();
  updateHeaderBadge();
  btnZeroRpm.blur();
});

btnSpawnEdge.addEventListener("click", () => {
  physics.spawn("edge");
  clearTrails();
  camCtrl.snapBehindCharacter(physics);
  btnSpawnEdge.blur();
});

btnSpawnCenter.addEventListener("click", () => {
  physics.spawn("center");
  clearTrails();
  camCtrl.snapBehindCharacter(physics);
  btnSpawnCenter.blur();
});

if (btnCamMobile) {
  btnCamMobile.addEventListener("click", () => {
    setCameraFrameUI(camCtrl.frameMode === "corotating" ? "inertial" : "corotating");
    btnCamMobile.blur();
  });
}

segCameraButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setCameraFrameUI(btn.dataset.cameraFrame);
    btn.blur();
  });
});

segGravityButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    physics.gravityModel = btn.dataset.gravityModel;
    syncGravityModelUI();
    updateHeaderBadge();
    btn.blur();
  });
});

scenarioButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    applyScenario(btn.dataset.scenario);
    btn.blur();
  });
});

toggleVectors.addEventListener("change", () => {
  character.setVectorsVisible(toggleVectors.checked);
  forceLegendEl.style.display = toggleVectors.checked ? "grid" : "none";
});

toggleNeedles.addEventListener("change", () => {
  needlesGroup.visible = toggleNeedles.checked;
});

toggleTrail.addEventListener("change", () => {
  if (!toggleTrail.checked) clearTrails();
});

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
    return;
  }
  switch (e.code) {
    case "KeyW":
    case "ArrowUp":
      keys.forward = true;
      e.preventDefault();
      break;
    case "KeyS":
    case "ArrowDown":
      keys.backward = true;
      e.preventDefault();
      break;
    case "KeyA":
    case "ArrowLeft":
      keys.left = true;
      e.preventDefault();
      break;
    case "KeyD":
    case "ArrowRight":
      keys.right = true;
      e.preventDefault();
      break;
    case "Space":
      if (!e.repeat) keys.jumpQueued = true;
      e.preventDefault();
      break;
    case "KeyR":
      physics.spawn(physics.lastSpawnMode);
      clearTrails();
      camCtrl.snapBehindCharacter(physics);
      break;
    case "KeyC":
      setCameraFrameUI(camCtrl.frameMode === "corotating" ? "inertial" : "corotating");
      break;
  }
});

window.addEventListener("keyup", (e) => {
  switch (e.code) {
    case "KeyW":
    case "ArrowUp":
      keys.forward = false;
      break;
    case "KeyS":
    case "ArrowDown":
      keys.backward = false;
      break;
    case "KeyA":
    case "ArrowLeft":
      keys.left = false;
      break;
    case "KeyD":
    case "ArrowRight":
      keys.right = false;
      break;
  }
});

// Touch / pointer D-pad + Jump buttons
function bindHoldButton(id, keyName) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const down = (e) => {
    e.preventDefault();
    keys[keyName] = true;
    btn.classList.add("active");
  };
  const up = (e) => {
    e.preventDefault();
    keys[keyName] = false;
    btn.classList.remove("active");
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointerleave", up);
  btn.addEventListener("pointercancel", up);
}

bindHoldButton("btnUp", "forward");
bindHoldButton("btnDown", "backward");
bindHoldButton("btnLeft", "left");
bindHoldButton("btnRight", "right");

const btnJump = document.getElementById("btnJump");
if (btnJump) {
  btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    keys.jumpQueued = true;
    btnJump.classList.add("active");
  });
  const releaseJump = () => btnJump.classList.remove("active");
  btnJump.addEventListener("pointerup", releaseJump);
  btnJump.addEventListener("pointerleave", releaseJump);
  btnJump.addEventListener("pointercancel", releaseJump);
}

// ===== Resize Handling =====

function resizeRenderer() {
  const parent = canvas.parentElement;
  const w = Math.max(1, parent.clientWidth);
  const h = Math.max(1, parent.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resizeRenderer);

// ===== Live Telemetry HUD =====

function updateTelemetryHUD() {
  const rPct = Math.round(physics.radialRatio * 100);
  statRadiusEl.textContent = `${rPct}% · ${physics.radialDistance.toFixed(1)}m`;

  const r = Math.hypot(physics.pos.x, physics.pos.z) || 1;
  const radialEff =
    (physics.effGravityVec.x * physics.pos.x + physics.effGravityVec.z * physics.pos.z) / r;
  const tiltDir =
    physics.apparentTiltDeg < 2 ? "Flat" : radialEff > 0 ? "Out" : "In";
  statTiltEl.textContent = `${physics.apparentTiltDeg.toFixed(0)}° ${tiltDir}`;

  const shownSpeed =
    camCtrl.frameMode === "corotating"
      ? Math.hypot(physics.relVel.x, physics.relVel.y, physics.relVel.z)
      : Math.hypot(physics.vel.x, physics.vel.y, physics.vel.z);
  statSpeedEl.textContent = `${shownSpeed.toFixed(1)} m/s`;
  statAltitudeEl.textContent = `${physics.altitude.toFixed(2)} m`;

  prevTiltEl.textContent = `${physics.apparentTiltDeg.toFixed(1)}° (${tiltDir === "In" ? "inward cliff" : tiltDir === "Out" ? "outward pull" : "level"})`;
  const rimSpeed = Math.abs(physics.omega) * physics.radius;
  prevRimSpeedEl.textContent = `${rimSpeed.toFixed(1)} m/s`;

  const rimG = physics.computeGravityAt(physics.radius * 0.92, physics.halfThickness, 0);
  const rimInward = Math.abs(rimG.x);
  const rimCentrifugal = physics.omega * physics.omega * physics.radius * 0.92;
  if (physics.gravityModel === "uniform") {
    prevCentrifugalEl.textContent = `${(rimCentrifugal / EARTH_G).toFixed(2)}g outward`;
  } else {
    const ratio = rimInward > 0.01 ? (rimCentrifugal / rimInward) * 100 : 0;
    prevCentrifugalEl.textContent = `${ratio.toFixed(0)}% of rim g`;
  }

  let stateText = "Grounded";
  if (physics.escaped) stateText = "Flung into Space!";
  else if (physics.contact === "air") stateText = "Airborne (Ballistic)";
  else if (physics.contact === "rim") stateText = "On Outer Rim Wall!";
  else if (physics.contact === "bottom") stateText = "On Underside!";
  else if (physics.isSlipping) stateText = "Slipping!";
  prevStateEl.textContent = stateText;

  let bannerText = "";
  let bannerClass = "";
  if (physics.escaped) {
    bannerText = "Flung tangentially into space! Press R to Respawn";
    bannerClass = "danger";
  } else if (physics.contact === "rim") {
    bannerText = "Standing sideways on the outer rim wall! (Inward gravity = down)";
    bannerClass = "warning";
  } else if (physics.contact === "bottom") {
    bannerText = "Walking upside-down on the underside of the disc!";
    bannerClass = "warning";
  } else if (physics.isSlipping && physics.contact !== "air") {
    bannerText =
      radialEff > 0
        ? "Centrifugal force overpowering boot grip — sliding off the edge!"
        : "Too steep! Boots slipping back toward the center of mass";
    bannerClass = "warning";
  }

  if (bannerText) {
    statusBannerEl.textContent = bannerText;
    statusBannerEl.className = `status-banner visible ${bannerClass}`;
  } else {
    statusBannerEl.className = "status-banner";
  }
}

// ===== Animation Loop =====

let lastTime = performance.now();
let slipDustCooldown = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Gentle cartoon flag wave at center
  if (centerFlagPennant) {
    centerFlagPennant.rotation.y = Math.sin(now * 0.006) * 0.25;
  }

  const basis = camCtrl.getHorizontalBasis();
  const fwdInput = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
  const rightInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

  let moveX = basis.forwardX * fwdInput + basis.rightX * rightInput;
  let moveZ = basis.forwardZ * fwdInput + basis.rightZ * rightInput;
  const inputMag = Math.hypot(moveX, moveZ);
  if (inputMag > 1) {
    moveX /= inputMag;
    moveZ /= inputMag;
  }

  physics.step(dt, {
    moveX,
    moveZ,
    jumpQueued: keys.jumpQueued
  });
  keys.jumpQueued = false;

  // Cartoon comic puffs on jump, land, and skid!
  if (physics.justJumped) spawnDustBurst(7, 0xffffff);
  if (physics.justLanded) spawnDustBurst(8, 0xffffff);
  slipDustCooldown -= dt;
  if (physics.isSlipping && physics.slipSpeed > 1.2 && slipDustCooldown <= 0) {
    spawnDustBurst(2, 0xfef08a);
    slipDustCooldown = 0.08;
  }

  discGroup.scale.setScalar(physics.radius);
  discGroup.rotation.y = physics.discAngle;

  updateGravityNeedles();
  character.update(dt, physics, inputMag);
  updateParticles(dt);

  if (toggleTrail.checked) {
    trailTimer += dt;
    if (trailTimer >= 0.045) {
      trailTimer = 0;
      recordTrailPoint();
    }
    trailRotLine.visible = camCtrl.frameMode === "corotating";
    trailInertialLine.visible = camCtrl.frameMode === "inertial";
  } else {
    trailRotLine.visible = false;
    trailInertialLine.visible = false;
  }

  camCtrl.update(dt, physics);
  updateTelemetryHUD();

  renderer.render(scene, camera);
}

// ===== Startup =====
buildThemeButtons();
applyTheme(activePlanet, true);
character.setVectorsVisible(toggleVectors.checked);
needlesGroup.visible = toggleNeedles.checked;
resizeRenderer();
applyScenario("stationary-edge");
requestAnimationFrame(animate);
