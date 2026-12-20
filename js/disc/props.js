/**
 * Rich, Multi-Part Handcrafted 3D Diorama Props & Sky Scenery for each Curated World.
 * Inspired by Super Meat Boy 3D, Teeto, A Short Hike, and Super Mario Galaxy.
 *
 * Every prop is placed in normalized disc space (radius = 1, surfaceY = THICKNESS_RATIO / 2)
 * with a clean spawn zone kept clear around angle ~0, r = 0.70..0.95.
 */
import * as THREE from "three";
import { THICKNESS_RATIO } from "./physics.js?v=4";
import { makeToonMat } from "./textures.js?v=4";

function makeMesh(geo, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color, ...opts.matExtra })
    : makeToonMat({ color, ...opts.matExtra });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = opts.castShadow !== false;
  m.receiveShadow = opts.receiveShadow !== false;
  return m;
}

/**
 * Builds rich world-specific 3D diorama props on the disc surface AND matching sky scenery.
 * Returns { animated: Array<(timeSec, dt) => void> } so main.js can animate spinning fans,
 * sawblades, floating rings, lighthouse beacons, and drifting clouds.
 */
export function buildWorldDiorama(theme, propsGroup, skyFeatureGroup) {
  disposeGroup(propsGroup);
  disposeGroup(skyFeatureGroup);

  const animated = [];
  const surfaceY = THICKNESS_RATIO * 0.5;

  if (theme.id === "emerald-isle") {
    buildEmeraldIsle(propsGroup, skyFeatureGroup, surfaceY, animated);
  } else if (theme.id === "foundry-core") {
    buildFoundryCore(propsGroup, skyFeatureGroup, surfaceY, animated);
  } else if (theme.id === "pastel-toybox") {
    buildPastelToybox(propsGroup, skyFeatureGroup, surfaceY, animated);
  } else if (theme.id === "sunstone-oasis") {
    buildSunstoneOasis(propsGroup, skyFeatureGroup, surfaceY, animated);
  } else {
    buildAstralGlacier(propsGroup, skyFeatureGroup, surfaceY, animated);
  }

  return { animated };
}

export function disposeGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children[group.children.length - 1];
    group.remove(obj);
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }
}

/* =========================================================
   1. EMERALD ISLE (Sunlit Sky Diorama — Teeto / A Short Hike)
   ========================================================= */
function buildEmeraldIsle(propsGroup, skyGroup, y0, animated) {
  // Centerpiece: Cozy Red & White Lighthouse on a Rocky Pond Islet!
  const lh = new THREE.Group();
  lh.position.set(0, y0, 0);

  const islet = makeMesh(new THREE.CylinderGeometry(0.068, 0.082, 0.022, 10), 0x94a3b8);
  islet.position.y = 0.011;
  lh.add(islet);

  const base1 = makeMesh(new THREE.CylinderGeometry(0.032, 0.044, 0.06, 12), 0xffffff);
  base1.position.y = 0.05;
  const stripe1 = makeMesh(new THREE.CylinderGeometry(0.027, 0.032, 0.038, 12), 0xef4444);
  stripe1.position.y = 0.098;
  const base2 = makeMesh(new THREE.CylinderGeometry(0.023, 0.027, 0.036, 12), 0xffffff);
  base2.position.y = 0.135;
  const deck = makeMesh(new THREE.CylinderGeometry(0.031, 0.027, 0.01, 12), 0x334155);
  deck.position.y = 0.156;
  const lampGlass = makeMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.028, 12), 0xfef08a, { basic: true, castShadow: false });
  lampGlass.position.y = 0.175;
  const roof = makeMesh(new THREE.ConeGeometry(0.03, 0.036, 12), 0xef4444);
  roof.position.y = 0.206;
  lh.add(base1, stripe1, base2, deck, lampGlass, roof);

  // Subtle spinning golden light beams from lighthouse lantern!
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 0.175;
  const beamGeo = new THREE.ConeGeometry(0.03, 0.18, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(0.1, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const b1 = new THREE.Mesh(beamGeo, beamMat);
  const b2 = new THREE.Mesh(beamGeo, beamMat);
  b2.rotation.y = Math.PI;
  beamGroup.add(b1, b2);
  lh.add(beamGroup);
  animated.push((t) => {
    beamGroup.rotation.y = t * 1.1;
  });
  propsGroup.add(lh);

  // 2 Cozy Miniature Cottages with pitched roofs, glowing windows & chimneys!
  [
    { r: 0.36, a: 1.15, rot: 2.4, roofCol: 0xf97316 },
    { r: 0.42, a: 4.15, rot: -0.7, roofCol: 0xef4444 }
  ].forEach(({ r, a, rot, roofCol }) => {
    const house = new THREE.Group();
    house.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    house.rotation.y = rot;

    const walls = makeMesh(new THREE.BoxGeometry(0.068, 0.048, 0.054), 0xfef3c7);
    walls.position.y = 0.024;
    const roofMesh = makeMesh(new THREE.ConeGeometry(0.056, 0.042, 4), roofCol);
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.position.y = 0.068;
    const chimney = makeMesh(new THREE.BoxGeometry(0.013, 0.032, 0.013), 0x9a3412);
    chimney.position.set(0.018, 0.072, -0.01);
    const door = makeMesh(new THREE.BoxGeometry(0.016, 0.026, 0.004), 0x92400e);
    door.position.set(0, 0.013, 0.028);
    const win1 = makeMesh(new THREE.BoxGeometry(0.012, 0.012, 0.004), 0xfef08a, { basic: true, castShadow: false });
    win1.position.set(-0.018, 0.026, 0.028);
    const win2 = makeMesh(new THREE.BoxGeometry(0.012, 0.012, 0.004), 0xfef08a, { basic: true, castShadow: false });
    win2.position.set(0.018, 0.026, 0.028);

    house.add(walls, roofMesh, chimney, door, win1, win2);
    propsGroup.add(house);
  });

  // Lush Multi-Tree Stylized Groves (full, clustered, lively — never sparse sticks!)
  const groves = [
    { r: 0.44, a: 0.55, s: 1.05 },
    { r: 0.64, a: 1.75, s: 1.15 },
    { r: 0.52, a: 2.55, s: 0.95 },
    { r: 0.72, a: 3.35, s: 1.0 },
    { r: 0.66, a: 4.85, s: 1.1 },
    { r: 0.44, a: 5.5, s: 0.9 },
    { r: 0.78, a: 2.15, s: 0.85 },
    { r: 0.79, a: 5.2, s: 0.9 }
  ];
  groves.forEach(({ r, a, s }, idx) => {
    const grove = new THREE.Group();
    grove.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    grove.scale.setScalar(s);

    // Main lush layered canopy tree
    grove.add(makeLushTree(0, 0, 1.0, idx % 2 === 0 ? 0x22c55e : 0x16a34a, 0x86efac));
    // Companion smaller tree beside it
    grove.add(makeLushTree(0.055, 0.028, 0.72, 0x4ade80, 0xbbf7d0));
    // Cute berry bush + mossy rock at base
    const bush = makeMesh(new THREE.IcosahedronGeometry(0.022, 1), 0x15803d);
    bush.position.set(-0.036, 0.015, 0.025);
    const rock = makeMesh(new THREE.DodecahedronGeometry(0.018, 0), 0x94a3b8);
    rock.scale.set(1.2, 0.75, 1.0);
    rock.position.set(0.025, 0.01, -0.032);
    grove.add(bush, rock);

    propsGroup.add(grove);
  });

  // Stone Garden Archway straddling the West path!
  propsGroup.add(makeArchway(0.56, Math.PI, y0, 0xe2e8f0, 0x94a3b8, 1.0));

  // Cozy Wooden Cliffside Lantern Posts & Boulders at scenic rim overlooks
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.52;
    const post = new THREE.Group();
    post.position.set(Math.cos(a) * 0.9, y0, Math.sin(a) * 0.9);
    post.rotation.y = -a;

    const pole = makeMesh(new THREE.CylinderGeometry(0.005, 0.007, 0.075, 7), 0x78350f);
    pole.position.y = 0.037;
    const arm = makeMesh(new THREE.BoxGeometry(0.026, 0.006, 0.006), 0x78350f);
    arm.position.set(-0.012, 0.072, 0);
    const lantern = makeMesh(new THREE.OctahedronGeometry(0.011, 0), 0xfef08a, { basic: true, castShadow: false });
    lantern.position.set(-0.022, 0.06, 0);
    const cliffRock = makeMesh(new THREE.DodecahedronGeometry(0.028, 0), 0x94a3b8);
    cliffRock.scale.set(1.1, 0.65, 1.3);
    cliffRock.position.set(0.016, 0.012, 0.022);
    post.add(pole, arm, lantern, cliffRock);
    propsGroup.add(post);
  }

  // Fluffy Multi-Puff Cartoon Sky Clouds drifting around the island!
  const cloudRing = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const dist = 145 + (i % 2) * 35;
    const c = makeCartoonCloud(0xffffff);
    c.position.set(Math.cos(a) * dist, 42 + (i % 3) * 18, Math.sin(a) * dist);
    c.rotation.y = -a;
    c.scale.setScalar(0.85 + (i % 3) * 0.25);
    cloudRing.add(c);
  }
  skyGroup.add(cloudRing);
  animated.push((t) => {
    cloudRing.rotation.y = t * 0.025;
  });
}

function makeLushTree(x, z, scale, mainCol, topCol) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const trunk = makeMesh(new THREE.CylinderGeometry(0.009, 0.015, 0.052, 8), 0x92400e);
  trunk.position.y = 0.026;
  const c1 = makeMesh(new THREE.IcosahedronGeometry(0.036, 1), mainCol);
  c1.position.set(0, 0.068, 0);
  const c2 = makeMesh(new THREE.IcosahedronGeometry(0.028, 1), mainCol);
  c2.position.set(-0.02, 0.058, 0.012);
  const c3 = makeMesh(new THREE.IcosahedronGeometry(0.026, 1), topCol);
  c3.position.set(0.018, 0.084, -0.008);
  g.add(trunk, c1, c2, c3);
  return g;
}

/* =========================================================
   2. FOUNDRY CORE (Super Meat Boy 3D Sawblade Industrial Vibe!)
   ========================================================= */
function buildFoundryCore(propsGroup, skyGroup, y0, animated) {
  // Centerpiece: Chunky Glowing Industrial Furnace Tower + Spinning Turbine!
  const tower = new THREE.Group();
  tower.position.set(0, y0, 0);

  const plinth = makeMesh(new THREE.CylinderGeometry(0.088, 0.1, 0.028, 8), 0x27272a);
  plinth.position.y = 0.014;
  const body = makeMesh(new THREE.CylinderGeometry(0.055, 0.068, 0.095, 8), 0x3f3f46);
  body.position.y = 0.072;
  const lavaBand = makeMesh(new THREE.CylinderGeometry(0.061, 0.061, 0.026, 8), 0xf97316, { basic: true, castShadow: false });
  lavaBand.position.y = 0.064;
  const cap = makeMesh(new THREE.CylinderGeometry(0.066, 0.056, 0.024, 8), 0x18181b);
  cap.position.y = 0.128;

  // Dual chunky smokestacks
  [-0.032, 0.032].forEach((ox) => {
    const pipe = makeMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.065, 8), 0x52525b);
    pipe.position.set(ox, 0.165, 0);
    const lip = makeMesh(new THREE.TorusGeometry(0.015, 0.004, 6, 12), 0x18181b);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(ox, 0.197, 0);
    tower.add(pipe, lip);
  });

  // Spinning turbine rotor on front
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.145, 0);
  for (let i = 0; i < 4; i++) {
    const blade = makeMesh(new THREE.BoxGeometry(0.085, 0.007, 0.018), 0xfb7185);
    blade.rotation.y = (i * Math.PI) / 4;
    rotor.add(blade);
  }
  tower.add(plinth, body, lavaBand, cap, rotor);
  animated.push((t) => {
    rotor.rotation.y = t * 3.5;
  });
  propsGroup.add(tower);

  // 4 Spinning Cartoon Sawblade Pedestals (pure Super Meat Boy 3D!)
  [0.85, 2.35, 3.85, 5.25].forEach((a, idx) => {
    const r = idx % 2 === 0 ? 0.56 : 0.74;
    const ped = new THREE.Group();
    ped.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    ped.rotation.y = -a + Math.PI / 2;

    const mount = makeMesh(new THREE.BoxGeometry(0.065, 0.034, 0.044), 0x27272a);
    mount.position.y = 0.017;
    const sawGroup = new THREE.Group();
    sawGroup.position.set(0, 0.056, 0);

    const disc = makeMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.008, 16), 0xe2e8f0);
    disc.rotation.x = Math.PI / 2;
    const hub = makeMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 12), 0xef4444);
    hub.rotation.x = Math.PI / 2;
    sawGroup.add(disc, hub);

    // Saw teeth around perimeter
    for (let k = 0; k < 10; k++) {
      const ta = (k * Math.PI * 2) / 10;
      const tooth = makeMesh(new THREE.ConeGeometry(0.01, 0.02, 4), 0xf8fafc);
      tooth.position.set(Math.cos(ta) * 0.052, Math.sin(ta) * 0.052, 0);
      tooth.rotation.z = ta - Math.PI / 2;
      sawGroup.add(tooth);
    }

    ped.add(mount, sawGroup);
    animated.push((t) => {
      sawGroup.rotation.z = t * (idx % 2 === 0 ? 4.8 : -4.8);
    });
    propsGroup.add(ped);
  });

  // 3 Riveted Industrial Girder Arches
  [Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
    propsGroup.add(makeArchway(0.45, a, y0, 0x52525b, 0xf97316, 1.05));
  });

  // Basalt Rock Formations & Glowing Lava Crystal Clusters
  [
    { r: 0.34, a: 1.75 },
    { r: 0.68, a: 1.35 },
    { r: 0.62, a: 2.95 },
    { r: 0.78, a: 4.55 },
    { r: 0.42, a: 5.7 }
  ].forEach(({ r, a }) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    const rock = makeMesh(new THREE.DodecahedronGeometry(0.036, 0), 0x27272a);
    rock.scale.set(1.2, 0.85, 1.0);
    rock.position.y = 0.02;
    const shard = makeMesh(new THREE.OctahedronGeometry(0.022, 0), 0xf97316, { basic: true, castShadow: false });
    shard.scale.set(0.6, 1.7, 0.6);
    shard.position.set(0.02, 0.032, 0.01);
    shard.rotation.z = -0.25;
    g.add(rock, shard);
    propsGroup.add(g);
  });

  // Glowing distant floating embers & volcanic red moon in sky
  const moon = makeMesh(new THREE.SphereGeometry(68, 20, 16), 0xf97316, { basic: true, castShadow: false });
  moon.position.set(-220, 170, -340);
  skyGroup.add(moon);
}

/* =========================================================
   3. PASTEL TOYBOX (Teeto / Fall Guys Playful Candy World!)
   ========================================================= */
function buildPastelToybox(propsGroup, skyGroup, y0, animated) {
  // Centerpiece: Striped Candy Spire + Spinning Floating Golden Star!
  const spire = new THREE.Group();
  spire.position.set(0, y0, 0);

  const tier1 = makeMesh(new THREE.CylinderGeometry(0.075, 0.085, 0.03, 16), 0xf472b6);
  tier1.position.y = 0.015;
  const tier2 = makeMesh(new THREE.CylinderGeometry(0.052, 0.06, 0.036, 16), 0xfef08a);
  tier2.position.y = 0.048;
  const tier3 = makeMesh(new THREE.CylinderGeometry(0.032, 0.038, 0.045, 16), 0x67e8f9);
  tier3.position.y = 0.088;

  const star = makeMesh(new THREE.OctahedronGeometry(0.042, 0), 0xfacc15);
  star.position.y = 0.165;
  const ring = makeMesh(new THREE.TorusGeometry(0.058, 0.007, 8, 24), 0xffffff);
  ring.position.y = 0.165;
  ring.rotation.x = 0.6;
  spire.add(tier1, tier2, tier3, star, ring);

  animated.push((t) => {
    star.rotation.y = t * 1.8;
    star.position.y = 0.165 + Math.sin(t * 2.6) * 0.012;
    ring.rotation.y = -t * 1.2;
    ring.rotation.z = t * 0.7;
  });
  propsGroup.add(spire);

  // 5 Oversized Playful Spotted Toadstools!
  const shrooms = [
    { r: 0.44, a: 0.7, capCol: 0xf472b6, s: 1.15 },
    { r: 0.65, a: 1.85, capCol: 0x38bdf8, s: 1.05 },
    { r: 0.5, a: 2.8, capCol: 0xfbbf24, s: 1.2 },
    { r: 0.72, a: 3.9, capCol: 0xa78bfa, s: 1.0 },
    { r: 0.55, a: 5.05, capCol: 0xfb7185, s: 1.1 }
  ];
  shrooms.forEach(({ r, a, capCol, s }) => {
    const sh = new THREE.Group();
    sh.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    sh.scale.setScalar(s);

    const stem = makeMesh(new THREE.CylinderGeometry(0.016, 0.024, 0.062, 12), 0xfef3c7);
    stem.position.y = 0.031;
    const cap = makeMesh(
      new THREE.SphereGeometry(0.048, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capCol
    );
    cap.position.y = 0.056;
    sh.add(stem, cap);

    // Cute cream polka-dots on mushroom cap
    for (let d = 0; d < 5; d++) {
      const da = (d * Math.PI * 2) / 5;
      const dot = makeMesh(new THREE.SphereGeometry(0.01, 8, 8), 0xffffff);
      dot.position.set(Math.cos(da) * 0.035, 0.075, Math.sin(da) * 0.035);
      sh.add(dot);
    }
    propsGroup.add(sh);
  });

  // 3 Bouncy Pastel Toy Arches!
  propsGroup.add(makeArchway(0.54, Math.PI * 0.5, y0, 0xf472b6, 0xfef08a, 1.05));
  propsGroup.add(makeArchway(0.54, Math.PI, y0, 0x38bdf8, 0xfef08a, 1.05));
  propsGroup.add(makeArchway(0.54, Math.PI * 1.5, y0, 0xa78bfa, 0xfef08a, 1.05));

  // Stacked Pastel Toy Blocks & Candy Spheres
  [
    { r: 0.36, a: 2.2 },
    { r: 0.74, a: 1.2 },
    { r: 0.76, a: 4.5 },
    { r: 0.38, a: 5.65 }
  ].forEach(({ r, a }, i) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    const cols = [0x67e8f9, 0xf9a8d4, 0xfde047, 0xc4b5fd];
    const b1 = makeMesh(new THREE.BoxGeometry(0.046, 0.046, 0.046), cols[i % 4]);
    b1.position.y = 0.023;
    b1.rotation.y = 0.35;
    const b2 = makeMesh(new THREE.BoxGeometry(0.032, 0.032, 0.032), cols[(i + 1) % 4]);
    b2.position.set(0.005, 0.062, 0);
    b2.rotation.y = -0.45;
    const orb = makeMesh(new THREE.SphereGeometry(0.02, 12, 12), cols[(i + 2) % 4]);
    orb.position.set(-0.038, 0.02, 0.015);
    g.add(b1, b2, orb);
    propsGroup.add(g);
  });

  // Pastel Cotton-Candy Sky Clouds!
  const cloudRing = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const c = makeCartoonCloud(i % 2 === 0 ? 0xfce7f3 : 0xe0f2fe);
    c.position.set(Math.cos(a) * 155, 45 + (i % 3) * 20, Math.sin(a) * 155);
    c.rotation.y = -a;
    cloudRing.add(c);
  }
  skyGroup.add(cloudRing);
  animated.push((t) => {
    cloudRing.rotation.y = -t * 0.03;
  });
}

/* =========================================================
   4. SUNSTONE OASIS (Golden Canyon Ruins & Palms)
   ========================================================= */
function buildSunstoneOasis(propsGroup, skyGroup, y0, animated) {
  // Centerpiece: Ancient Golden Sunstone Obelisk + Floating Spinning Halo!
  const ob = new THREE.Group();
  ob.position.set(0, y0, 0);

  const ped = makeMesh(new THREE.BoxGeometry(0.088, 0.024, 0.088), 0xd97706);
  ped.position.y = 0.012;
  const shaft = makeMesh(new THREE.CylinderGeometry(0.02, 0.036, 0.16, 4), 0xfde68a);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 0.104;
  const tip = makeMesh(new THREE.ConeGeometry(0.02, 0.036, 4), 0xf59e0b);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 0.202;

  const halo = makeMesh(new THREE.TorusGeometry(0.056, 0.006, 8, 28), 0x2dd4bf, { basic: true, castShadow: false });
  halo.position.y = 0.145;
  halo.rotation.x = 0.9;
  ob.add(ped, shaft, tip, halo);
  animated.push((t) => {
    halo.rotation.y = t * 1.4;
    halo.rotation.z = Math.sin(t) * 0.4;
  });
  propsGroup.add(ob);

  // 4 Stylized Oasis Palm Trees!
  [
    { r: 0.25, a: 0.9 },
    { r: 0.26, a: 2.6 },
    { r: 0.25, a: 4.2 },
    { r: 0.62, a: 1.9 }
  ].forEach(({ r, a }) => {
    const palm = new THREE.Group();
    palm.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    palm.rotation.y = a;

    // Curved 3-segment trunk
    for (let k = 0; k < 3; k++) {
      const seg = makeMesh(new THREE.CylinderGeometry(0.008 - k * 0.001, 0.011 - k * 0.001, 0.032, 7), 0x92400e);
      seg.position.set(k * 0.006, 0.016 + k * 0.028, 0);
      seg.rotation.z = -0.14 * (k + 1);
      palm.add(seg);
    }
    // Lush palm fronds radiating from crown
    const crown = new THREE.Group();
    crown.position.set(0.02, 0.095, 0);
    for (let f = 0; f < 6; f++) {
      const frond = makeMesh(new THREE.ConeGeometry(0.014, 0.068, 4), f % 2 === 0 ? 0x22c55e : 0x16a34a);
      frond.scale.set(1.0, 1.0, 0.35);
      const pivot = new THREE.Group();
      pivot.rotation.y = (f * Math.PI * 2) / 6;
      frond.rotation.z = -1.18;
      frond.position.set(0.032, -0.006, 0);
      pivot.add(frond);
      crown.add(pivot);
    }
    palm.add(crown);
    propsGroup.add(palm);
  });

  // Ancient Sandstone Colonnade Arches
  [Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
    propsGroup.add(makeArchway(0.48, a, y0, 0xfde68a, 0xd97706, 1.0));
  });

  // Layered Canyon Mesas & Stylized Saguaro Cacti
  [
    { r: 0.68, a: 1.15, cactus: true },
    { r: 0.72, a: 2.55, cactus: false },
    { r: 0.66, a: 3.75, cactus: true },
    { r: 0.75, a: 5.1, cactus: false },
    { r: 0.45, a: 5.65, cactus: true }
  ].forEach(({ r, a, cactus }) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    const mesa = makeMesh(new THREE.CylinderGeometry(0.036, 0.056, 0.052, 7), 0xc2410c);
    mesa.position.y = 0.026;
    const cap = makeMesh(new THREE.CylinderGeometry(0.03, 0.038, 0.02, 7), 0xf59e0b);
    cap.position.y = 0.06;
    g.add(mesa, cap);

    if (cactus) {
      const cBody = makeMesh(new THREE.CapsuleGeometry(0.011, 0.042, 5, 8), 0x15803d);
      cBody.position.set(0.064, 0.03, 0.015);
      const cArm = makeMesh(new THREE.CapsuleGeometry(0.008, 0.018, 4, 8), 0x15803d);
      cArm.position.set(0.08, 0.038, 0.015);
      cArm.rotation.z = -0.6;
      g.add(cBody, cArm);
    }
    propsGroup.add(g);
  });

  // Twin Warm Desert Moons in the sky
  const m1 = makeMesh(new THREE.SphereGeometry(42, 18, 16), 0xfef3c7, { basic: true, castShadow: false });
  m1.position.set(-220, 195, -340);
  const m2 = makeMesh(new THREE.SphereGeometry(22, 16, 14), 0xfde68a, { basic: true, castShadow: false });
  m2.position.set(-145, 235, -370);
  skyGroup.add(m1, m2);
}

/* =========================================================
   5. ASTRAL GLACIER (Low-G Starlight Observatory & Crystals)
   ========================================================= */
function buildAstralGlacier(propsGroup, skyGroup, y0, animated) {
  // Centerpiece: Luminous Crystal Observatory Spire + Orbiting Astrolabe Rings!
  const spire = new THREE.Group();
  spire.position.set(0, y0, 0);

  const base = makeMesh(new THREE.CylinderGeometry(0.075, 0.09, 0.026, 6), 0x1e3a8a);
  base.position.y = 0.013;
  const crystal = makeMesh(new THREE.OctahedronGeometry(0.045, 0), 0x67e8f9);
  crystal.scale.set(0.75, 2.2, 0.75);
  crystal.position.y = 0.11;

  const ring1 = makeMesh(new THREE.TorusGeometry(0.076, 0.005, 8, 32), 0xa78bfa, { basic: true, castShadow: false });
  ring1.position.y = 0.125;
  const ring2 = makeMesh(new THREE.TorusGeometry(0.058, 0.004, 8, 28), 0x67e8f9, { basic: true, castShadow: false });
  ring2.position.y = 0.125;
  ring2.rotation.x = Math.PI / 3;
  spire.add(base, crystal, ring1, ring2);

  animated.push((t) => {
    crystal.rotation.y = t * 0.5;
    ring1.rotation.x = t * 0.9;
    ring1.rotation.y = t * 0.6;
    ring2.rotation.y = -t * 1.1;
    ring2.rotation.z = t * 0.7;
  });
  propsGroup.add(spire);

  // Cozy Glowing Alpine Cabin!
  const cabin = new THREE.Group();
  cabin.position.set(Math.cos(1.2) * 0.4, y0, Math.sin(1.2) * 0.4);
  cabin.rotation.y = 2.5;
  const logs = makeMesh(new THREE.BoxGeometry(0.07, 0.044, 0.056), 0x78350f);
  logs.position.y = 0.022;
  const snowRoof = makeMesh(new THREE.ConeGeometry(0.06, 0.044, 4), 0xf8fafc);
  snowRoof.rotation.y = Math.PI / 4;
  snowRoof.position.y = 0.066;
  const glowWin = makeMesh(new THREE.BoxGeometry(0.024, 0.016, 0.005), 0xfef08a, { basic: true, castShadow: false });
  glowWin.position.set(0, 0.024, 0.029);
  cabin.add(logs, snowRoof, glowWin);
  propsGroup.add(cabin);

  // Giant Faceted Ice & Violet Crystal Clusters!
  [
    { r: 0.48, a: 2.35, s: 1.15 },
    { r: 0.66, a: 3.45, s: 1.05 },
    { r: 0.55, a: 4.6, s: 1.2 },
    { r: 0.75, a: 1.75, s: 0.95 },
    { r: 0.74, a: 5.35, s: 1.0 }
  ].forEach(({ r, a, s }, i) => {
    const cg = new THREE.Group();
    cg.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    cg.scale.setScalar(s);

    const c1 = makeMesh(new THREE.OctahedronGeometry(0.032, 0), i % 2 === 0 ? 0x38bdf8 : 0xa78bfa);
    c1.scale.set(0.65, 2.1, 0.65);
    c1.position.y = 0.052;
    c1.rotation.z = 0.16;

    const c2 = makeMesh(new THREE.OctahedronGeometry(0.024, 0), 0xbae6fd);
    c2.scale.set(0.65, 1.7, 0.65);
    c2.position.set(0.026, 0.034, 0.012);
    c2.rotation.z = -0.34;

    const c3 = makeMesh(new THREE.OctahedronGeometry(0.018, 0), 0xc4b5fd);
    c3.scale.set(0.7, 1.4, 0.7);
    c3.position.set(-0.022, 0.024, -0.015);
    c3.rotation.x = 0.28;
    cg.add(c1, c2, c3);
    propsGroup.add(cg);
  });

  // Snow-Laden Alpine Pine Groves!
  [
    { r: 0.42, a: 0.55 },
    { r: 0.6, a: 2.85 },
    { r: 0.68, a: 4.1 },
    { r: 0.44, a: 5.6 }
  ].forEach(({ r, a }) => {
    const grove = new THREE.Group();
    grove.position.set(Math.cos(a) * r, y0, Math.sin(a) * r);
    grove.add(makeSnowPine(0, 0, 1.0));
    grove.add(makeSnowPine(0.048, 0.025, 0.75));
    propsGroup.add(grove);
  });

  // Glowing Aurora Arc in the Cosmos!
  const aurora = new THREE.Mesh(
    new THREE.TorusGeometry(240, 14, 10, 64, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    })
  );
  aurora.position.set(0, 140, -240);
  aurora.rotation.x = 0.55;
  aurora.rotation.z = 0.3;
  skyGroup.add(aurora);
}

function makeSnowPine(x, z, s) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  const trunk = makeMesh(new THREE.CylinderGeometry(0.008, 0.011, 0.03, 7), 0x78350f);
  trunk.position.y = 0.015;
  const tier1 = makeMesh(new THREE.ConeGeometry(0.036, 0.052, 8), 0x0f766e);
  tier1.position.y = 0.05;
  const tier2 = makeMesh(new THREE.ConeGeometry(0.028, 0.046, 8), 0x14b8a6);
  tier2.position.y = 0.082;
  const snowCap = makeMesh(new THREE.ConeGeometry(0.02, 0.032, 8), 0xf8fafc);
  snowCap.position.y = 0.106;
  g.add(trunk, tier1, tier2, snowCap);
  return g;
}

/* =========================================================
   Shared Architectural & Cloud Helpers
   ========================================================= */
function makeArchway(r, angle, y0, pillarCol, accentCol, scale = 1.0) {
  const arch = new THREE.Group();
  arch.position.set(Math.cos(angle) * r, y0, Math.sin(angle) * r);
  arch.rotation.y = -angle;
  arch.scale.setScalar(scale);

  const pL = makeMesh(new THREE.BoxGeometry(0.024, 0.095, 0.024), pillarCol);
  pL.position.set(0, 0.0475, -0.055);
  const pR = makeMesh(new THREE.BoxGeometry(0.024, 0.095, 0.024), pillarCol);
  pR.position.set(0, 0.0475, 0.055);
  const lintel = makeMesh(new THREE.BoxGeometry(0.03, 0.024, 0.145), accentCol);
  lintel.position.set(0, 0.102, 0);
  arch.add(pL, pR, lintel);
  return arch;
}

function makeCartoonCloud(color) {
  const g = new THREE.Group();
  const puffs = [
    [0, 0, 0, 14],
    [-13, -3, 2, 10],
    [13, -2, -1, 11],
    [4, 7, 1, 9],
    [-5, 6, -2, 8]
  ];
  puffs.forEach(([x, y, z, r]) => {
    const m = makeMesh(new THREE.SphereGeometry(r, 12, 10), color, { castShadow: false, receiveShadow: false });
    m.position.set(x, y, z);
    g.add(m);
  });
  return g;
}
