/**
 * Procedural Canvas Textures for the 3D Flat Disc & Sky Dome.
 * Translates any theme object from planets.js into rich 3D Three.js textures.
 */
import * as THREE from "three";

// Deterministic PRNG so textures don't flicker when regenerated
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
 * Creates a crisp 1024x1024 top/bottom face texture for the flat disc,
 * including theme surface details, concentric radius markers, compass spokes,
 * and an outer edge danger ring.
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
  const rand = mulberry32(hashString(planet.id + (isUnderside ? "_bot" : "_top")));

  // Base radial surface gradient
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  if (isUnderside) {
    grad.addColorStop(0, planet.groundBottom);
    grad.addColorStop(0.75, "#111827");
    grad.addColorStop(1, "#090d16");
  } else {
    grad.addColorStop(0, planet.groundDetail || planet.groundTop);
    grad.addColorStop(0.68, planet.groundTop);
    grad.addColorStop(0.95, planet.groundBottom);
    grad.addColorStop(1, "#0b1120");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Clip to circular face
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.clip();

  const style = isUnderside ? "rocky" : planet.surfaceStyle || "rocky";

  // Theme-specific surface details
  if (style === "grass") {
    for (let i = 0; i < 240; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.92;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 10 + rand() * 38;
      ctx.fillStyle = rand() > 0.45 ? "rgba(74, 222, 128, 0.12)" : "rgba(21, 128, 61, 0.18)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle ocean-like turquoise pools near the center (since water pools at center of a flat disc!)
    const poolGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.24);
    poolGrad.addColorStop(0, "rgba(14, 165, 233, 0.55)");
    poolGrad.addColorStop(0.7, "rgba(56, 189, 248, 0.28)");
    poolGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "cratered") {
    for (let i = 0; i < 85; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.92;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 6 + rand() * 34;
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - r * 0.08, y - r * 0.08, r * 0.94, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (style === "dunes") {
    ctx.strokeStyle = "rgba(254, 240, 138, 0.22)";
    ctx.lineWidth = 5;
    for (let i = -14; i <= 14; i++) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const y = cy + i * 38 + Math.sin(x * 0.015 + i * 0.7) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (style === "clouds" || style === "water") {
    for (let i = 0; i < 18; i++) {
      const r = (i + 1) * (maxR / 19);
      ctx.strokeStyle =
        style === "water" ? "rgba(186, 230, 253, 0.18)" : "rgba(255, 255, 255, 0.11)";
      ctx.lineWidth = 6 + (i % 3) * 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, rand() * 2, rand() * 2 + Math.PI * 1.4);
      ctx.stroke();
    }
  } else if (style === "biolum") {
    for (let i = 0; i < 120; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.92;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 4 + rand() * 14;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, rand() > 0.5 ? "rgba(94, 234, 212, 0.65)" : "rgba(192, 132, 252, 0.55)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === "plasma") {
    for (let i = 0; i < 140; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.94;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 12 + rand() * 32;
      ctx.fillStyle = rand() > 0.5 ? "rgba(254, 240, 138, 0.28)" : "rgba(220, 38, 38, 0.25)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === "icy" || style === "crystal") {
    for (let i = 0; i < 90; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.92;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const len = 14 + rand() * 34;
      ctx.strokeStyle =
        style === "crystal" ? "rgba(253, 164, 175, 0.28)" : "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - len * 0.5, y);
      ctx.lineTo(x + len * 0.5, y + (rand() - 0.5) * len);
      ctx.stroke();
    }
  } else {
    // rocky / default
    for (let i = 0; i < 160; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * maxR * 0.93;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 5 + rand() * 24;
      ctx.fillStyle = rand() > 0.5 ? "rgba(0, 0, 0, 0.16)" : "rgba(255, 255, 255, 0.08)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ===== Physics Reference Grid (Makes Rotation & Coriolis Drift Instantly Readable!) =====
  // Radial compass spokes (8 spokes)
  const accent = planet.accentColor || "#38bdf8";
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.28)" : "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
    ctx.lineTo(cx + Math.cos(a) * (maxR * 0.95), cy + Math.sin(a) * (maxR * 0.95));
    ctx.stroke();
  }

  // Concentric radius rings (25%, 50%, 75%, 90%)
  const rings = [
    { frac: 0.25, label: "25%" },
    { frac: 0.5, label: "50%" },
    { frac: 0.75, label: "75%" },
    { frac: 0.9, label: "90% EDGE" }
  ];
  ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  rings.forEach(({ frac, label }) => {
    const r = maxR * frac;
    ctx.strokeStyle = frac >= 0.9 ? accent : "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = frac >= 0.9 ? 3.5 : 2;
    ctx.setLineDash(frac >= 0.9 ? [14, 10] : [8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(9, 12, 20, 0.55)";
    const labelW = ctx.measureText(label).width + 14;
    ctx.fillRect(cx - labelW / 2, cy - r - 12, labelW, 24);
    ctx.fillStyle = frac >= 0.9 ? accent : "rgba(241, 245, 249, 0.85)";
    ctx.fillText(label, cx, cy - r);
  });

  // Outer rim caution strip (95%..100%)
  const rimInner = maxR * 0.955;
  const stripeCount = 48;
  for (let i = 0; i < stripeCount; i++) {
    const a0 = (i * Math.PI * 2) / stripeCount;
    const a1 = ((i + 0.55) * Math.PI * 2) / stripeCount;
    ctx.fillStyle = i % 2 === 0 ? accent : "rgba(9, 12, 20, 0.55)";
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, a0, a1);
    ctx.arc(cx, cy, rimInner, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Center bullseye marker
  ctx.fillStyle = "rgba(9, 12, 20, 0.65)";
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Cardinal markers along outer ring
  if (!isUnderside) {
    const cardinals = [
      { label: "E", angle: 0 },
      { label: "S", angle: Math.PI / 2 },
      { label: "W", angle: Math.PI },
      { label: "N", angle: -Math.PI / 2 }
    ];
    ctx.font = "800 26px system-ui, sans-serif";
    cardinals.forEach(({ label, angle }) => {
      const rx = cx + Math.cos(angle) * (maxR * 0.83);
      const ry = cy + Math.sin(angle) * (maxR * 0.83);
      ctx.fillStyle = "rgba(9, 12, 20, 0.62)";
      ctx.beginPath();
      ctx.arc(rx, ry, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(label, rx, ry + 1);
    });
  }

  ctx.restore();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Creates a geological cross-section rim wall texture for the outer cylindrical edge.
 */
export function createDiscRimTexture(planet) {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, planet.groundTop);
  grad.addColorStop(0.16, planet.groundDetail || planet.groundTop);
  grad.addColorStop(0.5, planet.groundBottom);
  grad.addColorStop(0.84, "#1e293b");
  grad.addColorStop(1, planet.groundBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Horizontal sedimentary rock / crust strata lines
  for (let y = 18; y < height; y += 22) {
    ctx.fillStyle = y % 44 === 0 ? "rgba(0, 0, 0, 0.22)" : "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(0, y, width, 4);
  }

  // Subtle vertical ribs so rotation & walking on the rim wall reads clearly
  const accent = planet.accentColor || "#38bdf8";
  for (let x = 0; x < width; x += 32) {
    ctx.fillStyle = x % 128 === 0 ? accent : "rgba(255, 255, 255, 0.14)";
    ctx.globalAlpha = x % 128 === 0 ? 0.55 : 0.25;
    ctx.fillRect(x, 0, x % 128 === 0 ? 4 : 2, height);
  }
  ctx.globalAlpha = 1;

  // Top & bottom glowing edge trim
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(0, 0, width, 5);
  ctx.fillRect(0, height - 5, width, 5);
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(3, 1);
  texture.anisotropy = 8;
  return texture;
}

/**
 * Creates a spherical sky dome gradient texture matching the theme's skyTop/skyMid/skyHorizon
 * while fading into deep cosmic space below the disc.
 */
export function createSkyDomeTexture(planet) {
  const width = 64;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, planet.skyTop || "#050811");
  grad.addColorStop(0.32, planet.skyMid || "#101b38");
  grad.addColorStop(0.5, planet.skyHorizon || "#1e3a5f");
  grad.addColorStop(0.65, planet.skyTop || "#080d1a");
  grad.addColorStop(1.0, "#02040a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
