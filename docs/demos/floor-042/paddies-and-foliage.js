/**
 * Floor 042 (Solglass) — Grand 8-Tier Golden Mirror-Paddy Terraces, Hilltop Tea Pavilion,
 * Animated Silica Ore Cableway & Wide-Scale Sculpted Multi-Lobe Forest (MIT)
 */

import * as THREE from 'three';

function createGoldenRiceShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(0x2d6e2e) },   // Lush emerald-green stems & lower blades!
      uStemColor: { value: new THREE.Color(0x63a637) },   // Fresh sunlit lime-green mid-leaves
      uMidColor: { value: new THREE.Color(0xe5b535) },    // Ripening golden rice panicle
      uTipColor: { value: new THREE.Color(0xffea8a) },    // Sunlit warm amber grain tips
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vHeight;
      varying float vShade;
      void main() {
        vHeight = clamp(position.y / 1.42, 0.0, 1.0);
        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float phase = worldBase.x * 0.14 + worldBase.z * 0.11;
        float gust = sin(uTime * 1.85 + phase) * 0.65 + sin(uTime * 3.1 + phase * 1.7) * 0.35;
        vec3 pos = position;
        float bend = vHeight * vHeight;
        pos.x += (0.14 + gust * 0.25) * bend;
        pos.z += (0.08 + gust * 0.15) * bend;
        pos.y -= 0.09 * bend;
        vShade = 0.76 + 0.24 * (gust * 0.5 + 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uStemColor;
      uniform vec3 uMidColor;
      uniform vec3 uTipColor;
      varying float vHeight;
      varying float vShade;
      void main() {
        vec3 col = mix(uBaseColor, uStemColor, smoothstep(0.0, 0.44, vHeight));
        col = mix(col, uMidColor, smoothstep(0.42, 0.74, vHeight));
        col = mix(col, uTipColor, smoothstep(0.74, 1.0, vHeight));
        gl_FragColor = vec4(col * vShade, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

function buildRiceTuftGeometry() {
  const positions = [];
  const stalks = [
    { ox: 0.0, oz: 0.0, a: 0.0, lean: 0.15, h: 1.40 },
    { ox: 0.15, oz: 0.08, a: 0.9, lean: 0.25, h: 1.30 },
    { ox: -0.15, oz: 0.09, a: 1.9, lean: 0.27, h: 1.34 },
    { ox: 0.13, oz: -0.13, a: 2.8, lean: 0.23, h: 1.26 },
    { ox: -0.14, oz: -0.12, a: 3.9, lean: 0.26, h: 1.32 },
    { ox: 0.02, oz: 0.17, a: 4.8, lean: 0.28, h: 1.24 },
    { ox: -0.04, oz: -0.17, a: 5.6, lean: 0.25, h: 1.28 },
  ];
  for (const st of stalks) {
    const ca = Math.cos(st.a);
    const sa = Math.sin(st.a);
    const dx = Math.cos(st.a + 0.5) * st.lean;
    const dz = Math.sin(st.a + 0.5) * st.lean;
    const w0 = 0.10;
    const w1 = 0.072;
    const h1 = st.h * 0.62;
    const h2 = st.h;
    positions.push(
      st.ox - w0 * ca, 0, st.oz - w0 * sa,
      st.ox + w0 * ca, 0, st.oz + w0 * sa,
      st.ox + dx * 0.45 + w1 * ca, h1, st.oz + dz * 0.45 + w1 * sa,
      st.ox - w0 * ca, 0, st.oz - w0 * sa,
      st.ox + dx * 0.45 + w1 * ca, h1, st.oz + dz * 0.45 + w1 * sa,
      st.ox + dx * 0.45 - w1 * ca, h1, st.oz + dz * 0.45 - w1 * sa,
      st.ox + dx * 0.45 - w1 * 1.3 * ca, h1, st.oz + dz * 0.45 - w1 * 1.3 * sa,
      st.ox + dx * 0.45 + w1 * 1.3 * ca, h1, st.oz + dz * 0.45 + w1 * 1.3 * sa,
      st.ox + dx * 1.38, h2, st.oz + dz * 1.38
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildScarecrow(mats) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.3, 6), mats.pierOak);
  post.position.y = 1.15;
  post.castShadow = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 6), mats.pierOak);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.65;
  const coat = new THREE.Mesh(
    new THREE.ConeGeometry(0.44, 0.94, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 })
  );
  coat.position.y = 1.38;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.20, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.88 })
  );
  head.position.y = 2.0;
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xe3bd62, roughness: 0.86 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.49, 0.05, 12), hatMat);
  brim.position.y = 2.14;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 10), hatMat);
  crown.position.y = 2.28;
  g.add(post, bar, coat, head, brim, crown);
  return g;
}

export function buildGoldenPaddiesAndFoliage(root, mats, getGroundHeight, basinCenter, basinRadius, heliostats) {
  const paddyGroup = new THREE.Group();
  root.add(paddyGroup);

  // 1. Grand 8-Tier Stepped Emerald-and-Gold Mirror-Paddy Valley (x: -116..-36, z: -38..42)
  const mirrorWaterMat = new THREE.MeshStandardMaterial({
    color: 0x5ba89e,
    emissive: 0x265e54,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.68,
    transparent: true,
    opacity: 0.84,
  });
  const bundMat = new THREE.MeshStandardMaterial({ color: 0x4b7f36, roughness: 0.88 });

  const tierDefs = [
    { x0: -48, x1: -37, z0: -32, z1: 30, yOff: 0.08 },
    { x0: -59, x1: -49, z0: -36, z1: 34, yOff: 0.10 },
    { x0: -70, x1: -60, z0: -38, z1: 36, yOff: 0.10 },
    { x0: -81, x1: -71, z0: -40, z1: 38, yOff: 0.12 },
    { x0: -92, x1: -82, z0: -40, z1: 36, yOff: 0.12 },
    { x0: -103, x1: -93, z0: -38, z1: 32, yOff: 0.12 },
    { x0: -115, x1: -104, z0: -34, z1: 26, yOff: 0.12 },
    // Southern terrace connecting Homestead to the golden rice valley
    { x0: -72, x1: -44, z0: 39, z1: 58, yOff: 0.10 },
  ];

  const clearZones = [
    ...heliostats.map((h) => ({ x: h.worldPos.x, z: h.worldPos.z, r: 6.2 })),
    { x: -78, z: 12, r: 6.8 }, // Hilltop Rice-View Tea Pavilion
  ];

  for (const tier of tierDefs) {
    const cx = (tier.x0 + tier.x1) * 0.5;
    const cz = (tier.z0 + tier.z1) * 0.5;
    const w = tier.x1 - tier.x0;
    const len = tier.z1 - tier.z0;
    const gy = getGroundHeight(cx, cz);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, len), mats.terraceStone);
    wall.position.set(tier.x1 + 0.2, gy - 0.55, cz);
    wall.receiveShadow = true;
    wall.castShadow = true;
    paddyGroup.add(wall);

    const bund = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, len + 0.4), bundMat);
    bund.position.set(tier.x1 - 0.1, gy + 0.36, cz);
    bund.receiveShadow = true;
    paddyGroup.add(bund);

    const waterStrip = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, len - 0.6), mirrorWaterMat);
    waterStrip.rotation.x = -Math.PI / 2;
    waterStrip.position.set(cx, gy + tier.yOff + 0.15, cz);
    waterStrip.receiveShadow = true;
    paddyGroup.add(waterStrip);
  }

  // Long wooden sluice footpaths spanning the grand valley
  for (const sz of [-20, 0, 20]) {
    const sluice = new THREE.Mesh(new THREE.BoxGeometry(74, 0.30, 1.35), mats.pierOak);
    const sy = getGroundHeight(-75, sz) + 0.38;
    sluice.position.set(-75, sy, sz);
    sluice.rotation.z = -0.095;
    sluice.castShadow = true;
    paddyGroup.add(sluice);
  }

  // Hilltop Golden-Valley Tea Pavilion (田間觀稻茶亭 at [-78, y, 12])
  const pavY = getGroundHeight(-78, 12);
  const pav = new THREE.Group();
  pav.position.set(-78, pavY, 12);
  const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.6, 8), mats.pierOak);
  pavFloor.position.y = 0.3;
  pavFloor.receiveShadow = true;
  pav.add(pavFloor);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), mats.pierOak);
    col.position.set(Math.cos(a) * 3.6, 2.2, Math.sin(a) * 3.6);
    col.castShadow = true;
    pav.add(col);
  }
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 6), mats.terracottaRoof);
  pavRoof.position.y = 5.1;
  pavRoof.castShadow = true;
  pav.add(pavRoof);
  paddyGroup.add(pav);

  // Overhead Animated Silica Ore Cableway (NW Silica Ravine -> Old Kiln Glassworks!)
  const cableStart = new THREE.Vector3(-88, getGroundHeight(-88, -58) + 12, -58);
  const cableEnd = new THREE.Vector3(20, 14, -12);
  const cableDir = new THREE.Vector3().subVectors(cableEnd, cableStart);
  const cableLen = cableDir.length();
  const cableWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, cableLen, 6),
    mats.darkIron
  );
  cableWire.position.copy(cableStart).addScaledVector(cableDir, 0.5);
  cableWire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableDir.clone().normalize());
  paddyGroup.add(cableWire);

  // 3 Steel Cableway Pylons along the route
  for (const frac of [0.0, 0.5, 0.92]) {
    const px = THREE.MathUtils.lerp(cableStart.x, cableEnd.x, frac);
    const pz = THREE.MathUtils.lerp(cableStart.z, cableEnd.z, frac);
    const py = THREE.MathUtils.lerp(cableStart.y, cableEnd.y, frac);
    const gy = getGroundHeight(px, pz);
    const h = Math.max(4, py - gy);
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, h, 6), mats.rivetedSteel);
    pylon.position.set(px, gy + h * 0.5, pz);
    pylon.castShadow = true;
    paddyGroup.add(pylon);
  }

  // 4 Animated Ore Buckets gliding along the Silica Cableway!
  const cableBuckets = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), mats.brassPolished);
    b.castShadow = true;
    paddyGroup.add(b);
    cableBuckets.push({ mesh: b, phase: i / 4 });
  }

  // 6 Straw-Hat Scarecrows across the grand paddies
  for (const [sx, sz, rot] of [
    [-42, 8, 0.5], [-64, -12, 1.1], [-86, 16, -0.4],
    [-98, -22, 0.8], [-55, 24, -0.7], [-60, 48, 0.3],
  ]) {
    const sc = buildScarecrow(mats);
    sc.position.set(sx, getGroundHeight(sx, sz) + 0.12, sz);
    sc.rotation.y = rot;
    paddyGroup.add(sc);
  }

  // 2. 10,000+ GPU Wind-Swaying 7-Stalk Golden Rice Sheaves!
  const riceGeo = buildRiceTuftGeometry();
  const riceMat = createGoldenRiceShaderMaterial();
  const riceMatrices = [];
  const dummy = new THREE.Object3D();

  for (const tier of tierDefs) {
    const stepX = 0.82;
    const stepZ = 0.86;
    for (let x = tier.x0 + 0.45; x <= tier.x1 - 0.55; x += stepX) {
      for (let z = tier.z0 + 0.5; z <= tier.z1 - 0.5; z += stepZ) {
        if (Math.abs(z) < 1.8 || Math.abs(z + 20) < 1.6 || Math.abs(z - 20) < 1.6) continue;
        let blocked = false;
        for (const cz of clearZones) {
          if (Math.hypot(x - cz.x, z - cz.z) < cz.r) { blocked = true; break; }
        }
        if (blocked) continue;
        if (x > tier.x1 - 1.1 && ((Math.floor(z * 0.22) % 2) === 0)) continue;

        const jx = x + (Math.random() - 0.5) * 0.45;
        const jz = z + (Math.random() - 0.5) * 0.45;
        const jy = getGroundHeight(jx, jz) + tier.yOff;
        dummy.position.set(jx, jy, jz);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const s = 1.05 + Math.random() * 0.42;
        dummy.scale.set(s, s * (0.9 + Math.random() * 0.3), s);
        dummy.updateMatrix();
        riceMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const riceInst = new THREE.InstancedMesh(riceGeo, riceMat, riceMatrices.length);
  riceMatrices.forEach((m, i) => riceInst.setMatrixAt(i, m));
  riceInst.instanceMatrix.needsUpdate = true;
  paddyGroup.add(riceInst);

  // 3. Wide-Scale Sculpted Multi-Lobe Mediterranean Olive, Golden Ginkgo & Lakeside Willow Forest!
  const treeSpots = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 + 0.04;
    const ringR = 54 + (i % 4) * 20;
    const tx = Math.cos(a) * ringR;
    const tz = Math.sin(a) * ringR;
    if (tz < -52 && Math.abs(tx) < 22) continue;
    if (tx > 35 && Math.abs(tz) < 16) continue;
    if (tx < -34 && tx > -120 && tz > -44 && tz < 62) continue; // Keep golden valley sunlit!
    if (tx < -46 && tz < -44) continue; // Keep Silica Ravine open canyon!
    if (Math.hypot(tx - basinCenter.x, tz - basinCenter.z) < basinRadius + 3.2) continue;
    if (tx < -10 && tx > -48 && tz > 30 && tz < 66) continue;
    treeSpots.push({ x: tx, y: getGroundHeight(tx, tz), z: tz, s: 1.0 + (i % 4) * 0.25, golden: i % 3 === 0 });
  }
  // Framing weeping & golden trees around Great Emberglass Basin shoreline & Moon Island
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = basinRadius + 4.5 + (i % 2) * 3.0;
    const tx = basinCenter.x + Math.cos(a) * r;
    const tz = basinCenter.z + Math.sin(a) * r;
    if (tz < 62 && Math.abs(tx - 8) < 10) continue;
    treeSpots.push({ x: tx, y: getGroundHeight(tx, tz), z: tz, s: 1.15, golden: i % 2 === 0 });
  }

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x563d29, roughness: 0.92 });
  const oliveLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7743, roughness: 0.78 });
  const goldenLeafMat = new THREE.MeshStandardMaterial({ color: 0xd99b29, emissive: 0x5c3606, emissiveIntensity: 0.16, roughness: 0.72 });

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.20, 0.44, 3.8, 8), barkMat, treeSpots.length);
  const oliveLobes = [];
  const goldenLobes = [];

  treeSpots.forEach((t, idx) => {
    dummy.position.set(t.x, t.y + 1.75 * t.s, t.z);
    dummy.rotation.set((idx % 3 - 1) * 0.04, idx * 1.1, ((idx + 1) % 3 - 1) * 0.04);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    for (const [ox, oy, oz, rad] of [[0, 4.3, 0, 1.65], [1.1, 3.55, 0.6, 1.2], [-1.0, 3.65, -0.5, 1.22], [0.2, 3.45, -1.0, 1.1]]) {
      dummy.position.set(t.x + ox * t.s, t.y + oy * t.s, t.z + oz * t.s);
      dummy.rotation.set(idx * 0.5, idx * 0.9, ox);
      dummy.scale.set(rad * t.s, rad * 0.78 * t.s, rad * t.s);
      dummy.updateMatrix();
      (t.golden ? goldenLobes : oliveLobes).push(dummy.matrix.clone());
    }
  });
  trunkInst.castShadow = true;
  paddyGroup.add(trunkInst);

  const lobeGeo = new THREE.IcosahedronGeometry(1.0, 1);
  if (oliveLobes.length) {
    const inst = new THREE.InstancedMesh(lobeGeo, oliveLeafMat, oliveLobes.length);
    oliveLobes.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = true;
    paddyGroup.add(inst);
  }
  if (goldenLobes.length) {
    const inst = new THREE.InstancedMesh(lobeGeo, goldenLeafMat, goldenLobes.length);
    goldenLobes.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = true;
    paddyGroup.add(inst);
  }

  // 4. Shoreline Reeds & Wildflowers around the Ø76m Great Emberglass Basin
  const reedMatrices = [];
  const flowerMatrices = [];
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    const rr = basinRadius + 0.35 + (i % 3) * 0.95;
    const rx = basinCenter.x + Math.cos(a) * rr;
    const rz = basinCenter.z + Math.sin(a) * rr;
    if (rz < 62 && Math.abs(rx - 8) < 6.0) continue;
    dummy.position.set(rx, -0.35, rz);
    dummy.rotation.set(0.08, a, 0.06);
    dummy.scale.set(1, 0.8 + (i % 4) * 0.22, 1);
    dummy.updateMatrix();
    reedMatrices.push(dummy.matrix.clone());

    if (i % 3 === 0) {
      const fx = rx + Math.cos(a) * 1.6;
      const fz = rz + Math.sin(a) * 1.6;
      dummy.position.set(fx, getGroundHeight(fx, fz) + 0.2, fz);
      dummy.scale.setScalar(0.2 + (i % 3) * 0.05);
      dummy.updateMatrix();
      flowerMatrices.push(dummy.matrix.clone());
    }
  }
  const reedInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.03, 0.06, 1.6, 5),
    new THREE.MeshStandardMaterial({ color: 0x6f9e4c, roughness: 0.85 }),
    reedMatrices.length
  );
  reedMatrices.forEach((m, i) => reedInst.setMatrixAt(i, m));
  paddyGroup.add(reedInst);

  const flowerInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.0),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.6 }),
    flowerMatrices.length
  );
  flowerMatrices.forEach((m, i) => flowerInst.setMatrixAt(i, m));
  paddyGroup.add(flowerInst);

  // 5. Distant Sculpted Lush Emerald-Olive Mountain Rim (radius 195m, open on the East Cantilever abyss side!)
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x4b6e44, roughness: 0.92 });
  const rimMatWarm = new THREE.MeshStandardMaterial({ color: 0x5c7d48, roughness: 0.90 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (Math.cos(a) > 0.72) continue;
    const dist = 185 + (i % 3) * 18;
    const hx = Math.cos(a) * dist;
    const hz = Math.sin(a) * dist - 10;
    const h = 28 + (i % 4) * 12;
    const r = 34 + (i % 3) * 10;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 === 0 ? rimMat : rimMatWarm);
    hill.scale.set(1.4, 0.72, 1.2);
    hill.position.set(hx, h * 0.34 - 4, hz);
    hill.rotation.y = a;
    paddyGroup.add(hill);
  }

  return {
    riceCount: riceMatrices.length,
    update(t) {
      riceMat.uniforms.uTime.value = t;
      for (const cb of cableBuckets) {
        const p = (t * 0.045 + cb.phase) % 1;
        cb.mesh.position.lerpVectors(cableStart, cableEnd, p);
        cb.mesh.position.y -= 0.85;
      }
    },
  };
}
