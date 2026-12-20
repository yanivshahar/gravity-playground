/**
 * Main Three.js Scene & UI Orchestrator for 3D Flat Disc World.
 * Uses its own curated stylized 3D diorama worlds (themes.js + props.js),
 * independent of 2D Planetary Jump's planets.js.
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
} from "./physics.js?v=4";
import { DISC_THEMES } from "./themes.js?v=4";
import {
  createDiscFaceTexture,
  createDiscRimTexture,
  createSkyDomeTexture,
  makeToonMat
} from "./textures.js?v=4";
import { buildWorldDiorama } from "./props.js?v=4";
import { DiscCharacter } from "./character.js?v=4";
import { DiscCameraController } from "./camera.js?v=4";

if (window.location.protocol === "file:") {
  const warn = document.getElementById("fileProtocolWarning");
  if (warn) warn.classList.add("visible");
}

const DISC_THEME_STORAGE_KEY = "gp_disc_theme_id";

function getSavedDiscThemeId() {
  try {
    return window.localStorage.getItem(DISC_THEME_STORAGE_KEY) || "emerald-isle";
  } catch {
    return "emerald-isle";
  }
}

function saveDiscThemeId(id) {
  try {
    window.localStorage.setItem(DISC_THEME_STORAGE_KEY, id);
  } catch {
    // Ignore storage failures
  }
}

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

const themeGridWorldsEl = document.getElementById("themeGridWorlds");

const btnSpawnEdge = document.getElementById("btnSpawnEdge");
const btnSpawnCenter = document.getElementById("btnSpawnCenter");
const btnCamMobile = document.getElementById("btnCamMobile");

const segCameraButtons = document.querySelectorAll("[data-camera-frame]");
const segGravityButtons = document.querySelectorAll("[data-gravity-model]");
const scenarioButtons = document.querySelectorAll("[data-scenario]");

// Physics engine
const physics = new FlatDiscPhysics();

// Three.js Renderer (crisp, saturated indie-game colors)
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
const camera = new THREE.PerspectiveCamera(50, 1, 0.25, 1600);
const camCtrl = new DiscCameraController(camera, canvas);

// Stylized key + hemisphere + cool bounce rim lighting
const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x166534, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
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

const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.52);
rimLight.position.set(-80, -35, -60);
scene.add(rimLight);

// Sky Dome + Crisp Stars + Curated Sky Scenery
const skyGeo = new THREE.SphereGeometry(900, 28, 20);
const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

const starfield = createStarfield();
scene.add(starfield);

const skyFeatureGroup = new THREE.Group();
scene.add(skyFeatureGroup);

// Rotating Floating Island Disc (unit radius = 1, scaled to physics.radius!)
const discGroup = new THREE.Group();
scene.add(discGroup);

const discGeo = new THREE.CylinderGeometry(1, 1, THICKNESS_RATIO, 80, 1, false);
const rimMat = makeToonMat({});
const topMat = makeToonMat({});
const botMat = makeToonMat({});
const discMesh = new THREE.Mesh(discGeo, [rimMat, topMat, botMat]);
discMesh.receiveShadow = true;
discMesh.castShadow = true;
discGroup.add(discMesh);

// Whisper-clean subtle dark silhouette outline around the floating island
const discOutlineGeo = new THREE.CylinderGeometry(1.007, 1.007, THICKNESS_RATIO * 1.08, 80, 1, false);
const discOutlineMat = new THREE.MeshBasicMaterial({
  color: 0x0f172a,
  side: THREE.BackSide
});
const discOutline = new THREE.Mesh(discOutlineGeo, discOutlineMat);
discGroup.add(discOutline);

// Rich Handcrafted 3D Diorama Props
const propsGroup = new THREE.Group();
discGroup.add(propsGroup);
let dioramaAnimated = [];

// Razor-Lean Perceived-Up Gravity Tilt Needles
const needlesGroup = new THREE.Group();
discGroup.add(needlesGroup);
const needleEntries = buildLeanGravityNeedles(needlesGroup);

// Sleek Stylized Character + Contact Shadow + Lean 3D Force Arrows
const character = new DiscCharacter();
scene.add(character.root);
scene.add(character.contactShadow);
scene.add(character.arrowsGroup);

// Dual-frame Trajectory Trails
const MAX_TRAIL_POINTS = 260;
const trailRotPoints = [];
const trailInertialPoints = [];

const trailRotGeo = new THREE.BufferGeometry();
const trailRotMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
const trailRotLine = new THREE.Line(trailRotGeo, trailRotMat);
discGroup.add(trailRotLine);

const trailInertialGeo = new THREE.BufferGeometry();
const trailInertialMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
const trailInertialLine = new THREE.Line(trailInertialGeo, trailInertialMat);
scene.add(trailInertialLine);

let trailTimer = 0;

// Soft Stylized Cloud Dust Puffs
const particles = [];
const puffGeo = new THREE.IcosahedronGeometry(0.24, 1);
const particleGroup = new THREE.Group();
scene.add(particleGroup);

// Active 3D theme
const savedThemeId = getSavedDiscThemeId();
let activeTheme = DISC_THEMES.find((t) => t.id === savedThemeId) || DISC_THEMES[0];

// Input state
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jumpQueued: false
};

// ===== Starfield & Lean Tilt Needles =====

function createStarfield() {
  const count = isCompactDevice ? 850 : 1300;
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

    const palette = [
      [1.0, 1.0, 1.0],
      [0.85, 0.95, 1.0],
      [1.0, 0.94, 0.78]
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
    size: 2.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  return new THREE.Points(geo, mat);
}

/**
 * Whisper-lean, sleek floating gravity-tilt needles (2 clean rings on 8 spokes)
 * so the perceived-up field is legible without cluttering the diorama.
 */
function buildLeanGravityNeedles(parent) {
  const entries = [];
  const radiiFrac = [0.54, 0.89];
  const spokeCount = 8;

  const stemGeo = new THREE.CylinderGeometry(0.0014, 0.0014, 0.072, 6);
  stemGeo.translate(0, 0.044, 0);
  const tipGeo = new THREE.ConeGeometry(0.0046, 0.018, 8);
  tipGeo.translate(0, 0.085, 0);

  const needleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72
  });

  const makeNeedle = () => {
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, needleMat);
    const tip = new THREE.Mesh(tipGeo, needleMat);
    pivot.add(stem, tip);
    group.add(pivot);
    return { group, pivot };
  };

  for (let s = 0; s < spokeCount; s++) {
    const angle = (s * Math.PI * 2) / spokeCount + Math.PI / 8;
    for (const frac of radiiFrac) {
      const node = makeNeedle();
      node.group.position.set(
        Math.cos(angle) * frac,
        THICKNESS_RATIO * 0.5,
        Math.sin(angle) * frac
      );
      parent.add(node.group);
      entries.push({ frac, angle, pivot: node.pivot, mat: needleMat });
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

// ===== Curated 3D Theme Application =====

let cachedTextures = [];

function disposeCachedTextures() {
  cachedTextures.forEach((tex) => tex.dispose());
  cachedTextures = [];
}

function applyTheme(theme, syncMassToTheme = true) {
  activeTheme = theme;
  saveDiscThemeId(theme.id);

  disposeCachedTextures();
  const topTex = createDiscFaceTexture(theme, false);
  const botTex = createDiscFaceTexture(theme, true);
  const rimTex = createDiscRimTexture(theme);
  const skyTex = createSkyDomeTexture(theme);
  cachedTextures.push(topTex, botTex, rimTex, skyTex);

  topMat.map = topTex;
  topMat.needsUpdate = true;
  botMat.map = botTex;
  botMat.needsUpdate = true;
  rimMat.map = rimTex;
  rimMat.needsUpdate = true;
  skyMat.map = skyTex;
  skyMat.needsUpdate = true;

  const accentColor = new THREE.Color(theme.accentColor || "#38bdf8");
  trailRotMat.color.copy(accentColor);
  trailInertialMat.color.copy(accentColor);
  if (needleEntries.length > 0) needleEntries[0].mat.color.copy(accentColor);

  starfield.material.opacity = theme.stars ?? 0.5;
  hemiLight.color.set(theme.hemiSky);
  hemiLight.groundColor.set(theme.hemiGround);
  sunLight.color.set(theme.sunColor);
  sunLight.intensity = theme.sunIntensity;
  rimLight.color.set(theme.rimColor);

  character.applyTheme(theme);
  const built = buildWorldDiorama(theme, propsGroup, skyFeatureGroup);
  dioramaAnimated = built.animated;

  document.documentElement.style.setProperty("--accent", theme.accentColor || "#38bdf8");

  if (syncMassToTheme) {
    physics.mass = massForCenterGravity(theme.gravity, physics.radius);
    syncSlidersFromPhysics();
  }

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.id === theme.id);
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
  planetNameEl.textContent = activeTheme.name;
  planetSubtitleEl.textContent = `R=${Math.round(physics.radius)}m · ${physics.rpm.toFixed(1)} RPM · ${(g0 / EARTH_G).toFixed(2)}g center`;
  planetDotEl.style.background = activeTheme.dotColor || "#38bdf8";
  planetDotEl.style.color = activeTheme.dotColor || "#38bdf8";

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

// ===== Trails & Stylized Dust Puffs =====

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
      opacity: 0.85
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(
      physics.pos.x + (Math.random() - 0.5) * 0.8,
      physics.pos.y + 0.22,
      physics.pos.z + (Math.random() - 0.5) * 0.8
    );
    const vDisc = physics.discVelocityAt(physics.pos.x, physics.pos.z);
    particleGroup.add(mesh);
    particles.push({
      mesh,
      vx: vDisc.x + (Math.random() - 0.5) * 3.8,
      vy: 1.3 + Math.random() * 2.5,
      vz: vDisc.z + (Math.random() - 0.5) * 3.8,
      life: 0.42 + Math.random() * 0.28,
      maxLife: 0.7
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
    p.mesh.scale.setScalar(0.35 + Math.sin(ratio * Math.PI * 0.8) * 1.05);
    p.mesh.material.opacity = Math.min(0.85, ratio * 1.2);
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

// ===== Build Curated 3D World Theme Buttons =====

function buildThemeButtons() {
  themeGridWorldsEl.innerHTML = "";
  DISC_THEMES.forEach((theme) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-btn";
    btn.dataset.id = theme.id;
    btn.innerHTML = `
      <span class="preset-orb" style="background:${theme.orbColor}"></span>
      <span class="preset-info">
        <span class="preset-name">${theme.name}</span>
        <span class="preset-g">${theme.subtitle}</span>
      </span>
    `;
    btn.addEventListener("click", () => {
      applyTheme(theme, true);
      btn.blur();
    });
    themeGridWorldsEl.appendChild(btn);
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
  toggleVectors.blur();
});

toggleNeedles.addEventListener("change", () => {
  needlesGroup.visible = toggleNeedles.checked;
  toggleNeedles.blur();
});

toggleTrail.addEventListener("change", () => {
  if (!toggleTrail.checked) clearTrails();
  toggleTrail.blur();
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
  const timeSec = now * 0.001;

  // Animate world diorama parts (lighthouse beam, sawblades, floating star, clouds, rings!)
  for (const fn of dioramaAnimated) {
    fn(timeSec, dt);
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
applyTheme(activeTheme, true);
character.setVectorsVisible(toggleVectors.checked);
needlesGroup.visible = toggleNeedles.checked;
resizeRenderer();
applyScenario("stationary-edge");
requestAnimationFrame(animate);
