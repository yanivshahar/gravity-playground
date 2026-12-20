/**
 * Main Three.js Scene & UI Orchestrator for the 3D Flat Disc World mode.
 * Shares visual themes from planets.js and navigation from js/modes.js.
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
  createSkyDomeTexture
} from "./textures.js";
import { DiscCharacter } from "./character.js";
import { DiscCameraController } from "./camera.js";

// Warn gracefully if opened directly via file:// where ES modules cannot load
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

const segCameraButtons = document.querySelectorAll("[data-camera-frame]");
const segGravityButtons = document.querySelectorAll("[data-gravity-model]");
const scenarioButtons = document.querySelectorAll("[data-scenario]");

// Physics engine
const physics = new FlatDiscPhysics();

// Three.js Renderer, Scene & Camera
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(52, 1, 0.25, 1600);
const camCtrl = new DiscCameraController(camera, canvas);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x1e293b, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
sunLight.position.set(70, 95, 55);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 320;
const shadowBound = 90;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
rimLight.position.set(-80, -40, -60);
scene.add(rimLight);

// Sky Dome + Starfield + Celestial Sky Feature
const skyGeo = new THREE.SphereGeometry(900, 32, 24);
const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

const starfield = createStarfield();
scene.add(starfield);

const skyFeatureGroup = new THREE.Group();
scene.add(skyFeatureGroup);

// Rotating Flat Disc Mesh Group (unit radius = 1, scaled to physics.radius!)
const discGroup = new THREE.Group();
scene.add(discGroup);

// CylinderGeometry material indices: 0 = side rim, 1 = top cap, 2 = bottom cap
const discGeo = new THREE.CylinderGeometry(1, 1, THICKNESS_RATIO, 96, 1, false);
const rimMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.08 });
const topMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.05 });
const botMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.1 });
const discMesh = new THREE.Mesh(discGeo, [rimMat, topMat, botMat]);
discMesh.receiveShadow = true;
discMesh.castShadow = true;
discGroup.add(discMesh);

// Subtle glowing rim halo ring around the outer lip
const edgeRingGeo = new THREE.TorusGeometry(1.002, 0.008, 8, 96);
const edgeRingMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.75
});
const edgeRingTop = new THREE.Mesh(edgeRingGeo, edgeRingMat);
edgeRingTop.rotation.x = Math.PI / 2;
edgeRingTop.position.y = THICKNESS_RATIO * 0.5;
discGroup.add(edgeRingTop);

// Gravity-Tilt Plumb-Line Needles (visualizes how local "up" tilts across the disc!)
const needlesGroup = new THREE.Group();
discGroup.add(needlesGroup);
const needleEntries = buildGravityNeedles(needlesGroup);

// Character + contact shadow + 3D force arrows
const character = new DiscCharacter();
scene.add(character.root);
scene.add(character.contactShadow);
scene.add(character.arrowsGroup);

// Dual-frame Trajectory Trails (recorded in BOTH rotating disc frame & inertial space frame!)
const MAX_TRAIL_POINTS = 260;
const trailRotPoints = []; // in disc local coordinates
const trailInertialPoints = []; // in inertial world coordinates

const trailRotGeo = new THREE.BufferGeometry();
const trailRotMat = new THREE.LineBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.85
});
const trailRotLine = new THREE.Line(trailRotGeo, trailRotMat);
discGroup.add(trailRotLine);

const trailInertialGeo = new THREE.BufferGeometry();
const trailInertialMat = new THREE.LineBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.85
});
const trailInertialLine = new THREE.Line(trailInertialGeo, trailInertialMat);
scene.add(trailInertialLine);

let trailTimer = 0;

// Lightweight 3D Dust / Slip / Takeoff Particles
const particles = [];
const particleGeo = new THREE.SphereGeometry(0.18, 6, 6);
const particleBaseMat = new THREE.MeshBasicMaterial({
  color: 0xe2e8f0,
  transparent: true,
  opacity: 0.75
});
const particleGroup = new THREE.Group();
scene.add(particleGroup);

// Active theme
const savedWorldId = modesApi ? modesApi.getSavedWorldId() : "earth";
let activePlanet = planets.find((p) => p.id === savedWorldId) || planets.find((p) => p.id === "earth") || planets[0];
let activeScenarioId = "stationary-edge";

// Input state
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jumpQueued: false
};

// ===== Procedural Scene Helpers =====

function createStarfield() {
  const count = 1600;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    // Deterministic Fibonacci-like spherical distribution
    const u = ((i * 73.137) % 1000) / 1000;
    const v = ((i * 191.77 + 37) % 1000) / 1000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 680 + (i % 7) * 18;

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = 0.78 + ((i * 29) % 10) * 0.022;
    colors[i * 3] = tint;
    colors[i * 3 + 1] = tint;
    colors[i * 3 + 2] = Math.min(1, tint + 0.08);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 2.3,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  return new THREE.Points(geo, mat);
}

function buildGravityNeedles(parent) {
  const entries = [];
  const radiiFrac = [0.25, 0.5, 0.75, 0.92];
  const spokeCount = 8;

  const baseGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.006, 8);
  const stemGeo = new THREE.CylinderGeometry(0.0032, 0.0042, 0.095, 8);
  stemGeo.translate(0, 0.0475, 0);
  const tipGeo = new THREE.ConeGeometry(0.0095, 0.024, 8);
  tipGeo.translate(0, 0.105, 0);

  const baseMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const stemMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72
  });

  // Center needle
  const centerNode = createNeedleMesh(baseGeo, stemGeo, tipGeo, baseMat, stemMat);
  centerNode.group.position.set(0, THICKNESS_RATIO * 0.5, 0);
  parent.add(centerNode.group);
  entries.push({ frac: 0, angle: 0, pivot: centerNode.pivot, mat: stemMat });

  for (let s = 0; s < spokeCount; s++) {
    const angle = (s * Math.PI * 2) / spokeCount;
    for (const frac of radiiFrac) {
      const node = createNeedleMesh(baseGeo, stemGeo, tipGeo, baseMat, stemMat);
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

function createNeedleMesh(baseGeo, stemGeo, tipGeo, baseMat, stemMat) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(baseGeo, baseMat);
  group.add(base);

  const pivot = new THREE.Group();
  const stem = new THREE.Mesh(stemGeo, stemMat);
  const tip = new THREE.Mesh(tipGeo, stemMat);
  pivot.add(stem);
  pivot.add(tip);
  group.add(pivot);
  return { group, pivot };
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

    // Sample gravity in axisymmetric local coords (disc is rotationally symmetric!)
    const g = physics.computeGravityAt(lx, H, lz);
    const effX = g.x + w2 * lx;
    const effY = g.y;
    const effZ = g.z + w2 * lz;

    // Needle points along local perceived "UP" (-g_eff) so you immediately see how standing straight tilts!
    const len = Math.hypot(effX, effY, effZ) || 1;
    dir.set(-effX / len, -effY / len, -effZ / len);
    entry.pivot.quaternion.setFromUnitVectors(upY, dir);
  }
}

function rebuildSkyFeature(planet) {
  while (skyFeatureGroup.children.length > 0) {
    const child = skyFeatureGroup.children.pop();
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
  }

  const feat = planet.skyFeature;
  if (!feat) return;

  if (feat === "earth") {
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(52, 24, 20),
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.45,
        roughness: 0.7
      })
    );
    earth.position.set(-220, 210, -340);
    skyFeatureGroup.add(earth);
  } else if (feat === "blackHole") {
    // Gargantua-style black hole + glowing accretion ring!
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(52, 24, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(96, 11, 14, 64),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI * 0.43;
    ring.rotation.y = 0.25;

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(62, 5, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.75 })
    );

    const bhGroup = new THREE.Group();
    bhGroup.add(core, ring, halo);
    bhGroup.position.set(-240, 175, -360);
    bhGroup.lookAt(0, 0, 0);
    skyFeatureGroup.add(bhGroup);
  } else if (feat === "gasGiant") {
    const giant = new THREE.Mesh(
      new THREE.SphereGeometry(92, 24, 20),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x164e63,
        emissiveIntensity: 0.4,
        roughness: 0.8
      })
    );
    giant.position.set(-260, 195, -350);
    skyFeatureGroup.add(giant);
  } else if (feat === "twinMoons") {
    const m1 = new THREE.Mesh(
      new THREE.SphereGeometry(32, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    m1.position.set(-210, 230, -340);
    const m2 = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    m2.position.set(-140, 265, -370);
    skyFeatureGroup.add(m1, m2);
  } else if (feat === "redSun" || feat === "bigSun") {
    const isRed = feat === "redSun";
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(isRed ? 72 : 84, 24, 20),
      new THREE.MeshBasicMaterial({ color: isRed ? 0xef4444 : 0xfef08a })
    );
    sun.position.set(220, 195, -340);
    skyFeatureGroup.add(sun);
  } else if (feat === "rings") {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(190, 290, 72),
      new THREE.MeshBasicMaterial({
        color: planet.accentColor || 0xfde68a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22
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
  edgeRingMat.color.copy(accentColor);
  rimLight.color.copy(accentColor);
  trailRotMat.color.copy(accentColor);
  trailInertialMat.color.copy(accentColor);
  if (needleEntries.length > 0) needleEntries[0].mat.color.copy(accentColor);

  starfield.material.opacity = Math.max(0.22, planet.stars ?? 0.6);
  hemiLight.color.set(planet.skyHorizon || "#93c5fd");
  hemiLight.groundColor.set(planet.groundBottom || "#1e293b");

  character.applyTheme(planet);
  rebuildSkyFeature(planet);

  // Sync CSS accent variables to match theme cleanly
  document.documentElement.style.setProperty("--accent", planet.accentColor || "#38bdf8");

  if (syncMassToPlanet) {
    physics.mass = massForCenterGravity(planet.gravity, physics.radius);
    syncSlidersFromPhysics();
  }

  // Highlight active theme button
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

// ===== Trails & Particles =====

function clearTrails() {
  trailRotPoints.length = 0;
  trailInertialPoints.length = 0;
  trailRotGeo.setFromPoints([]);
  trailInertialGeo.setFromPoints([]);
}

function recordTrailPoint() {
  // World inertial point
  const wx = physics.pos.x;
  const wy = physics.pos.y + (physics.contact === "bottom" ? -0.15 : 0.15);
  const wz = physics.pos.z;

  trailInertialPoints.push(new THREE.Vector3(wx, wy, wz));
  if (trailInertialPoints.length > MAX_TRAIL_POINTS) trailInertialPoints.shift();

  // Transform into disc local coordinates (inverse rotation around Y by -discAngle, divided by R)
  const cosA = Math.cos(physics.discAngle);
  const sinA = Math.sin(physics.discAngle);
  // Since disc mesh rotates local (lx, lz) -> world (lx*cosA + lz*sinA, -lx*sinA + lz*cosA),
  // inverse is: lx = wx*cosA - wz*sinA, lz = wx*sinA + wz*cosA
  const invR = 1 / physics.radius;
  const lx = (wx * cosA - wz * sinA) * invR;
  const ly = wy * invR;
  const lz = (wx * sinA + wz * cosA) * invR;

  trailRotPoints.push(new THREE.Vector3(lx, ly, lz));
  if (trailRotPoints.length > MAX_TRAIL_POINTS) trailRotPoints.shift();

  trailRotGeo.setFromPoints(trailRotPoints);
  trailInertialGeo.setFromPoints(trailInertialPoints);
}

function spawnDustBurst(count, colorHex = 0xe2e8f0) {
  for (let i = 0; i < count; i++) {
    const mat = particleBaseMat.clone();
    mat.color.setHex(colorHex);
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.position.set(
      physics.pos.x + (Math.random() - 0.5) * 0.7,
      physics.pos.y + 0.18,
      physics.pos.z + (Math.random() - 0.5) * 0.7
    );
    const vDisc = physics.discVelocityAt(physics.pos.x, physics.pos.z);
    particleGroup.add(mesh);
    particles.push({
      mesh,
      vx: vDisc.x + (Math.random() - 0.5) * 3.5,
      vy: 1.0 + Math.random() * 2.5,
      vz: vDisc.z + (Math.random() - 0.5) * 3.5,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8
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
    p.mesh.scale.setScalar(0.4 + ratio * 0.8);
    p.mesh.material.opacity = ratio * 0.65;
  }
}

// ===== Scenarios =====

function applyScenario(id) {
  activeScenarioId = id;
  scenarioButtons.forEach((b) => b.classList.toggle("active", b.dataset.scenario === id));

  const eqRpm = balancedRimRpm(physics.mass, physics.radius, 0.88);
  if (id === "stationary-edge") {
    physics.gravityModel = "disc";
    physics.setRpm(0);
    physics.spawn("edge");
    setCameraFrameUI("corotating");
  } else if (id === "coriolis-walk") {
    physics.gravityModel = "disc";
    physics.setRpm(Math.min(12, Math.max(2.5, eqRpm * 0.58)));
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
  activeScenarioId = "";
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

  // Determine whether horizontal effective pull is inward or outward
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

  // Sidebar live breakdown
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

  // Floating status banner for dramatic physical events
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

  // Build camera-relative movement vector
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

  // Step physics
  physics.step(dt, {
    moveX,
    moveZ,
    jumpQueued: keys.jumpQueued
  });
  keys.jumpQueued = false;

  // Dust / slip / jump feedback
  if (physics.justJumped) spawnDustBurst(7, 0x38bdf8);
  if (physics.justLanded) spawnDustBurst(8, 0xe2e8f0);
  slipDustCooldown -= dt;
  if (physics.isSlipping && physics.slipSpeed > 1.2 && slipDustCooldown <= 0) {
    spawnDustBurst(2, 0xf59e0b);
    slipDustCooldown = 0.08;
  }

  // Update 3D disc scale & rotation
  discGroup.scale.setScalar(physics.radius);
  discGroup.rotation.y = physics.discAngle;

  // Update tilt needles, character, particles, trails & camera
  updateGravityNeedles();
  character.update(dt, physics, inputMag);
  updateParticles(dt);

  // Record trajectory trails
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
