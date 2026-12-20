/**
 * Procedural Cartoon / Kurzgesagt-Style Canvas Textures & Toon Gradient Map.
 * Translates any theme from planets.js into bold, saturated, graphic 3D textures.
 */
import * as THREE from "three";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Shared 4-band crisp stepped gradient texture for THREE.MeshToonMaterial.
 * Gives authentic cel-shaded cartoon lighting bands!
 */
let _toonGradient = null;
export function getToonGradientMap() {
  if (_toonGradient) return _toonGradient;
  // 4 distinct brightness bands: deep shadow, mid shadow, lit, bright highlight
  const data = new Uint8Array([
    92, 92, 92, 255,
    158, 158, 158, 255,
    222, 222, 222, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return tex;
}

/**
 * Helper to create a crisp cel-shaded cartoon material.
 */
export function makeToonMat(params = {}) {
  return new THREE.MeshToonMaterial({
    gradientMap: getToonGradientMap(),
    ...params
  });
}

/**
 * Helper to attach a bold black comic ink outline mesh (inverted hull) to any mesh.
 */
export function addCartoonOutline(mesh, scale = 1.07, color = 0x0b1020) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scale);
  mesh.add(outline);
  return outline;
}

/**
 * Generates a vibrant, graphic cartoon 1024x1024 texture for the top/bottom disc face.
 */
export function createDiscFaceTexture(planet, isUnderside = false) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rand = mulberry32(hashString(planet.id + (isUnderside ? "_bot_c" : "_top_c")));

  // Flat graphic cartoon bands instead of muddy realistic gradients
  ctx.fillStyle = isUnderside ? "#1e293b" : planet.groundTop;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.clip();

  // Concentric flat cartoon color zones (Kurzgesagt-like clean geometric rings)
  if (!isUnderside) {
    const bandColors = [
      { frac: 1.0, color: planet.groundBottom },
      { frac: 0.94, color: planet.groundTop },
      { frac: 0.72, color: planet.groundDetail || planet.groundTop },
      { frac: 0.44, color: planet.groundTop }
    ];
    bandColors.forEach(({ frac, color }) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    ctx.fillStyle = planet.groundBottom;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }

  const style = isUnderside ? "rocky" : planet.surfaceStyle || "rocky";

  // Crisp cartoon surface illustrations
  if (style === "grass") {
    // Bold stylized green meadow blobs
    for (let i = 0; i < 42; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.28 + rand() * 0.62) * maxR;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 18 + rand() * 44;
      ctx.fillStyle = rand() > 0.5 ? "#4ade80" : "#22c55e";
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Cartoon central ocean pond (since water pools at the center of a flat disc!)
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#0b1020";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === "cratered") {
    // Bold ink-outlined cartoon craters
    for (let i = 0; i < 48; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.12 + Math.sqrt(rand()) * 0.78) * maxR;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 10 + rand() * 34;
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.beginPath();
      ctx.arc(x + r * 0.16, y + r * 0.16, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0b1020";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (style === "dunes") {
    // Bold comic wavy dune ribbons
    for (let i = -10; i <= 10; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "#fde68a" : "#92400e";
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let x = 0; x <= size; x += 28) {
        const y = cy + i * 48 + Math.sin(x * 0.016 + i * 0.8) * 22;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (style === "clouds" || style === "water") {
    for (let i = 0; i < 16; i++) {
      const r = (i + 1.5) * (maxR / 18);
      ctx.strokeStyle = style === "water" ? "#e0f2fe" : "#ffffff";
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      const start = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + Math.PI * (0.5 + rand() * 0.9));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (style === "biolum") {
    for (let i = 0; i < 65; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.1 + Math.sqrt(rand()) * 0.82) * maxR;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 8 + rand() * 18;
      ctx.fillStyle = rand() > 0.5 ? "#5eead4" : "#c084fc";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0b1020";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (style === "plasma") {
    for (let i = 0; i < 55; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.9;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 14 + rand() * 34;
      ctx.fillStyle = rand() > 0.5 ? "#fef08a" : "#ef4444";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Cartoon boulders / faceted patches (rocky, icy, crystal)
    for (let i = 0; i < 52; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.1 + Math.sqrt(rand()) * 0.82) * maxR;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 10 + rand() * 26;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255, 255, 255, 0.16)" : "rgba(11, 16, 32, 0.22)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(11, 16, 32, 0.45)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // ===== Bold Comic Reference Markings (Makes Rotation & Coriolis Curves Pop!) =====
  const accent = planet.accentColor || "#38bdf8";

  // 8 bold compass spokes with dark outline contrast
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.strokeStyle = "rgba(11, 16, 32, 0.48)";
    ctx.lineWidth = i % 2 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
    ctx.lineTo(cx + Math.cos(a) * (maxR * 0.93), cy + Math.sin(a) * (maxR * 0.93));
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.55)" : "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = i % 2 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
    ctx.lineTo(cx + Math.cos(a) * (maxR * 0.93), cy + Math.sin(a) * (maxR * 0.93));
    ctx.stroke();
  }

  // Bold cartoon distance rings
  const rings = [
    { frac: 0.25, label: "25%" },
    { frac: 0.5, label: "50%" },
    { frac: 0.75, label: "75%" },
    { frac: 0.9, label: "EDGE!" }
  ];
  ctx.font = "900 20px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  rings.forEach(({ frac, label }) => {
    const r = maxR * frac;
    ctx.strokeStyle = "#0b1020";
    ctx.lineWidth = frac >= 0.9 ? 8 : 5;
    ctx.setLineDash(frac >= 0.9 ? [20, 14] : [12, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = frac >= 0.9 ? "#facc15" : "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = frac >= 0.9 ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    // Chunky pill badge for ring label
    const pillW = ctx.measureText(label).width + 20;
    const pillH = 28;
    const px = cx - pillW / 2;
    const py = cy - r - pillH / 2;
    ctx.fillStyle = frac >= 0.9 ? "#facc15" : "#0b1020";
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 14);
    ctx.fill();
    ctx.strokeStyle = "#0b1020";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = frac >= 0.9 ? "#0b1020" : "#f8fafc";
    ctx.fillText(label, cx, cy - r + 1);
  });

  // Chunky comic hazard stripe band right around the rim (94.5%..100%)
  const rimInner = maxR * 0.945;
  const stripeCount = 40;
  for (let i = 0; i < stripeCount; i++) {
    const a0 = (i * Math.PI * 2) / stripeCount;
    const a1 = ((i + 1) * Math.PI * 2) / stripeCount;
    ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#111827";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, a0, a1);
    ctx.arc(cx, cy, rimInner, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  // Bold black ink ring separating surface from rim band
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, rimInner, 0, Math.PI * 2);
  ctx.stroke();

  // Center cartoon bullseye
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Bold cartoon cardinal badges
  if (!isUnderside) {
    const cardinals = [
      { label: "E", angle: 0 },
      { label: "S", angle: Math.PI / 2 },
      { label: "W", angle: Math.PI },
      { label: "N", angle: -Math.PI / 2 }
    ];
    ctx.font = "900 28px system-ui, sans-serif";
    cardinals.forEach(({ label, angle }) => {
      const rx = cx + Math.cos(angle) * (maxR * 0.82);
      const ry = cy + Math.sin(angle) * (maxR * 0.82);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(rx, ry, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0b1020";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = "#0b1020";
      ctx.fillText(label, rx, ry + 1);
    });
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Bold comic-book layered rock/crust wall texture for the outer cylindrical rim.
 */
export function createDiscRimTexture(planet) {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Crisp flat cartoon crust layers (like a slice of cake / Mario Galaxy planetoid!)
  const layers = [
    { y: 0, h: 30, color: planet.groundTop },
    { y: 30, h: 42, color: planet.groundDetail || planet.groundTop },
    { y: 72, h: 60, color: planet.groundBottom },
    { y: 132, h: 60, color: "#1e293b" }
  ];
  layers.forEach((l) => {
    ctx.fillStyle = l.color;
    ctx.fillRect(0, l.y, width, l.h);
  });

  // Wavy comic crust border lines between strata!
  const drawWavyInk = (yBase, amp, freq) => {
    ctx.strokeStyle = "#0b1020";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const y = yBase + Math.sin((x / width) * Math.PI * 2 * freq) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawWavyInk(30, 6, 8);
  drawWavyInk(72, 8, 6);
  drawWavyInk(132, 6, 10);

  // Thick top & bottom comic ink borders
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, width, 7);
  ctx.fillRect(0, height - 7, width, 7);

  // Bold vertical cartoon rock cracks / rim markers
  for (let x = 0; x < width; x += 64) {
    ctx.fillStyle = x % 128 === 0 ? "#facc15" : "#0b1020";
    ctx.fillRect(x, 7, x % 128 === 0 ? 6 : 4, 22);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(3, 1);
  texture.anisotropy = 8;
  return texture;
}

/**
 * Bright, vibrant cartoon sky dome gradient.
 */
export function createSkyDomeTexture(planet) {
  const width = 64;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, planet.skyTop || "#0b1d4a");
  grad.addColorStop(0.28, planet.skyMid || "#1d4ed8");
  grad.addColorStop(0.49, planet.skyHorizon || "#7dd3fc");
  grad.addColorStop(0.62, planet.skyTop || "#0f172a");
  grad.addColorStop(1.0, "#050816");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
