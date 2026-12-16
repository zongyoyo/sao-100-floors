/**
 * Floor 042 (Solglass) — 3D World Architecture, Heliostat Optics, Emberglass Basin & Boss Rotunda (MIT)
 * Aligns 1:1 with floors/floor-042/map.yaml and enforces 35% Steel Castle visibility + zero floating props.
 */

import * as THREE from 'three';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { buildGoldenPaddiesAndFoliage } from './paddies-and-foliage.js';

export const WORLD_CONFIG = {
  plazaRadius: 34,
  sundialPos: new THREE.Vector3(0, 0.08, 0),
  kilnForgePos: new THREE.Vector3(12.2, 0.05, -9.8),
  homesteadCenter: new THREE.Vector3(-16.5, 0.12, 24.5),
  cookingPotPos: new THREE.Vector3(-10.2, 0.1, 25.5),
  benchPos: new THREE.Vector3(-2.4, 0.12, 30.8),
  duckBuddyPos: new THREE.Vector3(-12.6, 0.1, 22.8),
  bellOverlookPos: new THREE.Vector3(54.8, 1.0, 0),
  basinCenter: new THREE.Vector3(4, -0.9, 54),
  basinRadius: 24,
  pierPos: new THREE.Vector3(4, 0.18, 35.5),
  gateZ: -48,
  arenaCenter: new THREE.Vector3(0, 0, -112),
  arenaRadius: 33,
  prismTarget: new THREE.Vector3(0, 14.5, -47.5),
};

export function getGroundHeight(x, z) {
  // Boss Rotunda & northern solar corridor are flat at y = 0
  if (z < -42) return 0;

  // East outer-edge cantilever bridge deck
  if (x > 30 && Math.abs(z) < 6.5) {
    return THREE.MathUtils.clamp((x - 30) * 0.08, 0, 1.0);
  }

  // South fishing pier walkway
  if (z > 24 && z < 38.5 && Math.abs(x - 4) < 3.6) {
    return 0.18;
  }

  // Emberglass Basin depression
  const bd = Math.hypot(x - WORLD_CONFIG.basinCenter.x, z - WORLD_CONFIG.basinCenter.z);
  if (bd < WORLD_CONFIG.basinRadius + 6) {
    const t = THREE.MathUtils.smoothstep(bd, WORLD_CONFIG.basinRadius - 4, WORLD_CONFIG.basinRadius + 6);
    return THREE.MathUtils.lerp(-2.2, 0, t);
  }

  // West Slope Heliostat Terraces (smooth stepped incline west of x = -18)
  if (x < -18 && z > -42 && z < 26) {
    const rise = THREE.MathUtils.clamp((-18 - x) / 34, 0, 1);
    const northBonus = THREE.MathUtils.clamp((-z + 10) / 48, 0, 1) * 2.2;
    return rise * 4.4 + northBonus * rise;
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
    () => {
      // Non-blocking: procedural architecture remains grounded even if offline
    }
  );
}

function makeLightBeam(colorHex = 0xffcf6a) {
  const geo = new THREE.CylinderGeometry(0.18, 0.58, 1, 12, 1, true);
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
  const colliders = []; // { type: 'circle', x, z, r } or { type: 'box', minX, maxX, minZ, maxZ }
  const cameraObstructions = [];
  const root = new THREE.Group();
  scene.add(root);

  // 1. Sculpted terrain mesh aligned 1:1 with getGroundHeight(x, z)
  const terrainGeo = new THREE.PlaneGeometry(240, 290, 96, 116);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i) - 25;
    posAttr.setZ(i, vz);
    // Keep outer abyss below cantilever cleanly dropped
    if (vx > 40 && Math.abs(vz) < 60) {
      posAttr.setY(i, -16);
    } else {
      posAttr.setY(i, getGroundHeight(vx, vz));
    }
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, mats.silicaGround);
  terrain.receiveShadow = true;
  root.add(terrain);

  // 2. Central Solglass Plaza & Brass Sundial Disk
  const plazaBase = new THREE.Mesh(new THREE.CylinderGeometry(33.5, 34.5, 0.24, 48), mats.plazaStone);
  plazaBase.position.set(0, -0.06, 0);
  plazaBase.receiveShadow = true;
  root.add(plazaBase);

  const sundial = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.7, 0.08, 48), mats.sundialDisk);
  sundial.position.set(0, 0.05, 0);
  sundial.receiveShadow = true;
  root.add(sundial);

  // Sculpted 3D Brass Sundial Gnomon at Plaza Center (interactive time-of-day dial!)
  const sundialGroup = new THREE.Group();
  const sdBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 0.65, 12), mats.terraceStone);
  sdBase.position.y = 0.36;
  sdBase.castShadow = true;
  const sdRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 24), mats.brassPolished);
  sdRing.position.y = 1.45;
  sdRing.rotation.x = Math.PI / 5;
  const sdNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 2.3, 6), mats.brassPolished);
  sdNeedle.position.set(0, 1.55, -0.15);
  sdNeedle.rotation.x = -0.45;
  const sdCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24),
    new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffa020, emissiveIntensity: 1.3 })
  );
  sdCore.position.y = 1.45;
  sundialGroup.add(sdBase, sdRing, sdNeedle, sdCore);
  root.add(sundialGroup);
  colliders.push({ type: 'circle', x: 0, z: 0, r: 1.55 });

  // Warm Hanging Amber Glass Lanterns under the Steel Dome
  const lanternBulbMat = new THREE.MeshStandardMaterial({ color: 0xffcf70, emissive: 0xff9d2e, emissiveIntensity: 1.8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const lx = Math.cos(a) * 19.5;
    const lz = Math.sin(a) * 19.5;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 7.5, 6), mats.darkIron);
    cord.position.set(lx, 17.5, lz);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), lanternBulbMat);
    lamp.position.set(lx, 13.6, lz);
    root.add(cord, lamp);
  }

  // Pine-Smoke Inn (松煙旅棧) & Artisan Market — Shared 360° Sculpted PBR Tudor Buildings!
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_tavern_blue.glb', 11.5, new THREE.Vector3(21.5, 0.05, 13.0), -Math.PI * 0.72, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_tudor_shop_red.glb', 9.2, new THREE.Vector3(-21.0, 0.05, -14.5), Math.PI * 0.32, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_blacksmith_stall.glb', 4.4, new THREE.Vector3(9.5, 0.05, -14.0), -Math.PI * 0.15, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_market_cart.glb', 3.0, new THREE.Vector3(-8.5, 0.05, 13.5), Math.PI * 0.25, root);
  colliders.push({ type: 'circle', x: 21.5, z: 13.0, r: 5.5 });
  colliders.push({ type: 'circle', x: -21.0, z: -14.5, r: 4.5 });

  // Stone Cooling Aqueduct & Live Mineral Waterfall (Kiln -> Emberglass Basin!)
  const aqGroup = new THREE.Group();
  const aqWaterMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    transparent: true,
    opacity: 0.84,
  });
  for (let z = -4; z <= 31; z += 7) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 1.6), mats.terraceStone);
    pillar.position.set(14.6, 2.6, z);
    pillar.castShadow = true;
    aqGroup.add(pillar);
    colliders.push({ type: 'circle', x: 14.6, z, r: 1.0 });
  }
  const trough = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 38), mats.terraceStone);
  trough.position.set(14.6, 5.4, 14);
  trough.castShadow = true;
  const stream = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 37.5), aqWaterMat);
  stream.position.set(14.6, 5.85, 14);
  const waterfall = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.92, 6.9, 10, 1, true), aqWaterMat);
  waterfall.position.set(14.6, 2.3, 33.2);
  aqGroup.add(trough, stream, waterfall);
  root.add(aqGroup);

  // Ducknight's Sunwarm Homestead — Open-Sided Victorian Brass Glass Conservatory, Tripod Pot & Windmill!
  const farmGroup = new THREE.Group();
  const clearConservatoryGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffe4b3,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
  });
  // Arched Victorian conservatory ribs & raised open-sided pergola columns (clear visibility into all 6 plots!)
  const ribXPositions = [-22.6, -19.0, -15.2, -11.6];
  for (const gx of ribXPositions) {
    for (const gz of [20.2, 28.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.4, 8), mats.brassPolished);
      col.position.set(gx, 1.25, gz);
      col.castShadow = true;
      farmGroup.add(col);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.11, 8, 24, Math.PI), mats.brassPolished);
    arch.position.set(gx, 2.45, 24.5);
    arch.rotation.y = Math.PI / 2;
    farmGroup.add(arch);
  }
  // Ridge beam + warm hanging string lights inside conservatory
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.4, 8), mats.brassPolished);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(-17.1, 6.75, 24.5);
  farmGroup.add(ridge);
  for (let i = 0; i < 5; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternBulbMat);
    bulb.position.set(-21.5 + i * 2.2, 6.15, 24.5);
    farmGroup.add(bulb);
  }
  const greenhouseCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(4.25, 4.25, 11.2, 16, 1, true, Math.PI * 0.14, Math.PI * 0.72),
    clearConservatoryGlass
  );
  greenhouseCanopy.rotation.z = Math.PI / 2;
  greenhouseCanopy.position.set(-17.1, 2.45, 24.5);
  farmGroup.add(greenhouseCanopy);

  // Wooden Windmill Water Pump (tapered timber frame + lattice sails!)
  const millTower = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 1.15, 6.2, 8), mats.pierOak);
  millTower.position.set(-25.2, 3.1, 26.2);
  millTower.castShadow = true;
  farmGroup.add(millTower);
  const millCap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.1, 8), mats.terracottaRoof);
  millCap.position.set(-25.2, 6.6, 26.2);
  farmGroup.add(millCap);
  const millBlades = new THREE.Group();
  millBlades.position.set(-25.2, 5.6, 26.95);
  const millHub = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mats.brassPolished);
  millBlades.add(millHub);
  for (let i = 0; i < 4; i++) {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.8, 0.08), mats.pierOak);
    spar.position.y = 1.4;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.1, 0.04), mats.plasterWall);
    sail.position.set(0.26, 1.65, 0.03);
    const holder = new THREE.Group();
    holder.rotation.z = (i / 4) * Math.PI * 2;
    holder.add(spar, sail);
    millBlades.add(holder);
  }
  farmGroup.add(millBlades);
  colliders.push({ type: 'circle', x: -25.2, z: 26.2, r: 1.3 });

  // Red-Brick Camping Hearth, Wooden Tripod Crane & Steaming Cast-Iron Pot at WORLD_CONFIG.cookingPotPos
  const potGroup = new THREE.Group();
  potGroup.position.copy(WORLD_CONFIG.cookingPotPos);
  const hearth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.34, 0.62, 12), mats.rotundaBrick);
  hearth.position.y = 0.31;
  hearth.castShadow = true;
  const fireEmber = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.55, 7), mats.kilnGlow);
  fireEmber.position.y = 0.78;
  // 3 Wooden tripod poles suspending the pot over the fire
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
  const potLight = new THREE.PointLight(0xff9238, 11, 16);
  potLight.position.y = 1.75;
  // Animated cooking steam puffs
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

  // Cozy Lakeside Rest Bench (sit & relax!)
  const benchGroup = new THREE.Group();
  benchGroup.position.copy(WORLD_CONFIG.benchPos);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.72), mats.pierOak);
  seat.position.y = 0.52;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.12), mats.pierOak);
  back.position.set(0, 0.86, -0.32);
  benchGroup.add(seat, back);
  farmGroup.add(benchGroup);
  root.add(farmGroup);

  // Cute Sculpted 3D Duck Companion "暖羽 (Warmfeather)" near Ducknight + 2 Basin Swimming Ducks!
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

  const swimDucks = [buildDuck(0.95), buildDuck(0.88)];
  swimDucks.forEach((d) => root.add(d));

  // Soaring Birds Gliding across the Amber Sky & Cloud Sea!
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2c241c, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), birdMat);
    lw.position.x = -0.32;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), birdMat);
    rw.position.x = 0.32;
    bg.add(lw, rw);
    root.add(bg);
    birds.push({ group: bg, lw, rw, angle: (i / 7) * Math.PI * 2, rad: 34 + (i % 3) * 14, y: 26 + (i % 3) * 5, speed: 0.28 + i * 0.03 });
  }

  // 3. 35% Steel Castle Visibility: Riveted Steel Ribbed Amber-Glass Market Dome
  const domeGroup = new THREE.Group();
  const archCount = 6;
  const domeRadius = 29;
  for (let i = 0; i < archCount; i++) {
    const angle = (i / archCount) * Math.PI + Math.PI / 12;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(domeRadius, 0.55, 8, 36, Math.PI),
      mats.rivetedSteel
    );
    arch.rotation.y = angle;
    arch.position.y = 0.2;
    arch.castShadow = true;
    arch.receiveShadow = true;
    domeGroup.add(arch);
    cameraObstructions.push(arch);

    // Base stone-steel piers grounded at y=0
    for (const s of [-1, 1]) {
      const px = Math.cos(angle) * domeRadius * s;
      const pz = -Math.sin(angle) * domeRadius * s;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.2, 2.4), mats.terraceStone);
      pier.position.set(px, 2.1, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      domeGroup.add(pier);
      colliders.push({ type: 'circle', x: px, z: pz, r: 1.5 });
    }
  }

  // Amber stained-glass canopy ring overhead (partial dome for open sky sightlines)
  const amberCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(domeRadius - 0.35, 32, 14, 0, Math.PI * 2, 0.22, 0.62),
    mats.amberGlass
  );
  amberCanopy.position.y = 0.2;
  domeGroup.add(amberCanopy);

  // Steel oculus crown ring at zenith
  const oculus = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.48, 10, 32), mats.rivetedSteel);
  oculus.rotation.x = Math.PI / 2;
  oculus.position.y = domeRadius - 0.6;
  domeGroup.add(oculus);
  root.add(domeGroup);

  // 4. Overhead Floor 43 Underside Steel Trusses (visible from plaza & cantilever — Act V 35% steel anchor!)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.position.set(0, 76, -15);
  const ringGirder = new THREE.Mesh(new THREE.TorusGeometry(84, 2.2, 8, 48), mats.darkIron);
  ringGirder.rotation.x = Math.PI / 2;
  ceilingGroup.add(ringGirder);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(168, 2.4, 2.6), mats.darkIron);
    beam.rotation.y = a;
    ceilingGroup.add(beam);
  }
  // Vertical edge suspension struts near East Cantilever
  for (const zOff of [-28, 0, 28]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 92, 2.2), mats.darkIron);
    strut.position.set(66, -34, zOff);
    ceilingGroup.add(strut);
  }
  root.add(ceilingGroup);

  // 5. Teleport Gate Arch (South-Center of Plaza) + Shared GLB Landmarks
  loadSharedGlbAnchored('../../shared/models/landmarks/landmark_teleport_gate_arch.glb', 12.0, new THREE.Vector3(0, 0.06, 20.5), 0, root);
  colliders.push({ type: 'circle', x: -4.2, z: 20.5, r: 1.4 });
  colliders.push({ type: 'circle', x: 4.2, z: 20.5, r: 1.4 });

  // Old Kiln Glassworks (East-North of Plaza — Karlos's Workshop)
  const kilnGroup = new THREE.Group();
  kilnGroup.position.set(17.5, 0, -10.5);
  const kilnBody = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.4, 8.2), mats.plasterWall);
  kilnBody.position.y = 2.7;
  kilnBody.castShadow = true;
  kilnBody.receiveShadow = true;
  kilnGroup.add(kilnBody);
  cameraObstructions.push(kilnBody);

  const kilnRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.6, 4), mats.terracottaRoof);
  kilnRoof.position.y = 7.2;
  kilnRoof.rotation.y = Math.PI / 4;
  kilnRoof.castShadow = true;
  kilnGroup.add(kilnRoof);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 12.5, 12), mats.rotundaBrick);
  chimney.position.set(3.2, 6.25, -2.5);
  chimney.castShadow = true;
  kilnGroup.add(chimney);

  const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 0.5), mats.kilnGlow);
  furnaceCore.position.set(-4.6, 1.4, 0.6);
  kilnGroup.add(furnaceCore);

  const kilnLight = new THREE.PointLight(0xff7d2a, 16, 24, 1.6);
  kilnLight.position.set(12.2, 2.2, -9.8);
  root.add(kilnLight);
  root.add(kilnGroup);
  colliders.push({ type: 'box', minX: 12.5, maxX: 22.5, minZ: -14.8, maxZ: -6.2 });

  // Cloud-Sail Caravan Optical Filter Booth (West-South Plaza — Sana's Station)
  const boothGroup = new THREE.Group();
  boothGroup.position.set(-15.5, 0, 8.0);
  const boothDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 5.2), mats.pierOak);
  boothDeck.position.y = 0.18;
  boothDeck.receiveShadow = true;
  boothGroup.add(boothDeck);
  for (const [px, pz] of [[-3.1, -2.3], [3.1, -2.3], [-3.1, 2.3], [3.1, 2.3]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), mats.brassPolished);
    post.position.set(px, 1.9, pz);
    boothGroup.add(post);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 5.6), mats.terracottaRoof);
  awning.position.y = 3.7;
  awning.castShadow = true;
  boothGroup.add(awning);

  // The 4 colored F049 Lantern-Pass filter panes on display! (Amber / Indigo / Cyan / Crimson)
  const filterColors = [0xf59e0b, 0x4f46e5, 0x06b6d4, 0xe11d48];
  filterColors.forEach((hex, idx) => {
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.95, 0.08),
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.75, roughness: 0.15, transparent: true, opacity: 0.88 })
    );
    pane.position.set(-1.65 + idx * 1.1, 1.65, -1.8);
    boothGroup.add(pane);
  });
  root.add(boothGroup);
  colliders.push({ type: 'box', minX: -18.8, maxX: -12.2, minZ: 5.5, maxZ: 10.6 });

  // Shared decorative GLBs around plaza (zero duplicated binaries!)
  loadSharedGlbAnchored('../floor-001/models/env/env_gothic_brazier.glb', 2.4, new THREE.Vector3(-8.5, 0.05, -15.5), 0, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_gothic_brazier.glb', 2.4, new THREE.Vector3(8.5, 0.05, -15.5), 0, root);
  loadSharedGlbAnchored('../floor-001/models/env/env_bench_planter.glb', 1.6, new THREE.Vector3(11.5, 0.05, 11.5), -Math.PI / 4, root);
  loadSharedGlbAnchored('../../shared/models/props/prop_guild_quest_board.glb', 2.8, new THREE.Vector3(-10.5, 0.05, -10.5), Math.PI / 5, root);

  // 6. West Slope Heliostat Terraces — 3 Interactive Brass Mirrors + Real-Time Volumetric Light Beams
  const mirrorDefs = [
    { id: 'heliostat-01', name: '一號主定日鏡（南階）', pos: new THREE.Vector3(-34, 0, 9.5), initialOffsetDeg: -45 },
    { id: 'heliostat-02', name: '二號主定日鏡（中階）', pos: new THREE.Vector3(-42, 0, -10), initialOffsetDeg: 60 },
    { id: 'heliostat-03', name: '三號主定日鏡（裂紋主鏡・北階）', pos: new THREE.Vector3(-32, 0, -28), initialOffsetDeg: -75 },
  ];

  const heliostats = mirrorDefs.map((def, idx) => {
    const gy = getGroundHeight(def.pos.x, def.pos.z);
    const group = new THREE.Group();
    group.position.set(def.pos.x, gy, def.pos.z);

    // Grounded octagonal stone plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.4, 8), mats.terraceStone);
    plinth.position.y = 0.2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Brass worm-gear pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 2.2, 12), mats.brassPolished);
    ped.position.y = 1.9;
    ped.castShadow = true;
    group.add(ped);

    // Rotating mirror yoke & reflective mirror dish
    const pivot = new THREE.Group();
    pivot.position.y = 3.4;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 0.24), mats.brassPolished);
    frame.castShadow = true;
    pivot.add(frame);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.1), mats.mirrorSurface.clone());
    glass.position.z = 0.14;
    pivot.add(glass);

    // Crack line detail on Mirror #3
    if (idx === 2) {
      const crack = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.9, 0.04),
        new THREE.MeshBasicMaterial({ color: 0x3a1c08 })
      );
      crack.position.set(0.25, 0, 0.16);
      crack.rotation.z = 0.28;
      pivot.add(crack);
    }

    const beam = makeLightBeam(0xffd26a);
    beam.position.set(0, 0, 0.2);
    pivot.add(beam);

    // Status beacon gem on top of frame
    const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff5500, emissiveIntensity: 1.5 });
    const indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), indicatorMat);
    indicator.position.y = 1.75;
    pivot.add(indicator);

    group.add(pivot);
    root.add(group);
    colliders.push({ type: 'circle', x: def.pos.x, z: def.pos.z, r: 2.6 });

    // Compute exact yaw toward the Northern Solar Shaft Prism
    const toPrism = new THREE.Vector3().subVectors(WORLD_CONFIG.prismTarget, new THREE.Vector3(def.pos.x, gy + 3.4, def.pos.z));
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
      const alignedNow = Math.abs(((state.offsetDeg % 360) + 540) % 360 - 180) <= 180 && Math.abs(state.offsetDeg) <= 12;
      state.aligned = alignedNow;
      beam.scale.set(alignedNow ? 1.3 : 0.85, alignedNow ? 1.3 : 0.85, alignedNow ? state.distToPrism : 26);
      beam.material.color.setHex(alignedNow ? 0xffe694 : 0xffaa44);
      beam.material.opacity = alignedNow ? 0.56 : 0.24;
      indicatorMat.color.setHex(alignedNow ? 0x34e0a1 : 0xff8833);
      indicatorMat.emissive.setHex(alignedNow ? 0x22c55e : 0xff5500);
    };
    state.syncTransform = syncTransform;
    syncTransform();
    return state;
  });

  // Ambient decorative terrace heliostats with grounded brass posts (InstancedMesh for 60 FPS!)
  const decoMirrorGeo = new THREE.BoxGeometry(1.7, 1.2, 0.16);
  const decoPostGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.9, 6);
  const decoMirrorInst = new THREE.InstancedMesh(decoMirrorGeo, mats.brassPolished, 16);
  const decoPostInst = new THREE.InstancedMesh(decoPostGeo, mats.terraceStone, 16);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const mx = -50.5 - (i % 2) * 3.5;
    const mz = -32 + Math.floor(i / 2) * 8.2;
    const gy = getGroundHeight(mx, mz);
    dummy.position.set(mx, gy + 0.85, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    decoPostInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(mx, gy + 2.05, mz);
    dummy.lookAt(WORLD_CONFIG.prismTarget);
    dummy.updateMatrix();
    decoMirrorInst.setMatrixAt(i, dummy.matrix);
  }
  decoMirrorInst.castShadow = true;
  decoPostInst.castShadow = true;
  root.add(decoPostInst, decoMirrorInst);

  // Build Golden Mirror-Paddy Terraces (7,000+ GPU wind-swaying rice stalks) + Sculpted Multi-Lobe Trees & Rim Hills!
  const paddies = buildGoldenPaddiesAndFoliage(
    root,
    mats,
    getGroundHeight,
    WORLD_CONFIG.basinCenter,
    WORLD_CONFIG.basinRadius,
    heliostats
  );

  // 7. South Emberglass Basin (Warm 25.5°C Mineral Lake + Wooden Fishing Pier + Swimming Fish)
  const waterGeo = new THREE.CircleGeometry(WORLD_CONFIG.basinRadius, 48);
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
        p.y += sin(p.x * 0.45 + uTime * 1.6) * 0.04 + cos(p.z * 0.38 - uTime * 1.2) * 0.03;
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
        vec3 col = mix(uDeep, uShallow, smoothstep(0.12, 0.96, dist));
        float w1 = sin(vWorld.x * 0.72 + vWorld.z * 0.44 + uTime * 1.65);
        float w2 = sin(vWorld.x * 0.38 - vWorld.z * 0.95 - uTime * 1.25);
        float w3 = sin((vWorld.x - vWorld.z) * 1.35 + uTime * 2.1);
        float ripple = (w1 + w2 * 0.8 + w3 * 0.45) / 2.25;
        float glint = smoothstep(0.58, 0.94, ripple);
        col += uSunGlow * glint * 0.28;
        float mist = smoothstep(0.50, 1.0, dist) * 0.22;
        col = mix(col, vec3(0.95, 0.86, 0.74), mist);
        gl_FragColor = vec4(col, 0.86);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.copy(WORLD_CONFIG.basinCenter);
  root.add(waterMesh);

  // Wooden Fishing Pier
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.32, 13.5), mats.pierOak);
  pierDeck.position.set(4.0, 0.02, 31.5);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  root.add(pierDeck);
  for (const px of [1.2, 6.8]) {
    for (const pz of [26.5, 31.5, 36.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.2, 8), mats.pierOak);
      post.position.set(px, -0.6, pz);
      root.add(post);
    }
  }
  // Old Gen's warm oil lantern (glows brighter once Gilded Trout quest completes)
  const pierLanternMat = new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff8c24, emissiveIntensity: 0.7 });
  const pierLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), pierLanternMat);
  pierLantern.position.set(6.8, 1.45, 36.8);
  root.add(pierLantern);
  const pierLight = new THREE.PointLight(0xffaa44, 6, 14);
  pierLight.position.set(6.8, 1.5, 36.8);
  root.add(pierLight);

  // Animated swimming fish silhouettes under Emberglass Basin
  const fishGroup = new THREE.Group();
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xffc86b, emissive: 0x995210, emissiveIntensity: 0.45, roughness: 0.25 });
  const swimmingFish = [];
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 6), fishMat);
    f.rotation.x = Math.PI / 2;
    const angle = (i / 8) * Math.PI * 2;
    const rad = 5 + (i % 3) * 4.5;
    fishGroup.add(f);
    swimmingFish.push({ mesh: f, angle, rad, speed: 0.22 + (i % 3) * 0.09 });
  }
  root.add(fishGroup);

  // 8. East Outer-Edge Steel Cantilever Bridge (35% Steel Visibility Overlook!)
  const bridgeGroup = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, 8.2), mats.rivetedSteel);
  bridgeDeck.position.set(44, 0.8, 0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  bridgeGroup.add(bridgeDeck);
  for (const side of [-3.9, 3.9]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(28, 1.1, 0.22), mats.darkIron);
    rail.position.set(44, 1.55, side);
    bridgeGroup.add(rail);
  }
  const endRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.2, 8.2), mats.darkIron);
  endRail.position.set(57.9, 1.6, 0);
  bridgeGroup.add(endRail);

  // High-Altitude Brass Cloud-Sea Wind-Bell at East Cantilever Overlook (interactive landmark!)
  const bellArch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.14, 8, 20, Math.PI), mats.brassPolished);
  bellArch.position.set(55.4, 1.9, 0);
  bellArch.rotation.y = Math.PI / 2;
  const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.95, 12), mats.brassPolished);
  bellBody.position.set(55.4, 2.7, 0);
  bridgeGroup.add(bellArch, bellBody);
  root.add(bridgeGroup);

  // Drifting sea of clouds below the eastern rim
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf7e6cf, transparent: true, opacity: 0.28, depthWrite: false });
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const cl = new THREE.Mesh(new THREE.CircleGeometry(14 + (i % 4) * 5, 16), cloudMat);
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(72 + (i % 3) * 18, -14 - (i % 2) * 4, -55 + i * 11);
    root.add(cl);
    clouds.push(cl);
  }

  // 9. North Solar Shaft Corridor & Bimetallic Thermal Gate (z = -48)
  const shaftGroup = new THREE.Group();
  // Hexagonal steel portal frame
  for (const sx of [-5.8, 5.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.6, 17, 6.0), mats.rivetedSteel);
    col.position.set(sx, 8.5, -48);
    col.castShadow = true;
    col.receiveShadow = true;
    shaftGroup.add(col);
    cameraObstructions.push(col);
    colliders.push({ type: 'box', minX: sx - 1.4, maxX: sx + 1.4, minZ: -51.5, maxZ: -44.5 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.2, 6.4), mats.rivetedSteel);
  lintel.position.set(0, 16.2, -48);
  lintel.castShadow = true;
  shaftGroup.add(lintel);

  // Bimetallic Thermal Receiver Prism above the gate
  const prismMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.3,
  });
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.75), prismMat);
  prism.position.copy(WORLD_CONFIG.prismTarget);
  shaftGroup.add(prism);

  // Twin Bronze Doors (physically swing open when all 3 heliostats lock!)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-4.4, 0, -48);
  const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.35, 11.2, 0.7), mats.brassPolished);
  leftLeaf.position.set(2.18, 5.6, 0);
  leftLeaf.castShadow = true;
  leftLeaf.receiveShadow = true;
  leftDoorPivot.add(leftLeaf);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(4.4, 0, -48);
  const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.35, 11.2, 0.7), mats.brassPolished);
  rightLeaf.position.set(-2.18, 5.6, 0);
  rightLeaf.castShadow = true;
  rightLeaf.receiveShadow = true;
  rightDoorPivot.add(rightLeaf);
  shaftGroup.add(leftDoorPivot, rightDoorPivot);

  // Corridor side walls from z = -51 to z = -79
  for (const sx of [-6.4, 6.4]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 13.5, 29), mats.terraceStone);
    wall.position.set(sx, 6.75, -65.5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    shaftGroup.add(wall);
    cameraObstructions.push(wall);
  }
  root.add(shaftGroup);

  // 10. Boss Arena — The Solar Kiln-Heart Rotunda (Ø68 m, center = [0, 0, -112])
  const arenaGroup = new THREE.Group();
  arenaGroup.position.copy(WORLD_CONFIG.arenaCenter);

  const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_CONFIG.arenaRadius + 1, WORLD_CONFIG.arenaRadius + 1.5, 0.3, 48), mats.rotundaBrick);
  arenaFloor.position.y = -0.15;
  arenaFloor.receiveShadow = true;
  arenaGroup.add(arenaFloor);

  const hearthRing = new THREE.Mesh(new THREE.RingGeometry(8.5, 11.2, 36), mats.brassPolished);
  hearthRing.rotation.x = -Math.PI / 2;
  hearthRing.position.y = 0.04;
  arenaGroup.add(hearthRing);

  // Rotunda perimeter wall segments with South Entrance opening & North Exit to Floor 43
  const wallSegs = 24;
  for (let i = 0; i < wallSegs; i++) {
    const a = (i / wallSegs) * Math.PI * 2;
    // Leave south entrance (a ≈ PI/2 in atan2(z,x) => sin(a) > 0.92) & north stair exit
    const wx = Math.cos(a) * WORLD_CONFIG.arenaRadius;
    const wz = Math.sin(a) * WORLD_CONFIG.arenaRadius;
    if (wz > 30.2 && Math.abs(wx) < 6.5) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(9.4, 22, 2.2), mats.rotundaBrick);
    seg.position.set(wx, 11, wz);
    seg.rotation.y = -a + Math.PI / 2;
    seg.castShadow = true;
    seg.receiveShadow = true;
    arenaGroup.add(seg);
    cameraObstructions.push(seg);
  }

  // Skylight steel ribs + 3 Phase-2 sun shafts
  const sunShafts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(WORLD_CONFIG.arenaRadius, 0.7, 8, 28, Math.PI), mats.rivetedSteel);
    rib.position.y = 21.5;
    rib.rotation.y = a;
    arenaGroup.add(rib);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 5.2, 28, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffdf88,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    shaft.position.set(Math.cos(a) * 14, 14, Math.sin(a) * 14);
    arenaGroup.add(shaft);
    sunShafts.push(shaft);
  }

  // 3 Interactive Outer-Ring Deflector Mirrors inside Boss Arena (for Phase 2 Steam Rupture!)
  const arenaMirrors = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const mx = Math.cos(a) * 24.5;
    const mz = Math.sin(a) * 24.5;
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.3, 8), mats.terraceStone);
    base.position.y = 0.65;
    mg.add(base);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.24), mats.brassPolished);
    dish.position.y = 2.6;
    dish.lookAt(0, 2.8, 0);
    mg.add(dish);

    const readyRingMat = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const readyRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.5, 24), readyRingMat);
    readyRing.rotation.x = -Math.PI / 2;
    readyRing.position.y = 0.08;
    mg.add(readyRing);

    const beam = makeLightBeam(0xffe88c);
    beam.position.set(0, 2.6, 0);
    beam.visible = false;
    mg.add(beam);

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

  // Northern Exit Spiral Steel Staircase to Floor 43 (illuminates on Boss Clear)
  const exitPortalMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.2,
  });
  const exitPortal = new THREE.Mesh(new THREE.BoxGeometry(6.5, 8.5, 0.4), exitPortalMat);
  exitPortal.position.set(0, 4.25, -31.8);
  arenaGroup.add(exitPortal);

  root.add(arenaGroup);

  // Ambient floating amber dust & basin mist motes
  const moteCount = 260;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 110;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 14;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 140 - 15;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffd584, size: 0.22, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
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
    ringCantileverBell() {
      bellSwingTimer = 3.2;
    },
    triggerDuckHappy() {
      duckBuddy.userData.happyTimer = 2.6;
    },
    setGateUnlocked(open) {
      this._gateTarget = open ? 1 : 0;
    },
    isGateOpen() {
      return gateOpenProgress > 0.7;
    },
    _gateTarget: 0,
    update(dt, t, { bossPhase = 0, bossDefeated = false, rareFishCaught = false } = {}) {
      waterMat.uniforms.uTime.value = t;
      paddies.update(t);
      prism.rotation.y = t * 0.8;
      sdCore.rotation.y = -t * 1.1;
      millBlades.rotation.z -= dt * 1.15;
      waterfall.material.emissiveIntensity = 0.35 + Math.sin(t * 7.0) * 0.12;
      fireEmber.scale.set(1 + Math.sin(t * 11) * 0.08, 0.85 + Math.sin(t * 14) * 0.2, 1 + Math.cos(t * 10) * 0.08);
      for (const sp of steamPuffs) {
        const cyc = (t * 0.38 + sp.phase) % 1;
        sp.mesh.position.set(Math.sin(t * 2 + sp.phase * 6) * 0.22, 1.6 + cyc * 2.4, Math.cos(t * 1.8 + sp.phase * 6) * 0.18);
        sp.mesh.scale.setScalar(0.6 + cyc * 1.3);
      }

      // Bell swing animation
      if (bellSwingTimer > 0) {
        bellSwingTimer = Math.max(0, bellSwingTimer - dt);
        bellBody.rotation.z = Math.sin(t * 14) * 0.35 * (bellSwingTimer / 3.2);
      } else {
        bellBody.rotation.z = Math.sin(t * 1.8) * 0.04;
      }

      // Animate Ducknight's buddy "暖羽" (waddles & flaps happily when fed!)
      if (duckBuddy.userData.happyTimer > 0) {
        duckBuddy.userData.happyTimer = Math.max(0, duckBuddy.userData.happyTimer - dt);
        duckBuddy.rotation.y += dt * 7.5;
        duckBuddy.position.y = WORLD_CONFIG.duckBuddyPos.y + Math.abs(Math.sin(t * 14)) * 0.35;
        duckBuddy.userData.lWing.rotation.z = Math.sin(t * 24) * 0.8;
        duckBuddy.userData.rWing.rotation.z = -Math.sin(t * 24) * 0.8;
      } else {
        const orbit = t * 0.55;
        duckBuddy.position.set(
          WORLD_CONFIG.duckBuddyPos.x + Math.cos(orbit) * 1.1,
          WORLD_CONFIG.duckBuddyPos.y + Math.abs(Math.sin(t * 5)) * 0.04,
          WORLD_CONFIG.duckBuddyPos.z + Math.sin(orbit) * 1.1
        );
        duckBuddy.rotation.y = -orbit;
        duckBuddy.userData.lWing.rotation.z = 0;
        duckBuddy.userData.rWing.rotation.z = 0;
      }

      // Swimming basin ducks
      swimDucks.forEach((d, idx) => {
        const a = t * (0.24 + idx * 0.08) + idx * 2.4;
        const r = 8.5 + idx * 4.0;
        d.position.set(WORLD_CONFIG.basinCenter.x + Math.cos(a) * r, -0.92 + Math.sin(t * 3 + idx) * 0.03, WORLD_CONFIG.basinCenter.z + Math.sin(a) * r);
        d.rotation.y = -a;
      });

      // Soaring birds
      for (const b of birds) {
        b.angle += b.speed * dt * (bellSwingTimer > 0 ? 1.8 : 1.0);
        b.group.position.set(Math.cos(b.angle) * b.rad + 14, b.y + Math.sin(t * 1.4 + b.angle) * 1.5, Math.sin(b.angle) * b.rad);
        b.group.rotation.y = -b.angle;
        const flap = Math.sin(t * 7.5 + b.angle * 3) * 0.45;
        b.lw.rotation.z = flap;
        b.rw.rotation.z = -flap;
      }

      // Animate swimming fish
      for (const f of swimmingFish) {
        f.angle += f.speed * dt;
        const fx = WORLD_CONFIG.basinCenter.x + Math.cos(f.angle) * f.rad;
        const fz = WORLD_CONFIG.basinCenter.z + Math.sin(f.angle) * f.rad;
        f.mesh.position.set(fx, -1.25, fz);
        f.mesh.rotation.y = -f.angle;
      }

      // Drift rim clouds
      for (const cl of clouds) {
        cl.position.z += dt * 1.4;
        if (cl.position.z > 75) cl.position.z = -55;
      }

      // Gently drift amber dust motes
      motes.position.y = Math.sin(t * 0.45) * 0.6;

      // Smoothly swing bronze Boss doors open when all 3 heliostats lock
      gateOpenProgress = THREE.MathUtils.lerp(gateOpenProgress, this._gateTarget, Math.min(1, dt * 2.4));
      leftDoorPivot.rotation.y = -gateOpenProgress * 1.32;
      rightDoorPivot.rotation.y = gateOpenProgress * 1.32;

      const alignedCount = heliostats.filter((h) => h.aligned).length;
      prismMat.emissiveIntensity = 0.4 + alignedCount * 0.85;
      kilnLight.intensity = 14 + alignedCount * 7 + Math.sin(t * 5.2) * 2.2;
      furnaceCore.material.emissiveIntensity = 1.2 + alignedCount * 0.8;

      // Pier lantern brightens after Gilded Trout quest
      pierLanternMat.emissiveIntensity = rareFishCaught ? 2.6 : 0.7;
      pierLight.intensity = rareFishCaught ? 16 : 6;

      // Boss arena skylights illuminate in Phase 2+
      const targetShaftOpacity = bossPhase >= 2 ? 0.22 : 0.04;
      for (const sh of sunShafts) {
        sh.material.opacity = THREE.MathUtils.lerp(sh.material.opacity, targetShaftOpacity, Math.min(1, dt * 2.0));
      }

      // Arena mirrors cooldown & beam decay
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

      // Exit portal glow on victory
      exitPortalMat.emissiveIntensity = bossDefeated ? 2.4 + Math.sin(t * 4) * 0.5 : 0;
      exitPortalMat.opacity = bossDefeated ? 0.82 : 0.16;
    },
  };
}

export function resolveHorizontalCollision(pos, radius, colliders, gateOpen) {
  // World perimeter clamp
  pos.x = THREE.MathUtils.clamp(pos.x, -56, 56.5);
  pos.z = THREE.MathUtils.clamp(pos.z, -143, 66);

  // Prevent walking into deep lake water outside pier
  const bd = Math.hypot(pos.x - WORLD_CONFIG.basinCenter.x, pos.z - WORLD_CONFIG.basinCenter.z);
  const onPier = pos.z > 23.5 && pos.z < 38.2 && Math.abs(pos.x - 4) < 3.2;
  if (!onPier && bd < WORLD_CONFIG.basinRadius - 1.5) {
    const nx = (pos.x - WORLD_CONFIG.basinCenter.x) / (bd || 1);
    const nz = (pos.z - WORLD_CONFIG.basinCenter.z) / (bd || 1);
    pos.x = WORLD_CONFIG.basinCenter.x + nx * (WORLD_CONFIG.basinRadius - 1.5);
    pos.z = WORLD_CONFIG.basinCenter.z + nz * (WORLD_CONFIG.basinRadius - 1.5);
  }

  // Keep player on East Cantilever Bridge if east of plaza rim
  if (pos.x > 33) {
    pos.z = THREE.MathUtils.clamp(pos.z, -3.4, 3.4);
  }

  // Northern Solar Shaft Gate barrier until unlocked
  if (!gateOpen && pos.z < WORLD_CONFIG.gateZ + 1.4 && Math.abs(pos.x) < 6.5) {
    pos.z = WORLD_CONFIG.gateZ + 1.4;
  }

  // Corridor side walls between plaza and arena
  if (pos.z < -49 && pos.z > -80) {
    pos.x = THREE.MathUtils.clamp(pos.x, -5.0, 5.0);
  }

  // Boss Rotunda circular wall clamp
  if (pos.z <= -80) {
    const dx = pos.x - WORLD_CONFIG.arenaCenter.x;
    const dz = pos.z - WORLD_CONFIG.arenaCenter.z;
    const d = Math.hypot(dx, dz);
    const maxR = WORLD_CONFIG.arenaRadius - 1.6;
    if (d > maxR && !(dz > 28 && Math.abs(dx) < 5.2)) {
      pos.x = WORLD_CONFIG.arenaCenter.x + (dx / d) * maxR;
      pos.z = WORLD_CONFIG.arenaCenter.z + (dz / d) * maxR;
    }
  }

  // Circle & box colliders (smooth sliding)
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
