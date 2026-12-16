/**
 * Floor 042 (Solglass) — Grand Open-World 3D Architecture (~280m x 340m Seamless World) (MIT)
 * Connects: Solglass Amber-Dome Plaza, 8-Tier Golden Mirror-Paddy Valley, NW Silica Ravine,
 * Expanded Ducknight Sunwarm Homestead, Ø76m Great Emberglass Basin + Moon-Island Arched Bridge,
 * East Artisan Avenue + 92m Steel Cantilever Overlook, and North Solar Shaft + Ø70m Boss Rotunda.
 */

import * as THREE from 'three';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { buildGoldenPaddiesAndFoliage } from './paddies-and-foliage.js';

export const WORLD_CONFIG = {
  plazaRadius: 38,
  sundialPos: new THREE.Vector3(0, 0.08, 0),
  kilnForgePos: new THREE.Vector3(17.0, 0.05, -11.5),
  homesteadCenter: new THREE.Vector3(-30.1, 0.12, 48.2),
  cookingPotPos: new THREE.Vector3(-22.5, 0.1, 49.5),
  benchPos: new THREE.Vector3(-6.5, 0.12, 56.5),
  duckBuddyPos: new THREE.Vector3(-25.0, 0.1, 46.0),
  teaPavilionPos: new THREE.Vector3(-78, 0, 12),
  bellOverlookPos: new THREE.Vector3(122.0, 1.4, 0),
  basinCenter: new THREE.Vector3(8, -1.0, 96),
  basinRadius: 38,
  islandRadius: 10.5,
  pierPos: new THREE.Vector3(8, 0.2, 62.5),
  moonPierPos: new THREE.Vector3(8, 0.45, 105.0),
  gateZ: -68,
  arenaCenter: new THREE.Vector3(0, 0, -142),
  arenaRadius: 35,
  prismTarget: new THREE.Vector3(0, 15.5, -67.5),
};

export function getGroundHeight(x, z) {
  // North Boss Rotunda & solar corridor flat at y = 0
  if (z < -62 && Math.abs(x) < 42) return 0;

  // East Artisan Avenue -> 92m Steel Cantilever Skybridge
  if (x > 36 && Math.abs(z) < 8.5) {
    return THREE.MathUtils.clamp((x - 56) * 0.09, 0, 1.4);
  }

  // South Great Emberglass Basin: Moon Island + Arched Wooden Bridge + North Pier
  const bd = Math.hypot(x - WORLD_CONFIG.basinCenter.x, z - WORLD_CONFIG.basinCenter.z);
  if (bd <= WORLD_CONFIG.islandRadius + 0.8) {
    return 0.45;
  }
  // Arched wooden footbridge connecting North Pier (z=63) to Moon Island (z=86)
  if (Math.abs(x - 8) < 3.0 && z >= 63 && z <= 86.5) {
    const u = (z - 63) / 23.5;
    return 0.25 + Math.sin(u * Math.PI) * 1.65;
  }
  // North Fishing Pier
  if (Math.abs(x - 8) < 3.8 && z >= 52 && z < 63.5) {
    return 0.20;
  }
  // Basin water bed depression
  if (bd < WORLD_CONFIG.basinRadius + 7) {
    const t = THREE.MathUtils.smoothstep(bd, WORLD_CONFIG.basinRadius - 4, WORLD_CONFIG.basinRadius + 7);
    return THREE.MathUtils.lerp(-2.5, 0, t);
  }

  // Northwest Silica Ravine canyon floor (elevated gently around y = 3.5..6.5)
  if (x < -42 && z < -42) {
    const tx = THREE.MathUtils.clamp((-42 - x) / 60, 0, 1);
    const tz = THREE.MathUtils.clamp((-42 - z) / 50, 0, 1);
    return 2.4 + tx * 3.0 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.7 * tz;
  }

  // West Slope 8-Tier Golden Rice & Heliostat Terraces (smooth climb up to 9.2m)
  if (x < -34 && z > -46 && z < 62) {
    const rise = THREE.MathUtils.clamp((-34 - x) / 86, 0, 1);
    const southFade = z > 36 ? 1 - THREE.MathUtils.clamp((z - 36) / 28, 0, 0.72) : 1;
    return rise * 8.8 * southFade;
  }

  return 0;
}

function loadSharedGlbAnchored(url, targetHeight, pos, rotY, parent) {
  const loader = getSmartGltfLoader();
  loader.load(
    url,
    (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = size.y > 0.01 ? targetHeight / size.y : 1;
      root.scale.setScalar(scale);
      root.position.set(
        pos.x - center.x * scale,
        pos.y - box.min.y * scale,
        pos.z - center.z * scale
      );
      root.rotation.y = rotY;
      root.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
      parent.add(root);
    },
    undefined,
    () => {}
  );
}

function makeLightBeam(colorHex = 0xffcf6a) {
  const geo = new THREE.CylinderGeometry(0.24, 0.72, 1, 12, 1, true);
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildSolglassWorld(scene, mats) {
  const colliders = [];
  const cameraObstructions = [];
  const root = new THREE.Group();
  scene.add(root);

  // 1. Grand Sculpted Open-World Terrain (380m x 420m) with Lush Per-Vertex Biome Coloring!
  const terrainGeo = new THREE.PlaneGeometry(380, 420, 124, 136);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const cMeadow = new THREE.Color(0x52823b);
  const cLushSlope = new THREE.Color(0x639442);
  const cMossShore = new THREE.Color(0x3f6f46);
  const cSandRavine = new THREE.Color(0xcab693);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i) - 15;
    posAttr.setZ(i, vz);
    let vy;
    if (vx > 70 && Math.abs(vz) < 115) {
      vy = -26;
    } else {
      vy = getGroundHeight(vx, vz);
    }
    posAttr.setY(i, vy);

    // Organic noise variation across emerald highland grass, mossy lakeside & NW sandstone canyon
    const n = Math.sin(vx * 0.065) * Math.cos(vz * 0.065) * 0.5 + 0.5;
    cTmp.copy(cMeadow).lerp(cLushSlope, n);

    // Mossy green banks around Great Emberglass Basin
    const bd = Math.hypot(vx - WORLD_CONFIG.basinCenter.x, vz - WORLD_CONFIG.basinCenter.z);
    if (bd < WORLD_CONFIG.basinRadius + 16) {
      const shoreT = 1 - THREE.MathUtils.smoothstep(bd, WORLD_CONFIG.basinRadius - 2, WORLD_CONFIG.basinRadius + 16);
      cTmp.lerp(cMossShore, shoreT * 0.72);
    }

    // Only NW Silica Ravine blends cleanly into bright white-sandstone canyon rock!
    if (vx < -38 && vz < -38) {
      const rx = THREE.MathUtils.smoothstep(-vx, 42, 64);
      const rz = THREE.MathUtils.smoothstep(-vz, 42, 60);
      cTmp.lerp(cSandRavine, rx * rz);
    }

    colArr[i * 3] = cTmp.r;
    colArr[i * 3 + 1] = cTmp.g;
    colArr[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, mats.silicaGround);
  terrain.receiveShadow = true;
  root.add(terrain);

  // 2. Central Solglass Plaza (Ø76m) & 3D Brass Sundial
  const plazaBase = new THREE.Mesh(new THREE.CylinderGeometry(37.5, 38.5, 0.24, 56), mats.plazaStone);
  plazaBase.position.set(0, -0.06, 0);
  plazaBase.receiveShadow = true;
  root.add(plazaBase);

  const sundial = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.7, 0.08, 48), mats.sundialDisk);
  sundial.position.set(0, 0.05, 0);
  sundial.receiveShadow = true;
  root.add(sundial);

  // Sculpted 3D Brass Sundial Gnomon at Plaza Center
  const sundialGroup = new THREE.Group();
  const sdBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 0.65, 12), mats.terraceStone);
  sdBase.position.y = 0.36;
  const sdRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 24), mats.brassPolished);
  sdRing.position.y = 1.48;
  sdRing.rotation.x = Math.PI / 5;
  const sdNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.12, 2.4, 6), mats.brassPolished);
  sdNeedle.position.set(0, 1.58, -0.15);
  sdNeedle.rotation.x = -0.45;
  const sdCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26),
    new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffa020, emissiveIntensity: 1.3 })
  );
  sdCore.position.y = 1.48;
  sundialGroup.add(sdBase, sdRing, sdNeedle, sdCore);
  root.add(sundialGroup);
  colliders.push({ type: 'circle', x: 0, z: 0, r: 1.6 });

  // Warm Hanging Amber Glass Lanterns under the Steel Dome
  const lanternBulbMat = new THREE.MeshStandardMaterial({ color: 0xffcf70, emissive: 0xff9d2e, emissiveIntensity: 1.8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const lx = Math.cos(a) * 23.0;
    const lz = Math.sin(a) * 23.0;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 8.5, 6), mats.darkIron);
    cord.position.set(lx, 19.5, lz);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), lanternBulbMat);
    lamp.position.set(lx, 15.0, lz);
    root.add(cord, lamp);
  }

  // Shared 360° Sculpted PBR Tudor Artisan Buildings framing Solglass Plaza & East Artisan Avenue!
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_tavern_blue.glb', 12.2, new THREE.Vector3(24.0, 0.05, 16.5), -Math.PI * 0.72, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_shop_red.glb', 9.6, new THREE.Vector3(-24.0, 0.05, -16.5), Math.PI * 0.32, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_shop_red.glb', 9.4, new THREE.Vector3(46.0, 0.05, -14.5), 0, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_tavern_blue.glb', 11.4, new THREE.Vector3(52.0, 0.05, 15.5), Math.PI, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_clocktower.glb', 18.0, new THREE.Vector3(34.0, 0.05, -28.0), -Math.PI * 0.25, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_blacksmith_stall.glb', 4.4, new THREE.Vector3(12.5, 0.05, -18.0), -Math.PI * 0.15, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_market_cart.glb', 3.0, new THREE.Vector3(-11.0, 0.05, 16.5), Math.PI * 0.25, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_market_cart.glb', 3.0, new THREE.Vector3(44.0, 0.05, 9.5), Math.PI * 0.9, root);
  colliders.push({ type: 'circle', x: 24.0, z: 16.5, r: 5.5 });
  colliders.push({ type: 'circle', x: -24.0, z: -16.5, r: 4.5 });
  colliders.push({ type: 'circle', x: 46.0, z: -14.5, r: 4.5 });
  colliders.push({ type: 'circle', x: 52.0, z: 15.5, r: 5.5 });
  colliders.push({ type: 'circle', x: 34.0, z: -28.0, r: 4.5 });

  // Stone Cooling Aqueduct & Live Mineral Waterfall (Old Kiln -> Ø76m Great Emberglass Basin!)
  const aqGroup = new THREE.Group();
  const aqWaterMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    transparent: true,
    opacity: 0.84,
  });
  for (let z = -4; z <= 60; z += 8) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.6, 1.7), mats.terraceStone);
    pillar.position.set(19.5, 2.8, z);
    pillar.castShadow = true;
    aqGroup.add(pillar);
    colliders.push({ type: 'circle', x: 19.5, z, r: 1.05 });
  }
  const trough = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 68), mats.terraceStone);
  trough.position.set(19.5, 5.8, 28);
  trough.castShadow = true;
  const stream = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 67.5), aqWaterMat);
  stream.position.set(19.5, 6.28, 28);
  const waterfall = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 7.6, 12, 1, true), aqWaterMat);
  waterfall.position.set(19.5, 2.5, 62.5);
  aqGroup.add(trough, stream, waterfall);
  root.add(aqGroup);

  // Ducknight's Expanded Sunwarm Homestead (centered around [-30.1, 0, 48.2])
  const farmGroup = new THREE.Group();
  const clearConservatoryGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffe4b3,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
  });
  for (const gx of [-35.6, -32.0, -28.2, -24.6]) {
    for (const gz of [43.9, 52.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.5, 8), mats.brassPolished);
      col.position.set(gx, 1.25, gz);
      col.castShadow = true;
      farmGroup.add(col);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.11, 8, 24, Math.PI), mats.brassPolished);
    arch.position.set(gx, 2.5, 48.2);
    arch.rotation.y = Math.PI / 2;
    farmGroup.add(arch);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.4, 8), mats.brassPolished);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(-30.1, 6.8, 48.2);
  farmGroup.add(ridge);
  for (let i = 0; i < 5; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternBulbMat);
    bulb.position.set(-34.5 + i * 2.2, 6.2, 48.2);
    farmGroup.add(bulb);
  }
  const greenhouseCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(4.25, 4.25, 11.2, 16, 1, true, Math.PI * 0.14, Math.PI * 0.72),
    clearConservatoryGlass
  );
  greenhouseCanopy.rotation.z = Math.PI / 2;
  greenhouseCanopy.position.set(-30.1, 2.5, 48.2);
  farmGroup.add(greenhouseCanopy);

  // Wooden Windmill Water Pump
  const millTower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.2, 6.6, 8), mats.pierOak);
  millTower.position.set(-38.5, 3.3, 50.0);
  millTower.castShadow = true;
  const millCap = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.15, 8), mats.terracottaRoof);
  millCap.position.set(-38.5, 7.0, 50.0);
  const millBlades = new THREE.Group();
  millBlades.position.set(-38.5, 5.9, 50.8);
  millBlades.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mats.brassPolished));
  for (let i = 0; i < 4; i++) {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.9, 0.08), mats.pierOak);
    spar.position.y = 1.45;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.2, 0.04), mats.plasterWall);
    sail.position.set(0.28, 1.7, 0.03);
    const holder = new THREE.Group();
    holder.rotation.z = (i / 4) * Math.PI * 2;
    holder.add(spar, sail);
    millBlades.add(holder);
  }
  farmGroup.add(millTower, millCap, millBlades);
  colliders.push({ type: 'circle', x: -38.5, z: 50.0, r: 1.4 });

  // Red-Brick Camping Hearth, Wooden Tripod Crane & Steaming Cast-Iron Pot
  const potGroup = new THREE.Group();
  potGroup.position.copy(WORLD_CONFIG.cookingPotPos);
  const hearth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.34, 0.62, 12), mats.rotundaBrick);
  hearth.position.y = 0.31;
  hearth.castShadow = true;
  const fireEmber = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.55, 7), mats.kilnGlow);
  fireEmber.position.y = 0.78;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.75, 6), mats.pierOak);
    pole.position.set(Math.cos(a) * 0.78, 1.32, Math.sin(a) * 0.78);
    pole.lookAt(0, 2.65, 0);
    pole.rotateX(Math.PI / 2);
    potGroup.add(pole);
  }
  const castPot = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 10, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68), mats.darkIron);
  castPot.position.y = 1.36;
  castPot.castShadow = true;
  const soupSurface = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 14),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.78 })
  );
  soupSurface.rotation.x = -Math.PI / 2;
  soupSurface.position.y = 1.50;
  const potLight = new THREE.PointLight(0xff9238, 12, 18);
  potLight.position.y = 1.8;
  const steamPuffs = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 0.34, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (i % 3) * 0.06, 8, 6), puffMat);
    potGroup.add(puff);
    steamPuffs.push({ mesh: puff, phase: i / 8 });
  }
  potGroup.add(hearth, fireEmber, castPot, soupSurface, potLight);
  farmGroup.add(potGroup);
  colliders.push({ type: 'circle', x: WORLD_CONFIG.cookingPotPos.x, z: WORLD_CONFIG.cookingPotPos.z, r: 1.35 });

  // Cozy Lakeside Rest Bench
  const benchGroup = new THREE.Group();
  benchGroup.position.copy(WORLD_CONFIG.benchPos);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.74), mats.pierOak);
  seat.position.y = 0.52;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.52, 0.12), mats.pierOak);
  back.position.set(0, 0.86, -0.32);
  benchGroup.add(seat, back);
  farmGroup.add(benchGroup);
  root.add(farmGroup);

  // Cute Sculpted 3D Ducks ("暖羽" + 4 swimming basin ducks!)
  function buildDuck(scale = 1) {
    const dg = new THREE.Group();
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), yellowMat);
    dBody.scale.set(0.95, 0.82, 1.28);
    dBody.position.y = 0.27;
    dBody.castShadow = true;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), yellowMat);
    tail.position.set(0, 0.36, -0.30);
    tail.rotation.x = -0.85;
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), yellowMat);
    dHead.position.set(0, 0.50, 0.20);
    const dBeak = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), beakMat);
    dBeak.scale.set(1.1, 0.45, 1.5);
    dBeak.position.set(0, 0.47, 0.37);
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeMat);
    lEye.position.set(-0.10, 0.54, 0.31);
    const rEye = lEye.clone();
    rEye.position.x = 0.10;
    const lWing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), yellowMat);
    lWing.scale.set(0.35, 0.72, 1.25);
    lWing.position.set(-0.24, 0.30, -0.02);
    const rWing = lWing.clone();
    rWing.position.x = 0.24;
    for (const fx of [-0.09, 0.09]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.15), beakMat);
      foot.position.set(fx, 0.03, 0.04);
      dg.add(foot);
    }
    dg.add(dBody, tail, dHead, dBeak, lEye, rEye, lWing, rWing);
    dg.scale.setScalar(scale);
    dg.userData = { lWing, rWing, happyTimer: 0 };
    return dg;
  }

  const duckBuddy = buildDuck(1.14);
  duckBuddy.position.copy(WORLD_CONFIG.duckBuddyPos);
  root.add(duckBuddy);

  const swimDucks = [buildDuck(0.95), buildDuck(0.90), buildDuck(0.86), buildDuck(0.92)];
  swimDucks.forEach((d) => root.add(d));

  // Soaring Birds Gliding across the Amber Sky & Cloud Sea!
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2c241c, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.24), birdMat);
    lw.position.x = -0.36;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.24), birdMat);
    rw.position.x = 0.36;
    bg.add(lw, rw);
    root.add(bg);
    birds.push({ group: bg, lw, rw, angle: (i / 10) * Math.PI * 2, rad: 48 + (i % 4) * 18, y: 28 + (i % 3) * 6, speed: 0.22 + i * 0.025 });
  }

  // 3. 35% Steel Castle Visibility: Riveted Steel Ribbed Amber-Glass Market Dome (r = 33m)
  const domeGroup = new THREE.Group();
  const archCount = 6;
  const domeRadius = 33;
  for (let i = 0; i < archCount; i++) {
    const angle = (i / archCount) * Math.PI + Math.PI / 12;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(domeRadius, 0.6, 8, 36, Math.PI), mats.rivetedSteel);
    arch.rotation.y = angle;
    arch.position.y = 0.2;
    arch.castShadow = true;
    domeGroup.add(arch);
    cameraObstructions.push(arch);

    for (const s of [-1, 1]) {
      const px = Math.cos(angle) * domeRadius * s;
      const pz = -Math.sin(angle) * domeRadius * s;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.4, 2.5), mats.terraceStone);
      pier.position.set(px, 2.2, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      domeGroup.add(pier);
      colliders.push({ type: 'circle', x: px, z: pz, r: 1.5 });
    }
  }
  const amberCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(domeRadius - 0.35, 32, 14, 0, Math.PI * 2, 0.22, 0.62),
    mats.amberGlass
  );
  amberCanopy.position.y = 0.2;
  domeGroup.add(amberCanopy);
  const oculus = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.52, 10, 32), mats.rivetedSteel);
  oculus.rotation.x = Math.PI / 2;
  oculus.position.y = domeRadius - 0.6;
  domeGroup.add(oculus);
  root.add(domeGroup);

  // 4. Colossal Floor 43 Underside Steel Trusses (radius 145m, y = 84m!)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.position.set(0, 84, -10);
  const ringGirder = new THREE.Mesh(new THREE.TorusGeometry(142, 2.8, 8, 56), mats.darkIron);
  ringGirder.rotation.x = Math.PI / 2;
  ceilingGroup.add(ringGirder);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(286, 2.8, 3.0), mats.darkIron);
    beam.rotation.y = a;
    ceilingGroup.add(beam);
  }
  for (const zOff of [-42, 0, 42]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(2.6, 110, 2.6), mats.darkIron);
    strut.position.set(134, -40, zOff);
    ceilingGroup.add(strut);
  }
  root.add(ceilingGroup);

  // 5. Teleport Gate Arch + Old Kiln Glassworks + Cloud-Sail Caravan Booth
  loadSharedGlbAnchored('../../shared/models/landmarks/landmark_teleport_gate_arch.glb', 13.0, new THREE.Vector3(0, 0.06, 24.5), 0, root);
  colliders.push({ type: 'circle', x: -4.5, z: 24.5, r: 1.5 });
  colliders.push({ type: 'circle', x: 4.5, z: 24.5, r: 1.5 });

  // Old Kiln Glassworks (Karlos's Workshop at [22, 0, -12])
  const kilnGroup = new THREE.Group();
  kilnGroup.position.set(22.0, 0, -12.0);
  const kilnBody = new THREE.Mesh(new THREE.BoxGeometry(10.0, 5.8, 8.6), mats.plasterWall);
  kilnBody.position.y = 2.9;
  kilnBody.castShadow = true;
  kilnBody.receiveShadow = true;
  const kilnRoof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.8, 4), mats.terracottaRoof);
  kilnRoof.position.y = 7.7;
  kilnRoof.rotation.y = Math.PI / 4;
  kilnRoof.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.9, 14.0, 12), mats.rotundaBrick);
  chimney.position.set(3.4, 7.0, -2.5);
  chimney.castShadow = true;
  const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 0.55), mats.kilnGlow);
  furnaceCore.position.set(-4.85, 1.5, 0.6);
  kilnGroup.add(kilnBody, kilnRoof, chimney, furnaceCore);
  cameraObstructions.push(kilnBody);
  const kilnLight = new THREE.PointLight(0xff7d2a, 18, 28, 1.6);
  kilnLight.position.set(16.5, 2.4, -11.5);
  root.add(kilnLight, kilnGroup);
  colliders.push({ type: 'box', minX: 16.8, maxX: 27.2, minZ: -16.5, maxZ: -7.5 });

  // Cloud-Sail Caravan Optical Filter Booth (Sana's Station at [-19, 0, 9])
  const boothGroup = new THREE.Group();
  boothGroup.position.set(-19.0, 0, 9.0);
  const boothDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 5.4), mats.pierOak);
  boothDeck.position.y = 0.18;
  boothGroup.add(boothDeck);
  for (const [px, pz] of [[-3.2, -2.4], [3.2, -2.4], [-3.2, 2.4], [3.2, 2.4]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.7, 8), mats.brassPolished);
    post.position.set(px, 1.95, pz);
    boothGroup.add(post);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.26, 5.8), mats.terracottaRoof);
  awning.position.y = 3.8;
  awning.castShadow = true;
  boothGroup.add(awning);
  [0xf59e0b, 0x4f46e5, 0x06b6d4, 0xe11d48].forEach((hex, idx) => {
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.0, 0.08),
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.78, roughness: 0.15, transparent: true, opacity: 0.88 })
    );
    pane.position.set(-1.7 + idx * 1.15, 1.7, -1.8);
    boothGroup.add(pane);
  });
  root.add(boothGroup);
  colliders.push({ type: 'box', minX: -22.6, maxX: -15.4, minZ: 6.2, maxZ: 11.8 });

  loadSharedGlbAnchored('../floor-001/models/env/env_gothic_brazier.glb', 2.5, new THREE.Vector3(-9.5, 0.05, -18.5), 0, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_gothic_brazier.glb', 2.5, new THREE.Vector3(9.5, 0.05, -18.5), 0, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_bench_planter.glb', 1.7, new THREE.Vector3(13.0, 0.05, 14.0), -Math.PI / 4, root);
  loadSharedGlbAnchored('../../shared/models/props/prop_guild_quest_board.glb', 2.9, new THREE.Vector3(-12.5, 0.05, -12.5), Math.PI / 5, root);

  // 6. West Slope 3 Grand Interactive Brass Heliostat Mirrors across the 8-Tier Golden Valley
  const mirrorDefs = [
    { id: 'heliostat-01', name: '一號主定日鏡（南稻階）', pos: new THREE.Vector3(-46, 0, 16), initialOffsetDeg: -45 },
    { id: 'heliostat-02', name: '二號主定日鏡（中稻階）', pos: new THREE.Vector3(-74, 0, -8), initialOffsetDeg: 60 },
    { id: 'heliostat-03', name: '三號主定日鏡（裂紋主鏡・北高階）', pos: new THREE.Vector3(-54, 0, -32), initialOffsetDeg: -75 },
  ];

  const heliostats = mirrorDefs.map((def, idx) => {
    const gy = getGroundHeight(def.pos.x, def.pos.z);
    const group = new THREE.Group();
    group.position.set(def.pos.x, gy, def.pos.z);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.3, 1.6, 8), mats.terraceStone);
    plinth.position.y = 0.25;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.05, 2.4, 12), mats.brassPolished);
    ped.position.y = 2.0;
    ped.castShadow = true;
    group.add(ped);

    const pivot = new THREE.Group();
    pivot.position.y = 3.6;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 0.26), mats.brassPolished);
    frame.castShadow = true;
    pivot.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 2.35), mats.mirrorSurface.clone());
    glass.position.z = 0.15;
    pivot.add(glass);

    if (idx === 2) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.1, 0.04), new THREE.MeshBasicMaterial({ color: 0x3a1c08 }));
      crack.position.set(0.28, 0, 0.17);
      crack.rotation.z = 0.28;
      pivot.add(crack);
    }

    const beam = makeLightBeam(0xffd26a);
    beam.position.set(0, 0, 0.22);
    pivot.add(beam);

    const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff5500, emissiveIntensity: 1.5 });
    const indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), indicatorMat);
    indicator.position.y = 1.95;
    pivot.add(indicator);

    group.add(pivot);
    root.add(group);
    colliders.push({ type: 'circle', x: def.pos.x, z: def.pos.z, r: 2.9 });

    const toPrism = new THREE.Vector3().subVectors(WORLD_CONFIG.prismTarget, new THREE.Vector3(def.pos.x, gy + 3.6, def.pos.z));
    const targetYaw = Math.atan2(toPrism.x, toPrism.z);
    const targetPitch = -Math.atan2(toPrism.y, Math.hypot(toPrism.x, toPrism.z));
    const distToPrism = toPrism.length();

    const state = {
      id: def.id,
      name: def.name,
      index: idx,
      worldPos: new THREE.Vector3(def.pos.x, gy, def.pos.z),
      pivot,
      beam,
      indicatorMat,
      targetYaw,
      targetPitch,
      distToPrism,
      offsetDeg: def.initialOffsetDeg,
      aligned: false,
      repaired: idx !== 2,
    };

    const syncTransform = () => {
      const yaw = state.targetYaw + THREE.MathUtils.degToRad(state.offsetDeg);
      pivot.rotation.set(state.targetPitch, yaw, 0, 'YXZ');
      const alignedNow = Math.abs(state.offsetDeg) <= 12;
      state.aligned = alignedNow;
      beam.scale.set(alignedNow ? 1.35 : 0.85, alignedNow ? 1.35 : 0.85, alignedNow ? state.distToPrism : 32);
      beam.material.color.setHex(alignedNow ? 0xffe694 : 0xffaa44);
      beam.material.opacity = alignedNow ? 0.56 : 0.24;
      indicatorMat.color.setHex(alignedNow ? 0x34e0a1 : 0xff8833);
      indicatorMat.emissive.setHex(alignedNow ? 0x22c55e : 0xff5500);
    };
    state.syncTransform = syncTransform;
    syncTransform();
    return state;
  });

  // Grounded ridge decorative mirrors along western rim
  const decoMirrorInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.35, 0.16), mats.brassPolished, 16);
  const decoPostInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), mats.terraceStone, 16);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const mx = -117 - (i % 2) * 3.8;
    const mz = -32 + Math.floor(i / 2) * 8.4;
    const gy = getGroundHeight(mx, mz);
    dummy.position.set(mx, gy + 0.95, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    decoPostInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(mx, gy + 2.25, mz);
    dummy.lookAt(WORLD_CONFIG.prismTarget);
    dummy.updateMatrix();
    decoMirrorInst.setMatrixAt(i, dummy.matrix);
  }
  root.add(decoPostInst, decoMirrorInst);

  // Build Grand 8-Tier Golden Mirror-Paddy Valley + Tea Pavilion + Silica Cableway + Sculpted Forest!
  const paddies = buildGoldenPaddiesAndFoliage(
    root,
    mats,
    getGroundHeight,
    WORLD_CONFIG.basinCenter,
    WORLD_CONFIG.basinRadius,
    heliostats
  );

  // 7. South Great Emberglass Basin (Ø76m) + North Pier + Arched Bridge + Moon-Reflection Island Pavilion!
  const waterGeo = new THREE.CircleGeometry(WORLD_CONFIG.basinRadius, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x4a8f88) },
      uDeep: { value: new THREE.Color(0x1b424c) },
      uSunGlow: { value: new THREE.Color(0xffc972) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.35 + uTime * 1.5) * 0.04 + cos(p.z * 0.32 - uTime * 1.1) * 0.03;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSunGlow;
      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.14, 0.96, dist));
        float w1 = sin(vWorld.x * 0.55 + vWorld.z * 0.36 + uTime * 1.6);
        float w2 = sin(vWorld.x * 0.32 - vWorld.z * 0.72 - uTime * 1.2);
        float w3 = sin((vWorld.x - vWorld.z) * 1.1 + uTime * 2.0);
        float ripple = (w1 + w2 * 0.8 + w3 * 0.45) / 2.25;
        col += uSunGlow * smoothstep(0.58, 0.94, ripple) * 0.28;
        col = mix(col, vec3(0.95, 0.86, 0.74), smoothstep(0.52, 1.0, dist) * 0.22);
        gl_FragColor = vec4(col, 0.86);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.copy(WORLD_CONFIG.basinCenter);
  root.add(waterMesh);

  // North Wooden Fishing Pier (x = 8, z = 53..64)
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 12.0), mats.pierOak);
  pierDeck.position.set(8.0, 0.04, 58.0);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  root.add(pierDeck);
  for (const px of [5.0, 11.0]) {
    for (const pz of [53.5, 58.0, 63.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8), mats.pierOak);
      post.position.set(px, -0.7, pz);
      root.add(post);
    }
  }
  const pierLanternMat = new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff8c24, emissiveIntensity: 0.7 });
  const pierLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.30), pierLanternMat);
  pierLantern.position.set(11.0, 1.5, 63.0);
  root.add(pierLantern);
  const pierLight = new THREE.PointLight(0xffaa44, 7, 16);
  pierLight.position.set(11.0, 1.6, 63.0);
  root.add(pierLight);

  // Arched Wooden Footbridge (z = 63..86.5) -> Moon-Reflection Island & Octagonal Pavilion (center [8, 0.45, 96])!
  const bridgeSegs = 12;
  for (let i = 0; i < bridgeSegs; i++) {
    const z0 = 63 + (i / bridgeSegs) * 23.5;
    const z1 = 63 + ((i + 1) / bridgeSegs) * 23.5;
    const zm = (z0 + z1) * 0.5;
    const y0 = getGroundHeight(8, z0);
    const y1 = getGroundHeight(8, z1);
    const segLen = Math.hypot(z1 - z0, y1 - y0);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, segLen + 0.12), mats.pierOak);
    plank.position.set(8, (y0 + y1) * 0.5 - 0.1, zm);
    plank.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    root.add(plank);
    for (const rx of [6.0, 10.0]) {
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.0, 6), mats.brassPolished);
      rp.position.set(rx, (y0 + y1) * 0.5 + 0.45, zm);
      root.add(rp);
    }
  }

  // Moon-Reflection Central Island & Octagonal Pavilion (湖心映月亭!)
  const islandGroup = new THREE.Group();
  islandGroup.position.set(8, 0, 96);
  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 12.2, 2.2, 24), mats.terraceStone);
  islandBase.position.y = -0.65;
  islandBase.receiveShadow = true;
  islandGroup.add(islandBase);
  const moonFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.4, 8), mats.plazaStone);
  moonFloor.position.y = 0.65;
  islandGroup.add(moonFloor);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.2, 8), mats.brassPolished);
    col.position.set(Math.cos(a) * 4.8, 2.8, Math.sin(a) * 4.8);
    col.castShadow = true;
    islandGroup.add(col);
  }
  const moonRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 8), mats.terracottaRoof);
  moonRoof.position.y = 6.4;
  moonRoof.castShadow = true;
  const moonOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), lanternBulbMat);
  moonOrb.position.y = 4.2;
  const moonLight = new THREE.PointLight(0xffcb69, 14, 24);
  moonLight.position.y = 4.0;
  islandGroup.add(moonRoof, moonOrb, moonLight);
  root.add(islandGroup);

  // Animated swimming golden fish under Great Basin
  const fishGroup = new THREE.Group();
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xffc86b, emissive: 0x995210, emissiveIntensity: 0.45, roughness: 0.25 });
  const swimmingFish = [];
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.95, 6), fishMat);
    f.rotation.x = Math.PI / 2;
    fishGroup.add(f);
    swimmingFish.push({ mesh: f, angle: (i / 12) * Math.PI * 2, rad: 14 + (i % 4) * 5.2, speed: 0.18 + (i % 3) * 0.08 });
  }
  root.add(fishGroup);

  // 8. East Artisan Avenue + 92m Riveted-Steel Cantilever Skybridge!
  const bridgeGroup = new THREE.Group();
  // Artisan stone avenue (x = 36..68)
  const avenue = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, 14.0), mats.plazaStone);
  avenue.position.set(52, 0.02, 0);
  avenue.receiveShadow = true;
  bridgeGroup.add(avenue);
  // 58m Steel Cantilever Skybridge (x = 68..126)
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(58, 0.45, 9.0), mats.rivetedSteel);
  bridgeDeck.position.set(97, 1.2, 0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  bridgeGroup.add(bridgeDeck);
  for (const side of [-4.3, 4.3]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(58, 1.15, 0.24), mats.darkIron);
    rail.position.set(97, 1.98, side);
    bridgeGroup.add(rail);
  }
  // Overhead steel portal trusses along skybridge
  for (const bx of [74, 92, 110]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 6, 16, Math.PI), mats.rivetedSteel);
    arch.position.set(bx, 2.0, 0);
    arch.rotation.y = Math.PI / 2;
    bridgeGroup.add(arch);
  }
  const endRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 9.0), mats.darkIron);
  endRail.position.set(125.9, 2.0, 0);
  const bellArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.16, 8, 20, Math.PI), mats.brassPolished);
  bellArch.position.set(123.0, 2.3, 0);
  bellArch.rotation.y = Math.PI / 2;
  const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.05, 12), mats.brassPolished);
  bellBody.position.set(123.0, 3.25, 0);
  bridgeGroup.add(endRail, bellArch, bellBody);
  root.add(bridgeGroup);

  // Vast Drifting Cloud Sea below Eastern Rim
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf7e6cf, transparent: true, opacity: 0.28, depthWrite: false });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cl = new THREE.Mesh(new THREE.CircleGeometry(18 + (i % 4) * 7, 16), cloudMat);
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(95 + (i % 4) * 26, -18 - (i % 3) * 4, -95 + i * 12);
    root.add(cl);
    clouds.push(cl);
  }

  // 9. North Solar Shaft Corridor & Bimetallic Thermal Gate (z = -68)
  const shaftGroup = new THREE.Group();
  for (const sx of [-6.2, 6.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.8, 18, 6.4), mats.rivetedSteel);
    col.position.set(sx, 9.0, WORLD_CONFIG.gateZ);
    col.castShadow = true;
    shaftGroup.add(col);
    cameraObstructions.push(col);
    colliders.push({ type: 'box', minX: sx - 1.5, maxX: sx + 1.5, minZ: WORLD_CONFIG.gateZ - 3.5, maxZ: WORLD_CONFIG.gateZ + 3.5 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(16.2, 3.4, 6.8), mats.rivetedSteel);
  lintel.position.set(0, 17.2, WORLD_CONFIG.gateZ);
  shaftGroup.add(lintel);

  const prismMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.3,
  });
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(2.0), prismMat);
  prism.position.copy(WORLD_CONFIG.prismTarget);
  shaftGroup.add(prism);

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-4.7, 0, WORLD_CONFIG.gateZ);
  const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.65, 11.8, 0.72), mats.brassPolished);
  leftLeaf.position.set(2.32, 5.9, 0);
  leftLeaf.castShadow = true;
  leftDoorPivot.add(leftLeaf);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(4.7, 0, WORLD_CONFIG.gateZ);
  const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.65, 11.8, 0.72), mats.brassPolished);
  rightLeaf.position.set(-2.32, 5.9, 0);
  rightLeaf.castShadow = true;
  rightDoorPivot.add(rightLeaf);
  shaftGroup.add(leftDoorPivot, rightDoorPivot);

  for (const sx of [-6.8, 6.8]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 14.5, 42), mats.terraceStone);
    wall.position.set(sx, 7.25, -89.0);
    wall.castShadow = true;
    shaftGroup.add(wall);
    cameraObstructions.push(wall);
  }
  root.add(shaftGroup);

  // 10. Boss Arena — Ø70m Solar Kiln-Heart Rotunda (center = [0, 0, -142])
  const arenaGroup = new THREE.Group();
  arenaGroup.position.copy(WORLD_CONFIG.arenaCenter);

  const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_CONFIG.arenaRadius + 1, WORLD_CONFIG.arenaRadius + 1.5, 0.3, 48), mats.rotundaBrick);
  arenaFloor.position.y = -0.15;
  arenaFloor.receiveShadow = true;
  arenaGroup.add(arenaFloor);

  const hearthRing = new THREE.Mesh(new THREE.RingGeometry(9.0, 12.0, 36), mats.brassPolished);
  hearthRing.rotation.x = -Math.PI / 2;
  hearthRing.position.y = 0.04;
  arenaGroup.add(hearthRing);

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const wx = Math.cos(a) * WORLD_CONFIG.arenaRadius;
    const wz = Math.sin(a) * WORLD_CONFIG.arenaRadius;
    if (wz > 32.0 && Math.abs(wx) < 6.8) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(10.0, 23, 2.3), mats.rotundaBrick);
    seg.position.set(wx, 11.5, wz);
    seg.rotation.y = -a + Math.PI / 2;
    seg.castShadow = true;
    seg.receiveShadow = true;
    arenaGroup.add(seg);
    cameraObstructions.push(seg);
  }

  const sunShafts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(WORLD_CONFIG.arenaRadius, 0.75, 8, 28, Math.PI), mats.rivetedSteel);
    rib.position.y = 22.5;
    rib.rotation.y = a;
    arenaGroup.add(rib);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 5.5, 29, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffdf88,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    shaft.position.set(Math.cos(a) * 15, 14.5, Math.sin(a) * 15);
    arenaGroup.add(shaft);
    sunShafts.push(shaft);
  }

  const arenaMirrors = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const mx = Math.cos(a) * 26.0;
    const mz = Math.sin(a) * 26.0;
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.3, 8), mats.terraceStone);
    base.position.y = 0.65;
    const dish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.24), mats.brassPolished);
    dish.position.y = 2.6;
    dish.lookAt(0, 2.8, 0);
    const readyRingMat = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const readyRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.5, 24), readyRingMat);
    readyRing.rotation.x = -Math.PI / 2;
    readyRing.position.y = 0.08;
    const beam = makeLightBeam(0xffe88c);
    beam.position.set(0, 2.6, 0);
    beam.visible = false;
    mg.add(base, dish, readyRing, beam);
    arenaGroup.add(mg);
    arenaMirrors.push({
      index: i,
      worldPos: new THREE.Vector3(mx, 0, WORLD_CONFIG.arenaCenter.z + mz),
      group: mg,
      dish,
      beam,
      readyRingMat,
      cooldown: 0,
      beamTimer: 0,
    });
  }

  const exitPortalMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.2,
  });
  const exitPortal = new THREE.Mesh(new THREE.BoxGeometry(6.8, 8.8, 0.4), exitPortalMat);
  exitPortal.position.set(0, 4.4, -33.8);
  arenaGroup.add(exitPortal);
  root.add(arenaGroup);

  // Ambient floating amber pollen & basin mist motes across the grand valley
  const moteCount = 420;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 250;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 18;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 260;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffd584, size: 0.26, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  root.add(motes);

  let gateOpenProgress = 0;
  let bellSwingTimer = 0;

  return {
    root,
    colliders,
    cameraObstructions,
    heliostats,
    arenaMirrors,
    sunShafts,
    kilnLight,
    furnaceCore,
    prismMat,
    pierLanternMat,
    pierLight,
    exitPortalMat,
    duckBuddy,
    ringCantileverBell() { bellSwingTimer = 3.2; },
    triggerDuckHappy() { duckBuddy.userData.happyTimer = 2.6; },
    setGateUnlocked(open) { this._gateTarget = open ? 1 : 0; },
    isGateOpen() { return gateOpenProgress > 0.7; },
    _gateTarget: 0,
    update(dt, t, { bossPhase = 0, bossDefeated = false, rareFishCaught = false } = {}) {
      waterMat.uniforms.uTime.value = t;
      paddies.update(t);
      prism.rotation.y = t * 0.8;
      sdCore.rotation.y = -t * 1.1;
      moonOrb.rotation.y = t * 0.9;
      millBlades.rotation.z -= dt * 1.15;
      waterfall.material.emissiveIntensity = 0.35 + Math.sin(t * 7.0) * 0.12;
      fireEmber.scale.set(1 + Math.sin(t * 11) * 0.08, 0.85 + Math.sin(t * 14) * 0.2, 1 + Math.cos(t * 10) * 0.08);
      for (const sp of steamPuffs) {
        const cyc = (t * 0.38 + sp.phase) % 1;
        sp.mesh.position.set(Math.sin(t * 2 + sp.phase * 6) * 0.22, 1.6 + cyc * 2.4, Math.cos(t * 1.8 + sp.phase * 6) * 0.18);
        sp.mesh.scale.setScalar(0.6 + cyc * 1.3);
      }

      if (bellSwingTimer > 0) {
        bellSwingTimer = Math.max(0, bellSwingTimer - dt);
        bellBody.rotation.z = Math.sin(t * 14) * 0.35 * (bellSwingTimer / 3.2);
      } else {
        bellBody.rotation.z = Math.sin(t * 1.8) * 0.04;
      }

      if (duckBuddy.userData.happyTimer > 0) {
        duckBuddy.userData.happyTimer = Math.max(0, duckBuddy.userData.happyTimer - dt);
        duckBuddy.rotation.y += dt * 7.5;
        duckBuddy.position.y = WORLD_CONFIG.duckBuddyPos.y + Math.abs(Math.sin(t * 14)) * 0.35;
        duckBuddy.userData.lWing.rotation.z = Math.sin(t * 24) * 0.8;
        duckBuddy.userData.rWing.rotation.z = -Math.sin(t * 24) * 0.8;
      } else {
        const orbit = t * 0.55;
        duckBuddy.position.set(
          WORLD_CONFIG.duckBuddyPos.x + Math.cos(orbit) * 1.2,
          WORLD_CONFIG.duckBuddyPos.y + Math.abs(Math.sin(t * 5)) * 0.04,
          WORLD_CONFIG.duckBuddyPos.z + Math.sin(orbit) * 1.2
        );
        duckBuddy.rotation.y = -orbit;
        duckBuddy.userData.lWing.rotation.z = 0;
        duckBuddy.userData.rWing.rotation.z = 0;
      }

      swimDucks.forEach((d, idx) => {
        const a = t * (0.20 + idx * 0.06) + idx * 1.6;
        const r = 16 + idx * 4.8;
        d.position.set(WORLD_CONFIG.basinCenter.x + Math.cos(a) * r, -1.02 + Math.sin(t * 3 + idx) * 0.03, WORLD_CONFIG.basinCenter.z + Math.sin(a) * r);
        d.rotation.y = -a;
      });

      for (const b of birds) {
        b.angle += b.speed * dt * (bellSwingTimer > 0 ? 1.8 : 1.0);
        b.group.position.set(Math.cos(b.angle) * b.rad + 18, b.y + Math.sin(t * 1.4 + b.angle) * 1.8, Math.sin(b.angle) * b.rad);
        b.group.rotation.y = -b.angle;
        const flap = Math.sin(t * 7.5 + b.angle * 3) * 0.45;
        b.lw.rotation.z = flap;
        b.rw.rotation.z = -flap;
      }

      for (const f of swimmingFish) {
        f.angle += f.speed * dt;
        f.mesh.position.set(WORLD_CONFIG.basinCenter.x + Math.cos(f.angle) * f.rad, -1.32, WORLD_CONFIG.basinCenter.z + Math.sin(f.angle) * f.rad);
        f.mesh.rotation.y = -f.angle;
      }

      for (const cl of clouds) {
        cl.position.z += dt * 1.6;
        if (cl.position.z > 125) cl.position.z = -95;
      }

      motes.position.y = Math.sin(t * 0.45) * 0.6;

      gateOpenProgress = THREE.MathUtils.lerp(gateOpenProgress, this._gateTarget, Math.min(1, dt * 2.4));
      leftDoorPivot.rotation.y = -gateOpenProgress * 1.32;
      rightDoorPivot.rotation.y = gateOpenProgress * 1.32;

      const alignedCount = heliostats.filter((h) => h.aligned).length;
      prismMat.emissiveIntensity = 0.4 + alignedCount * 0.85;
      kilnLight.intensity = 16 + alignedCount * 7 + Math.sin(t * 5.2) * 2.2;
      furnaceCore.material.emissiveIntensity = 1.2 + alignedCount * 0.8;

      pierLanternMat.emissiveIntensity = rareFishCaught ? 2.6 : 0.7;
      pierLight.intensity = rareFishCaught ? 18 : 7;

      const targetShaftOpacity = bossPhase >= 2 ? 0.22 : 0.04;
      for (const sh of sunShafts) {
        sh.material.opacity = THREE.MathUtils.lerp(sh.material.opacity, targetShaftOpacity, Math.min(1, dt * 2.0));
      }

      for (const am of arenaMirrors) {
        if (am.cooldown > 0) am.cooldown = Math.max(0, am.cooldown - dt);
        if (am.beamTimer > 0) {
          am.beamTimer = Math.max(0, am.beamTimer - dt);
          am.beam.visible = am.beamTimer > 0;
        }
        const activeCue = bossPhase === 2 && am.cooldown <= 0;
        am.readyRingMat.color.setHex(activeCue ? 0x34e0a1 : 0xffc857);
        am.readyRingMat.opacity = activeCue ? 0.55 + Math.sin(t * 6) * 0.25 : 0.2;
      }

      exitPortalMat.emissiveIntensity = bossDefeated ? 2.4 + Math.sin(t * 4) * 0.5 : 0;
      exitPortalMat.opacity = bossDefeated ? 0.82 : 0.16;
    },
  };
}

export function resolveHorizontalCollision(pos, radius, colliders, gateOpen) {
  // Expanded Open-World Perimeter (~263m x 324m walkable!)
  pos.x = THREE.MathUtils.clamp(pos.x, -136, 124.5);
  pos.z = THREE.MathUtils.clamp(pos.z, -175, 146);

  // Great Emberglass Basin water guard (allow walking on North Pier, Arched Bridge & Moon Island!)
  const bd = Math.hypot(pos.x - WORLD_CONFIG.basinCenter.x, pos.z - WORLD_CONFIG.basinCenter.z);
  const onIsland = bd <= WORLD_CONFIG.islandRadius - 0.4;
  const onPierOrBridge = Math.abs(pos.x - 8) < 2.8 && pos.z >= 52 && pos.z <= 87.5;
  if (!onIsland && !onPierOrBridge && bd < WORLD_CONFIG.basinRadius - 1.4) {
    const nx = (pos.x - WORLD_CONFIG.basinCenter.x) / (bd || 1);
    const nz = (pos.z - WORLD_CONFIG.basinCenter.z) / (bd || 1);
    pos.x = WORLD_CONFIG.basinCenter.x + nx * (WORLD_CONFIG.basinRadius - 1.4);
    pos.z = WORLD_CONFIG.basinCenter.z + nz * (WORLD_CONFIG.basinRadius - 1.4);
  }

  // Keep player on East Steel Cantilever Skybridge past x = 67
  if (pos.x > 67) {
    pos.z = THREE.MathUtils.clamp(pos.z, -3.7, 3.7);
  }

  // Northern Solar Shaft Gate barrier until unlocked
  if (!gateOpen && pos.z < WORLD_CONFIG.gateZ + 1.5 && Math.abs(pos.x) < 7.0) {
    pos.z = WORLD_CONFIG.gateZ + 1.5;
  }

  // Corridor side walls between gate (z = -68) and Boss Rotunda (z = -108)
  if (pos.z < WORLD_CONFIG.gateZ - 1 && pos.z > -108 && Math.abs(pos.x) < 22) {
    pos.x = THREE.MathUtils.clamp(pos.x, -5.2, 5.2);
  }

  // Boss Rotunda circular wall clamp
  if (pos.z <= -108 && Math.abs(pos.x) < 42) {
    const dx = pos.x - WORLD_CONFIG.arenaCenter.x;
    const dz = pos.z - WORLD_CONFIG.arenaCenter.z;
    const d = Math.hypot(dx, dz);
    const maxR = WORLD_CONFIG.arenaRadius - 1.6;
    if (d > maxR && !(dz > 30 && Math.abs(dx) < 5.4)) {
      pos.x = WORLD_CONFIG.arenaCenter.x + (dx / d) * maxR;
      pos.z = WORLD_CONFIG.arenaCenter.z + (dz / d) * maxR;
    }
  }

  for (const c of colliders) {
    if (c.type === 'circle') {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + radius;
      if (d < minD && d > 0.0001) {
        pos.x = c.x + (dx / d) * minD;
        pos.z = c.z + (dz / d) * minD;
      }
    } else if (c.type === 'box') {
      const cx = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < radius && d > 0.0001) {
        pos.x = cx + (dx / d) * radius;
        pos.z = cz + (dz / d) * radius;
      }
    }
  }
}
