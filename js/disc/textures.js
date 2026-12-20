/**
 * Sleek Stylized Indie-Game Procedural Textures & Toon Shading Helpers.
 * Clean painterly surfaces & sculpted crust strata — zero driving-course grid clutter!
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
 * Crisp 3-band stylized toon ramp: rich shadow, vibrant midtone, bright highlight.
 * Gives that sleek Super Meat Boy 3D / Teeto / Mario Galaxy look without harsh noise.
 */
let _toonGradient = null;
export function getToonGradientMap() {
  if (_toonGradient) return _toonGradient;
  const data = new Uint8Array([
    118, 118, 118, 255,
    198, 198, 198, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return tex;
}

export function makeToonMat(params = {}) {
  return new THREE.MeshToonMaterial({
    gradientMap: getToonGradientMap(),
    ...params
  });
}

/**
 * Subtle, sleek dark ink silhouette outline (use gently — e.g. 1.03–1.05 — so props stay crisp!).
 */
export function addCartoonOutline(mesh, scale = 1.045, color = 0x111827) {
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
 * Painterly stylized indie-game surface texture for each curated 3D world.
 * Uses natural biome paths, tile rings, and subtle radial walkways so rotation
 * and Coriolis curves are readable organically without ugly HUD markings on the floor.
 */
export function createDiscFaceTexture(theme, isUnderside = false) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rand = mulberry32(hashString(theme.id + (isUnderside ? "_under" : "_top")));

  if (isUnderside) {
    // Sculpted stylized bedrock underside
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
    grad.addColorStop(0, theme.rimRock2);
    grad.addColorStop(0.75, theme.rimRock3);
    grad.addColorStop(1, "#0b1020");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 48; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * maxR * 0.9;
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 14 + rand() * 32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  // Base vibrant radial biome gradient
  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
  grad.addColorStop(0, theme.groundBase);
  grad.addColorStop(0.62, theme.groundMid);
  grad.addColorStop(0.92, theme.groundDeep);
  grad.addColorStop(1, theme.rimRock1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.clip();

  if (theme.id === "emerald-isle") {
    // Lush painterly sunlit grass tufts & soft clover meadows
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.18 + Math.sqrt(rand()) * 0.74) * maxR;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const r = 16 + rand() * 44;
      ctx.fillStyle = rand() > 0.45 ? "rgba(134, 239, 172, 0.28)" : "rgba(21, 128, 61, 0.2)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Winding warm sandy cobblestone ring road + 4 garden paths (natural rotation cues!)
    ctx.strokeStyle = "rgba(254, 240, 138, 0.58)";
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // Stepping stones along the 4 cardinal garden paths
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      for (let k = 0.24; k <= 0.88; k += 0.055) {
        const sx = cx + Math.cos(a) * maxR * k;
        const sy = cy + Math.sin(a) * maxR * k;
        ctx.fillStyle = k > 0.8 ? "#e2e8f0" : "#fef3c7";
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 11, 8, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Sparkling turquoise central pond with soft sandy shore
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.165, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.7)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.13, 0.3, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.13, 3.4, 5.1);
    ctx.stroke();

    // Tiny colorful wildflowers scattered in the grass
    const flowerColors = ["#fef08a", "#fb7185", "#ffffff", "#c084fc"];
    for (let i = 0; i < 75; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.24 + rand() * 0.66) * maxR;
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Natural warm stone lip rim
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR - 9, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme.id === "foundry-core") {
    // Super Meat Boy 3D inspired sleek industrial plates + glowing magma seams!
    ctx.strokeStyle = "rgba(249, 115, 22, 0.72)";
    ctx.lineWidth = 7;
    [0.28, 0.6, 0.88].forEach((frac) => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(251, 113, 133, 0.62)" : "rgba(15, 23, 42, 0.65)";
      ctx.lineWidth = i % 2 === 0 ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * maxR * 0.14, cy + Math.sin(a) * maxR * 0.14);
      ctx.lineTo(cx + Math.cos(a) * maxR * 0.94, cy + Math.sin(a) * maxR * 0.94);
      ctx.stroke();
    }
    // Stylized rivets on steel plates
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24 + 0.13;
      [0.44, 0.76].forEach((frac) => {
        ctx.fillStyle = "#71717a";
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * maxR * frac, cy + Math.sin(a) * maxR * frac, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // Glowing molten furnace hearth at center
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.18);
    core.addColorStop(0, "#fef08a");
    core.addColorStop(0.55, "#f97316");
    core.addColorStop(1, "rgba(220, 38, 38, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Riveted steel rim border
    ctx.strokeStyle = "#71717a";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR - 11, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme.id === "pastel-toybox") {
    // Teeto / Fall Guys playful pastel inlaid rings & polka-star tiles!
    const bands = [
      { frac: 0.94, color: "#f9a8d4" },
      { frac: 0.86, color: "#a7f3d0" },
      { frac: 0.62, color: "#fef08a" },
      { frac: 0.52, color: "#a7f3d0" },
      { frac: 0.24, color: "#ddd6fe" }
    ];
    bands.forEach(({ frac, color }) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cute pastel stepping-tile wedges along 4 axes
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      for (let k = 0.28; k <= 0.82; k += 0.08) {
        const sx = cx + Math.cos(a) * maxR * k;
        const sy = cy + Math.sin(a) * maxR * k;
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Playful soft confetti dots
    const dots = ["#f472b6", "#38bdf8", "#fbbf24", "#a78bfa"];
    for (let i = 0; i < 64; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.26 + rand() * 0.62) * maxR;
      ctx.fillStyle = dots[i % dots.length];
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 7 + rand() * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme.id === "sunstone-oasis") {
    // Sweeping painterly golden dune ripples + ancient carved mosaic rings!
    for (let i = -9; i <= 9; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(254, 243, 199, 0.36)" : "rgba(180, 83, 9, 0.2)";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const y = cy + i * 54 + Math.sin(x * 0.014 + i * 0.6) * 20;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Carved ancient sandstone sun-temple walkways
    ctx.strokeStyle = "rgba(254, 243, 199, 0.65)";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.48, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * maxR * 0.2, cy + Math.sin(a) * maxR * 0.2);
      ctx.lineTo(cx + Math.cos(a) * maxR * 0.88, cy + Math.sin(a) * maxR * 0.88);
      ctx.stroke();
    }

    // Sparkling turquoise desert oasis pool at center
    ctx.fillStyle = "#14b8a6";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#99f6e4";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.13, 0, Math.PI * 2);
    ctx.stroke();

    // Warm carved sandstone lip
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR - 10, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Astral Glacier: crisp snowdrifts + translucent cyan ice cracks + glowing star inlay
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.14 + Math.sqrt(rand()) * 0.78) * maxR;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255, 255, 255, 0.45)" : "rgba(56, 189, 248, 0.2)";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 18 + rand() * 44, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate crystalline frost lines radiating from center
    ctx.strokeStyle = "rgba(56, 189, 248, 0.42)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * maxR * 0.14, cy + Math.sin(a) * maxR * 0.14);
      ctx.lineTo(cx + Math.cos(a) * maxR * 0.9, cy + Math.sin(a) * maxR * 0.9);
      ctx.stroke();
    }
    // Luminous frozen lake center
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.16, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp glacial ice edge
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR - 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Sculpted floating-island / diorama crust cross-section for the outer disc wall.
 */
export function createDiscRimTexture(theme) {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const bands = [
    { y: 0, h: 34, color: theme.rimTop },
    { y: 34, h: 52, color: theme.rimRock1 },
    { y: 86, h: 58, color: theme.rimRock2 },
    { y: 144, h: 48, color: theme.rimRock3 }
  ];
  bands.forEach((b) => {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, b.y, width, b.h);
  });

  // Soft painterly scalloped overhang lip (like a grass/snow/frosting overhang!)
  ctx.fillStyle = theme.rimTop;
  for (let x = 0; x <= width; x += 64) {
    ctx.beginPath();
    ctx.arc(x + 32, 30, 34, 0, Math.PI);
    ctx.fill();
  }

  // Subtle stylized rock facets / strata bevels (clean, no noisy ink clutter)
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  for (let x = 0; x < width; x += 128) {
    ctx.fillRect(x, 86, 48, 58);
  }
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  for (let x = 64; x < width; x += 128) {
    ctx.fillRect(x, 34, 40, 52);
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
 * Rich, luminous stylized sky dome gradient for each 3D world.
 */
export function createSkyDomeTexture(theme) {
  const width = 64;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, theme.skyTop);
  grad.addColorStop(0.3, theme.skyMid);
  grad.addColorStop(0.5, theme.skyHorizon);
  grad.addColorStop(0.66, theme.skyTop);
  grad.addColorStop(1.0, theme.skyNadir || "#050816");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
