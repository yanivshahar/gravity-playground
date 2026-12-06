(() => {
  "use strict";

  const EARTH_G = 9.81;
  const FIGURE_HEIGHT_M = 1.75;
  const MOVE_SPEED_GROUND = 4.6; // m/s
  const GROUND_ACCEL = 26.0;     // m/s^2
  const AIR_ACCEL = 7.5;         // m/s^2
  const GROUND_FRICTION = 22.0;  // m/s^2

  const LANDMARKS = [
    { h: 3.05, label: "Basketball Hoop (3.05 m)" },
    { h: 5.5, label: "Giraffe (5.5 m)" },
    { h: 10.0, label: "3-Story Building (10 m)" },
    { h: 18.0, label: "6-Story Building (18 m)" },
    { h: 30.0, label: "10-Story Building (30 m)" },
    { h: 46.0, label: "Statue of Liberty (46 m)" }
  ];

  // DOM elements
  const canvas = document.getElementById("simCanvas");
  const ctx = canvas.getContext("2d");

  const planetDotEl = document.getElementById("planetDot");
  const planetNameEl = document.getElementById("planetName");
  const planetSubtitleEl = document.getElementById("planetSubtitle");
  const planetFactEl = document.getElementById("planetFact");

  const statAltitudeEl = document.getElementById("statAltitude");
  const statPeakEl = document.getElementById("statPeak");
  const statHangEl = document.getElementById("statHang");
  const statVelocityEl = document.getElementById("statVelocity");

  const presetGridEl = document.getElementById("presetGrid");
  const gravitySlider = document.getElementById("gravitySlider");
  const gravityReadout = document.getElementById("gravityReadout");
  const jumpPowerSlider = document.getElementById("jumpPowerSlider");
  const jumpPowerReadout = document.getElementById("jumpPowerReadout");

  const theoHeightEl = document.getElementById("theoHeight");
  const theoHangEl = document.getElementById("theoHang");
  const theoWeightEl = document.getElementById("theoWeight");

  const toggleGhost = document.getElementById("toggleGhost");
  const toggleTrail = document.getElementById("toggleTrail");
  const toggleRuler = document.getElementById("toggleRuler");

  const btnLeft = document.getElementById("btnLeft");
  const btnRight = document.getElementById("btnRight");
  const btnJump = document.getElementById("btnJump");
  const btnReset = document.getElementById("btnReset");

  // State
  const planets = window.PLANETS || [];
  let activePlanet = planets.find((p) => p.id === "earth") || planets[0];
  let isCustomGravity = false;
  let gravity = activePlanet.gravity;
  let jumpSpeed = parseFloat(jumpPowerSlider.value);

  const input = {
    left: false,
    right: false,
    jumpQueued: false
  };

  // Stickfigure state (world units in meters, y = 0 is ground)
  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    walkPhase: 0,
    idleTime: 0,
    crouch: 0, // 0..1 landing squash
    airTime: 0,
    lastHangTime: 0,
    currentPeak: 0,
    lastPeak: 0,
    peakX: 0,
    peakY: 0,
    showPeakMarker: false
  };

  // Earth comparison ghost
  const ghost = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    walkPhase: 0,
    crouch: 0,
    alpha: 0,
    landedTimer: 0
  };

  // Trail & particles
  let trail = [];
  let dustParticles = [];

  // Camera state (world meters)
  const camera = {
    x: 0,
    y: 0,
    pxPerMeter: 72
  };

  // Procedural starfield (normalized screen coords)
  const starField = Array.from({ length: 130 }, (_, i) => ({
    u: ((i * 73.137) % 1000) / 1000,
    v: ((i * 191.77 + 37) % 1000) / 1000,
    r: 0.7 + ((i * 29) % 10) * 0.14,
    twinkleOffset: (i * 1.37) % (Math.PI * 2)
  }));

  // Procedural clouds for Earth
  const clouds = Array.from({ length: 8 }, (_, i) => ({
    x: (i - 3.5) * 14,
    y: 4.5 + (i % 3) * 3.8 + (i % 2) * 1.4,
    scale: 0.75 + (i % 4) * 0.25,
    speed: 0.18 + (i % 3) * 0.08
  }));

  // Helpers
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive pixels-per-meter for both desktop monitors and compact mobile screens
    const byHeight = rect.height * 0.115;
    const byWidth = rect.width * 0.14;
    camera.pxPerMeter = clamp(Math.min(byHeight, byWidth), 42, 82);
  }

  // UI Setup
  function buildPresetButtons() {
    presetGridEl.innerHTML = "";
    planets.forEach((planet) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn";
      btn.dataset.id = planet.id;
      btn.innerHTML = `
        <span class="preset-orb ${planet.ringed ? "ringed" : ""}" style="background:${planet.orbColor}"></span>
        <span class="preset-info">
          <span class="preset-name">${planet.name}</span>
          <span class="preset-g">${planet.gravity.toFixed(2)} m/s²</span>
        </span>
      `;
      btn.addEventListener("click", () => {
        selectPlanet(planet.id);
        btn.blur();
      });
      presetGridEl.appendChild(btn);
    });
  }

  function updateUI() {
    const gRatio = gravity / EARTH_G;

    if (isCustomGravity) {
      planetNameEl.textContent = "Custom Gravity";
      planetSubtitleEl.textContent = `${gRatio.toFixed(2)} g · ${gravity.toFixed(2)} m/s²`;
      planetDotEl.style.background = "#38bdf8";
      planetDotEl.style.color = "#38bdf8";
      planetFactEl.textContent =
        gRatio < 0.25
          ? "Ultra-low gravity — one small step sends you soaring into the sky!"
          : gRatio < 0.85
          ? "Lighter than Earth — jumps feel floaty and hang time stretches out."
          : gRatio <= 1.2
          ? "Close to Earth-normal gravity."
          : "Heavy gravity — every jump takes serious effort and snaps you back down.";
    } else {
      planetNameEl.textContent = activePlanet.name;
      planetSubtitleEl.textContent = `${gRatio.toFixed(2)} g · ${gravity.toFixed(2)} m/s²`;
      planetDotEl.style.background = activePlanet.dotColor;
      planetDotEl.style.color = activePlanet.dotColor;
      planetFactEl.textContent = activePlanet.fact;
    }

    gravitySlider.value = clamp(gravity, 0.1, 30).toFixed(2);
    gravityReadout.textContent = `${gravity.toFixed(2)} m/s² (${gRatio.toFixed(2)}g)`;
    jumpPowerReadout.textContent = `${jumpSpeed.toFixed(1)} m/s`;

    // Theoretical jump formulas: h = v0^2 / (2g), t = 2*v0 / g
    const maxH = (jumpSpeed * jumpSpeed) / (2 * gravity);
    const totalT = (2 * jumpSpeed) / gravity;
    const weight70 = 70 * gRatio;

    theoHeightEl.textContent = `${maxH.toFixed(2)} m`;
    theoHangEl.textContent = `${totalT.toFixed(2)} s`;
    theoWeightEl.textContent = `${weight70.toFixed(1)} kgf`;

    // Highlight active preset button
    presetGridEl.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.classList.toggle("active", !isCustomGravity && btn.dataset.id === activePlanet.id);
    });
  }

  function selectPlanet(id) {
    const found = planets.find((p) => p.id === id);
    if (!found) return;
    activePlanet = found;
    isCustomGravity = false;
    gravity = found.gravity;
    updateUI();
  }

  function resetSimulation() {
    player.x = 0;
    player.y = 0;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.crouch = 0;
    player.airTime = 0;
    player.currentPeak = 0;
    player.lastPeak = 0;
    player.lastHangTime = 0;
    player.showPeakMarker = false;
    ghost.active = false;
    trail = [];
    dustParticles = [];
    camera.x = 0;
    camera.y = 0;
  }

  function spawnDust(x, count, intensity) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.2 * intensity;
      dustParticles.push({
        x: x + (Math.random() - 0.5) * 0.25,
        y: 0.04 + Math.random() * 0.08,
        vx: spread,
        vy: (0.4 + Math.random() * 1.1) * intensity,
        r: 2.5 + Math.random() * 3.5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function triggerJump() {
    if (!player.grounded) return;
    player.vy = jumpSpeed;
    player.grounded = false;
    player.airTime = 0;
    player.currentPeak = 0;
    player.peakX = player.x;
    player.peakY = 0;
    player.showPeakMarker = true;
    player.crouch = 0.25;
    trail = [{ x: player.x, y: player.y }];
    spawnDust(player.x, 8, 1.0);

    // Launch Earth comparison ghost if enabled and gravity differs noticeably from Earth
    if (toggleGhost.checked && Math.abs(gravity - EARTH_G) > 0.15) {
      ghost.active = true;
      ghost.x = player.x;
      ghost.y = 0;
      ghost.vx = player.vx;
      ghost.vy = jumpSpeed;
      ghost.facing = player.facing;
      ghost.grounded = false;
      ghost.walkPhase = player.walkPhase;
      ghost.crouch = 0.25;
      ghost.alpha = 0.65;
      ghost.landedTimer = 0;
    } else {
      ghost.active = false;
    }
  }

  // Event Listeners
  gravitySlider.addEventListener("input", () => {
    gravity = parseFloat(gravitySlider.value);
    const exactMatch = planets.find((p) => Math.abs(p.gravity - gravity) < 0.005);
    if (exactMatch) {
      activePlanet = exactMatch;
      isCustomGravity = false;
    } else {
      isCustomGravity = true;
    }
    updateUI();
  });

  jumpPowerSlider.addEventListener("input", () => {
    jumpSpeed = parseFloat(jumpPowerSlider.value);
    updateUI();
  });

  btnReset.addEventListener("click", () => {
    resetSimulation();
    btnReset.blur();
  });

  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName === "INPUT" && e.target.type === "range") {
      if (e.code === "Space") {
        e.preventDefault();
        e.target.blur();
      } else {
        return;
      }
    }

    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      input.left = true;
      btnLeft.classList.add("active");
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      input.right = true;
      btnRight.classList.add("active");
    } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      input.jumpQueued = true;
      btnJump.classList.add("active");
    } else if (e.code === "KeyR") {
      resetSimulation();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      input.left = false;
      btnLeft.classList.remove("active");
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      input.right = false;
      btnRight.classList.remove("active");
    } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      btnJump.classList.remove("active");
    }
  });

  window.addEventListener("blur", () => {
    input.left = false;
    input.right = false;
    btnLeft.classList.remove("active");
    btnRight.classList.remove("active");
    btnJump.classList.remove("active");
  });

  // Multi-touch pointer controls with pointer capture
  function bindHoldButton(el, onState) {
    const activePointers = new Set();

    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      activePointers.add(e.pointerId);
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {
        // Ignore if capture is unsupported
      }
      onState(true);
      el.classList.add("active");
    });

    const release = (e) => {
      if (e && activePointers.has(e.pointerId)) {
        activePointers.delete(e.pointerId);
      } else if (!e) {
        activePointers.clear();
      }
      if (activePointers.size === 0) {
        onState(false);
        el.classList.remove("active");
      }
    };

    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  bindHoldButton(btnLeft, (v) => {
    input.left = v;
  });
  bindHoldButton(btnRight, (v) => {
    input.right = v;
  });

  btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    input.jumpQueued = true;
    btnJump.classList.add("active");
  });
  const releaseJumpBtn = () => btnJump.classList.remove("active");
  btnJump.addEventListener("pointerup", releaseJumpBtn);
  btnJump.addEventListener("pointercancel", releaseJumpBtn);
  btnJump.addEventListener("pointerleave", releaseJumpBtn);
  btnJump.addEventListener("contextmenu", (e) => e.preventDefault());

  // Tapping directly on the canvas also triggers a jump (handy on mobile/tablets)
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button && e.button !== 0) return;
    input.jumpQueued = true;
  });

  // Physics Step
  function stepPhysics(dt) {
    // Handle queued jump
    if (input.jumpQueued) {
      input.jumpQueued = false;
      triggerJump();
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) {
      player.facing = moveDir;
    }

    // Horizontal motion
    if (player.grounded) {
      if (moveDir !== 0) {
        player.vx += moveDir * GROUND_ACCEL * dt;
        player.vx = clamp(player.vx, -MOVE_SPEED_GROUND, MOVE_SPEED_GROUND);
      } else {
        const frictionStep = GROUND_FRICTION * dt;
        if (Math.abs(player.vx) <= frictionStep) {
          player.vx = 0;
        } else {
          player.vx -= Math.sign(player.vx) * frictionStep;
        }
      }
    } else {
      if (moveDir !== 0) {
        player.vx += moveDir * AIR_ACCEL * dt;
        player.vx = clamp(player.vx, -MOVE_SPEED_GROUND * 1.15, MOVE_SPEED_GROUND * 1.15);
      }
    }

    player.x += player.vx * dt;

    // Vertical motion
    if (!player.grounded) {
      player.vy -= gravity * dt;
      player.y += player.vy * dt;
      player.airTime += dt;

      if (player.y > player.currentPeak) {
        player.currentPeak = player.y;
        player.peakX = player.x;
        player.peakY = player.y;
      }

      // Record trajectory trail point
      const lastPt = trail[trail.length - 1];
      if (!lastPt || Math.hypot(player.x - lastPt.x, player.y - lastPt.y) > 0.12) {
        trail.push({ x: player.x, y: Math.max(0, player.y) });
        if (trail.length > 260) trail.shift();
      }

      // Landing
      if (player.y <= 0) {
        const impactSpeed = Math.abs(player.vy);
        player.y = 0;
        player.vy = 0;
        player.grounded = true;
        player.lastHangTime = player.airTime;
        player.lastPeak = player.currentPeak;
        player.crouch = clamp(impactSpeed / 7.5, 0.18, 0.85);
        trail.push({ x: player.x, y: 0 });
        spawnDust(player.x, Math.min(14, Math.floor(5 + impactSpeed * 1.5)), clamp(impactSpeed / 4.5, 0.5, 1.8));
      }
    } else {
      player.idleTime += dt;
      if (Math.abs(player.vx) > 0.15) {
        player.walkPhase += Math.abs(player.vx) * dt * 3.1;
      }
    }

    // Recover crouch smoothly
    player.crouch = Math.max(0, player.crouch - dt * 3.2);

    // Update Earth comparison ghost
    if (ghost.active) {
      if (!ghost.grounded) {
        ghost.vy -= EARTH_G * dt;
        ghost.x += ghost.vx * dt;
        ghost.y += ghost.vy * dt;
        if (ghost.y <= 0) {
          ghost.y = 0;
          ghost.vy = 0;
          ghost.grounded = true;
          ghost.crouch = 0.45;
        }
      } else {
        ghost.crouch = Math.max(0, ghost.crouch - dt * 3.2);
        if (player.grounded) {
          ghost.landedTimer += dt;
          if (ghost.landedTimer > 1.2) {
            ghost.alpha = Math.max(0, ghost.alpha - dt * 1.1);
            if (ghost.alpha <= 0) ghost.active = false;
          }
        }
      }
    }

    // Update dust particles
    for (let i = dustParticles.length - 1; i >= 0; i--) {
      const p = dustParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        dustParticles.splice(i, 1);
        continue;
      }
      p.vy -= Math.min(gravity, 12) * 0.45 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
    }

    // Drift clouds gently
    for (const c of clouds) {
      c.x += c.speed * dt;
    }

    // Smooth camera follow
    const targetCamX = player.x;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewHeightM = (canvas.height / dpr) / camera.pxPerMeter;
    const followThreshold = viewHeightM * 0.34;
    const targetCamY = Math.max(0, player.y - followThreshold);

    const camEase = 1 - Math.exp(-8 * dt);
    camera.x = lerp(camera.x, targetCamX, camEase);
    camera.y = lerp(camera.y, targetCamY, camEase);

    // Update HUD telemetry
    statAltitudeEl.textContent = `${player.y.toFixed(2)} m`;
    const displayPeak = player.grounded ? player.lastPeak : player.currentPeak;
    statPeakEl.textContent = `${displayPeak.toFixed(2)} m`;
    const displayHang = player.grounded ? player.lastHangTime : player.airTime;
    statHangEl.textContent = `${displayHang.toFixed(2)} s`;
    statVelocityEl.textContent = `${player.vy >= 0 ? "+" : ""}${player.vy.toFixed(1)} m/s`;
  }

  // Coordinate conversion (world meters -> screen CSS pixels)
  function getGroundScreenY(width, height) {
    // Keep ground slightly higher on compact screens so feet stay clear of thumb buttons
    return width <= 860 ? height * 0.77 : height * 0.82;
  }

  function worldToScreen(wx, wy, width, height) {
    const groundScreenY = getGroundScreenY(width, height);
    const sx = width * 0.5 + (wx - camera.x) * camera.pxPerMeter;
    const sy = groundScreenY - (wy - camera.y) * camera.pxPerMeter;
    return { x: sx, y: sy };
  }

  // Rendering helpers
  function drawSky(width, height, timeSec) {
    // Deepen sky slightly as altitude rises
    const altFactor = clamp(camera.y / 28, 0, 1);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, activePlanet.skyTop);
    grad.addColorStop(clamp(0.55 + altFactor * 0.25, 0.55, 0.85), activePlanet.skyMid);
    grad.addColorStop(1, activePlanet.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Stars (brighter on low-atmosphere worlds or at very high altitude)
    const starAlpha = clamp(activePlanet.stars + altFactor * 0.45, 0, 1);
    if (starAlpha > 0.02) {
      ctx.save();
      for (const s of starField) {
        const px = ((s.u * width - camera.x * 3.5) % width + width) % width;
        const py = ((s.v * height * 0.82 + camera.y * 2.0) % (height * 0.85) + height * 0.85) % (height * 0.85);
        const twinkle = 0.65 + 0.35 * Math.sin(timeSec * 1.8 + s.twinkleOffset);
        ctx.fillStyle = `rgba(248, 250, 252, ${(starAlpha * twinkle * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Planet-specific sky features
    if (activePlanet.skyFeature === "earth") {
      // Earth glowing in the lunar sky
      const ex = width * 0.76 - camera.x * 1.2;
      const ey = height * 0.24 + camera.y * 2.2;
      const r = 34;
      const glow = ctx.createRadialGradient(ex, ey, r * 0.5, ex, ey, r * 2.2);
      glow.addColorStop(0, "rgba(96, 165, 250, 0.32)");
      glow.addColorStop(1, "rgba(96, 165, 250, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 2.2, 0, Math.PI * 2);
      ctx.fill();

      const earthGrad = ctx.createRadialGradient(ex - 10, ey - 10, 4, ex, ey, r);
      earthGrad.addColorStop(0, "#93c5fd");
      earthGrad.addColorStop(0.5, "#2563eb");
      earthGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();

      // Little green/white continent swirls
      ctx.fillStyle = "rgba(74, 222, 128, 0.55)";
      ctx.beginPath();
      ctx.ellipse(ex - 8, ey - 4, 11, 7, -0.4, 0, Math.PI * 2);
      ctx.ellipse(ex + 9, ey + 6, 8, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (activePlanet.skyFeature === "bigSun") {
      // Huge blazing sun on Mercury
      const sx = width * 0.72 - camera.x * 1.0;
      const sy = height * 0.28 + camera.y * 1.8;
      const glow = ctx.createRadialGradient(sx, sy, 20, sx, sy, 140);
      glow.addColorStop(0, "rgba(254, 249, 195, 0.95)");
      glow.addColorStop(0.3, "rgba(251, 191, 36, 0.45)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, 140, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(sx, sy, 36, 0, Math.PI * 2);
      ctx.fill();
    } else if (activePlanet.skyFeature === "rings") {
      // Saturn's sweeping rings across the sky
      ctx.save();
      ctx.translate(width * 0.5, height * 0.95 + camera.y * 6);
      ctx.rotate(-0.18);
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = `rgba(245, 222, 179, ${0.14 - i * 0.025})`;
        ctx.lineWidth = 14 - i * 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, width * (0.72 + i * 0.05), height * (0.48 + i * 0.04), 0, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }
      ctx.restore();
    } else if (activePlanet.skyFeature === "clouds") {
      // Soft parallax clouds on Earth
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      for (const c of clouds) {
        const wrappedX = ((c.x - camera.x * 0.35 + 60) % 120 + 120) % 120 - 60;
        const p = worldToScreen(camera.x + wrappedX, c.y, width, height);
        const s = c.scale * camera.pxPerMeter * 0.55;
        if (p.y > -100 && p.y < height + 100) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, s * 0.6, 0, Math.PI * 2);
          ctx.arc(p.x + s * 0.55, p.y - s * 0.15, s * 0.72, 0, Math.PI * 2);
          ctx.arc(p.x + s * 1.15, p.y, s * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawHeightRulerAndLandmarks(width, height) {
    if (!toggleRuler.checked) return;

    const ppm = camera.pxPerMeter;
    const minY = Math.max(0, Math.floor(camera.y - 1));
    const maxY = Math.ceil(camera.y + height / ppm + 2);

    ctx.save();

    const groundY = getGroundScreenY(width, height);
    // Landmark dashed lines across the sky
    for (const lm of LANDMARKS) {
      if (lm.h < minY || lm.h > maxY) continue;
      const p = worldToScreen(camera.x, lm.h, width, height);
      if (p.y < 24 || p.y > groundY - 14) continue;

      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(46, p.y);
      ctx.lineTo(width - 18, p.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(226, 232, 240, 0.62)";
      ctx.font = "500 11px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(lm.label, width - 22, p.y - 5);
    }

    // Left vertical meter ticks
    const step = maxY - minY > 18 ? 2 : 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillStyle = "rgba(226, 232, 240, 0.65)";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.textAlign = "left";

    for (let m = Math.ceil(minY / step) * step; m <= maxY; m += step) {
      const p = worldToScreen(camera.x, m, width, height);
      if (p.y < 14 || p.y > groundY + 2) continue;

      const isMajor = m % 5 === 0;
      const tickLen = isMajor ? 14 : 8;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(tickLen, p.y);
      ctx.stroke();

      if (m > 0 && (isMajor || step === 1)) {
        ctx.fillText(`${m}m`, tickLen + 5, p.y + 3.5);
      }
    }

    ctx.restore();
  }

  function drawGround(width, height) {
    const groundPos = worldToScreen(camera.x, 0, width, height);
    const groundY = groundPos.y;
    if (groundY > height + 40) return;

    const grad = ctx.createLinearGradient(0, groundY, 0, height);
    grad.addColorStop(0, activePlanet.groundTop);
    grad.addColorStop(0.28, activePlanet.groundDetail);
    grad.addColorStop(1, activePlanet.groundBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, groundY, width, height - groundY + 40);

    // Horizon top highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(0, groundY, width, 2);

    // Repeating surface details & horizontal distance markers every 5 meters
    const ppm = camera.pxPerMeter;
    const halfSpanM = width / (2 * ppm) + 3;
    const startM = Math.floor(camera.x - halfSpanM);
    const endM = Math.ceil(camera.x + halfSpanM);

    ctx.save();
    for (let m = startM; m <= endM; m++) {
      const p = worldToScreen(m, 0, width, height);
      const hash = Math.abs(Math.sin(m * 12.9898) * 43758.5453) % 1;

      if (activePlanet.surfaceStyle === "cratered" && hash > 0.45) {
        const rx = 10 + hash * 16;
        const ry = rx * 0.3;
        ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
        ctx.beginPath();
        ctx.ellipse(p.x, groundY + 14 + (hash * 38), rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (activePlanet.surfaceStyle === "rocky" && hash > 0.5) {
        const size = 4 + hash * 8;
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.beginPath();
        ctx.moveTo(p.x - size, groundY + 4);
        ctx.lineTo(p.x - size * 0.3, groundY - size * 0.55);
        ctx.lineTo(p.x + size * 0.7, groundY - size * 0.25);
        ctx.lineTo(p.x + size, groundY + 4);
        ctx.closePath();
        ctx.fill();
      } else if (activePlanet.surfaceStyle === "grass" && hash > 0.3) {
        ctx.strokeStyle = "rgba(22, 101, 52, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, groundY + 2);
        ctx.lineTo(p.x - 3, groundY - 6);
        ctx.moveTo(p.x + 2, groundY + 2);
        ctx.lineTo(p.x + 5, groundY - 5);
        ctx.stroke();
      } else if (activePlanet.surfaceStyle === "clouds") {
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.ellipse(p.x, groundY + 18 + hash * 30, 32 + hash * 28, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (activePlanet.surfaceStyle === "icy" && hash > 0.4) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
        ctx.beginPath();
        ctx.ellipse(p.x, groundY + 14 + hash * 25, 18, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distance markers every 5m
      if (m % 5 === 0) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        ctx.fillRect(p.x - 0.5, groundY + 2, 1, 8);
        ctx.font = "600 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${m}m`, p.x, groundY + 22);
      }
    }
    ctx.restore();
  }

  function drawTrailAndPeak(width, height) {
    if (!toggleTrail.checked) return;

    if (trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = activePlanet.accentColor || "#38bdf8";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      trail.forEach((pt, idx) => {
        const s = worldToScreen(pt.x, pt.y + 0.1, width, height);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (player.showPeakMarker && player.peakY > 0.08) {
      const p = worldToScreen(player.peakX, player.peakY + FIGURE_HEIGHT_M + 0.25, width, height);
      const label = `Peak: ${player.peakY.toFixed(2)} m`;
      ctx.save();
      ctx.font = "600 11px ui-monospace, monospace";
      const textW = ctx.measureText(label).width;
      const padX = 8;
      const boxW = textW + padX * 2;
      const boxH = 22;

      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.strokeStyle = activePlanet.accentColor || "#38bdf8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(p.x - boxW / 2, p.y - boxH / 2, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, p.x, p.y);
      ctx.restore();
    }
  }

  function drawDust(width, height) {
    if (dustParticles.length === 0) return;
    ctx.save();
    for (const p of dustParticles) {
      const s = worldToScreen(p.x, p.y, width, height);
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.65;
      ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStickfigure(entity, width, height, options) {
    const ppm = camera.pxPerMeter;
    const footPos = worldToScreen(entity.x, entity.y, width, height);
    const groundPos = worldToScreen(entity.x, 0, width, height);

    const hPx = FIGURE_HEIGHT_M * ppm;
    const headR = hPx * 0.105;
    const torsoLen = hPx * 0.34;
    const upperLeg = hPx * 0.23;
    const lowerLeg = hPx * 0.22;
    const upperArm = hPx * 0.18;
    const lowerArm = hPx * 0.17;

    const dir = entity.facing;
    const speedRatio = clamp(Math.abs(entity.vx) / MOVE_SPEED_GROUND, 0, 1);

    // Ground shadow (shrinks & fades with height)
    if (!options.isGhost) {
      const shadowScale = clamp(1 - entity.y / 8, 0.22, 1);
      const shadowAlpha = clamp(0.38 - entity.y / 14, 0.08, 0.38);
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(groundPos.x, groundPos.y + 2, hPx * 0.18 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Determine pose angles
    let hipDrop = entity.crouch * hPx * 0.13;
    let torsoLean = 0;
    let lThigh = 0.18, lShin = 0.05;
    let rThigh = -0.18, rShin = 0.05;
    let lUpperArm = -0.3, lForearm = -0.2;
    let rUpperArm = 0.3, rForearm = -0.2;

    if (!entity.grounded) {
      // Mid-air dynamic pose based on vertical velocity
      const vyNorm = clamp(entity.vy / 5.0, -1, 1);
      torsoLean = dir * (0.08 + speedRatio * 0.1);

      if (vyNorm > 0.2) {
        // Rising: energetic upward leap
        lThigh = dir * 0.65;
        lShin = -dir * 0.95;
        rThigh = -dir * 0.35;
        rShin = -dir * 0.35;
        lUpperArm = -2.35;
        lForearm = -0.35;
        rUpperArm = -1.95;
        rForearm = -0.25;
      } else if (vyNorm < -0.25) {
        // Falling: bracing legs down, arms out for balance
        lThigh = dir * 0.3;
        lShin = -dir * 0.2;
        rThigh = -dir * 0.25;
        rShin = -dir * 0.15;
        lUpperArm = -1.15;
        lForearm = -0.5;
        rUpperArm = 1.15;
        rForearm = 0.5;
      } else {
        // Apex: weightless float
        lThigh = dir * 0.42;
        lShin = -dir * 0.6;
        rThigh = -dir * 0.25;
        rShin = -dir * 0.45;
        lUpperArm = -1.65;
        lForearm = -0.4;
        rUpperArm = 1.55;
        rForearm = 0.35;
      }
    } else if (speedRatio > 0.05) {
      // Running / walking gait
      const phase = entity.walkPhase;
      const swing = 0.65 * speedRatio;
      torsoLean = dir * 0.18 * speedRatio;
      hipDrop += Math.abs(Math.sin(phase)) * hPx * 0.03 * speedRatio;

      lThigh = Math.sin(phase) * swing;
      lShin = -Math.max(0, -Math.cos(phase)) * 0.85 * speedRatio * dir;

      rThigh = Math.sin(phase + Math.PI) * swing;
      rShin = -Math.max(0, -Math.cos(phase + Math.PI)) * 0.85 * speedRatio * dir;

      lUpperArm = Math.sin(phase + Math.PI) * swing * 0.95;
      lForearm = dir * 0.55 * speedRatio;

      rUpperArm = Math.sin(phase) * swing * 0.95;
      rForearm = dir * 0.55 * speedRatio;
    } else {
      // Idle breathing
      const breath = Math.sin((entity.idleTime || 0) * 2.6) * 0.015;
      hipDrop += breath * hPx;
      lThigh = 0.15 + entity.crouch * 0.45;
      lShin = -entity.crouch * 0.85;
      rThigh = -0.15 - entity.crouch * 0.35;
      rShin = entity.crouch * 0.7;
      lUpperArm = -0.22 - entity.crouch * 0.4;
      lForearm = 0.1;
      rUpperArm = 0.22 + entity.crouch * 0.4;
      rForearm = -0.1;
    }

    // Joint positions
    const hipX = footPos.x;
    const hipY = footPos.y - (upperLeg + lowerLeg) * 0.96 + hipDrop;

    const shoulderX = hipX + Math.sin(torsoLean) * torsoLen;
    const shoulderY = hipY - Math.cos(torsoLean) * torsoLen;

    const headX = shoulderX + Math.sin(torsoLean) * (headR * 1.35);
    const headY = shoulderY - Math.cos(torsoLean) * (headR * 1.35);

    function limbEnd(x, y, len, angle) {
      return {
        x: x + Math.sin(angle) * len,
        y: y + Math.cos(angle) * len
      };
    }

    const lKnee = limbEnd(hipX, hipY, upperLeg, lThigh);
    const lFoot = limbEnd(lKnee.x, lKnee.y, lowerLeg, lThigh + lShin);

    const rKnee = limbEnd(hipX, hipY, upperLeg, rThigh);
    const rFoot = limbEnd(rKnee.x, rKnee.y, lowerLeg, rThigh + rShin);

    const lElbow = limbEnd(shoulderX, shoulderY, upperArm, lUpperArm);
    const lHand = limbEnd(lElbow.x, lElbow.y, lowerArm, lUpperArm + lForearm);

    const rElbow = limbEnd(shoulderX, shoulderY, upperArm, rUpperArm);
    const rHand = limbEnd(rElbow.x, rElbow.y, lowerArm, rUpperArm + rForearm);

    ctx.save();
    ctx.globalAlpha = options.alpha ?? 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const strokeColor = options.color;
    const lineW = clamp(hPx * 0.042, 3, 5.2);

    // Subtle dark outline for contrast on bright skies (like Earth)
    if (!options.isGhost) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 6;
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineW;

    // Back limbs slightly softer
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(rKnee.x, rKnee.y);
    ctx.lineTo(rFoot.x, rFoot.y);
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(rElbow.x, rElbow.y);
    ctx.lineTo(rHand.x, rHand.y);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    // Front limbs
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(lKnee.x, lKnee.y);
    ctx.lineTo(lFoot.x, lFoot.y);
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(lElbow.x, lElbow.y);
    ctx.lineTo(lHand.x, lHand.y);
    ctx.stroke();

    // Head
    ctx.fillStyle = options.isGhost ? "rgba(56, 189, 248, 0.25)" : strokeColor;
    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ghost label
    if (options.isGhost) {
      ctx.shadowBlur = 0;
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillStyle = "#7dd3fc";
      ctx.textAlign = "center";
      ctx.fillText("Earth (1g)", headX, headY - headR - 7);
    }

    ctx.restore();
  }

  function render(timeMs) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const timeSec = timeMs * 0.001;

    drawSky(width, height, timeSec);
    drawHeightRulerAndLandmarks(width, height);
    drawGround(width, height);
    drawTrailAndPeak(width, height);
    drawDust(width, height);

    if (ghost.active && toggleGhost.checked) {
      drawStickfigure(ghost, width, height, {
        color: "#38bdf8",
        alpha: ghost.alpha,
        isGhost: true
      });
    }

    drawStickfigure(player, width, height, {
      color: activePlanet.figureColor || "#f8fafc",
      alpha: 1,
      isGhost: false
    });
  }

  // Main Animation Loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05); // clamp dt for tab switches
    lastTime = now;

    stepPhysics(dt);
    render(now);
    requestAnimationFrame(loop);
  }

  // Initialize
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 120));
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resizeCanvas).observe(canvas.parentElement);
  }
  buildPresetButtons();
  resizeCanvas();
  updateUI();
  requestAnimationFrame(loop);
})();
