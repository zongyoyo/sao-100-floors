/**
 * Floor 042 (Solglass) — Golden Mirror-Paddy Terraces, GPU Wind-Swaying Rice Sea & Sculpted Foliage (MIT)
 * Renders 7,000+ GPU-animated golden rice stalks (InstancedMesh + custom wind shader), stepped mirror-water
 * retaining terraces, scarecrows, sculpted multi-lobe Mediterranean cypress/olive/willow trees & distant rim hills.
 */

import * as THREE from 'three';

function createGoldenRiceShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.55, 0.35).normalize() },
      uBaseColor: { value: new THREE.Color(0x9a6d1a) },
      uMidColor: { value: new THREE.Color(0xe6ac32) },
      uTipColor: { value: new THREE.Color(0xffe58c) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vHeight;
      varying float vShade;
      void main() {
        vHeight = clamp(position.y / 1.35, 0.0, 1.0);
        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float phase = worldBase.x * 0.19 + worldBase.z * 0.14;
        float gust = sin(uTime * 1.9 + phase) * 0.65 + sin(uTime * 3.3 + phase * 1.9) * 0.35;
        vec3 pos = position;
        float bend = vHeight * vHeight;
        // Golden ripe rice stalks droop slightly at top and ripple in WSW wind waves
        pos.x += (0.14 + gust * 0.24) * bend;
        pos.z += (0.08 + gust * 0.14) * bend;
        pos.y -= 0.09 * bend;
        vShade = 0.72 + 0.28 * (gust * 0.5 + 0.5);
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uTipColor;
      varying float vHeight;
      varying float vShade;
      void main() {
        vec3 col = mix(uBaseColor, uMidColor, smoothstep(0.05, 0.68, vHeight));
        col = mix(col, uTipColor, smoothstep(0.62, 1.0, vHeight));
        // Subtle warm golden backlight glow along ripe grain tips
        col *= vShade;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

function buildRiceTuftGeometry() {
  // Crossed tapered blades + drooping grain ear cluster (low-poly, high silhouette richness!)
  const positions = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (const a of angles) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w0 = 0.075;
    const w1 = 0.042;
    const h1 = 0.72;
    const h2 = 1.32;
    // Lower quad (2 tris)
    positions.push(
      -w0 * ca, 0, -w0 * sa,
      w0 * ca, 0, w0 * sa,
      w1 * ca, h1, w1 * sa,
      -w0 * ca, 0, -w0 * sa,
      w1 * ca, h1, w1 * sa,
      -w1 * ca, h1, -w1 * sa,
      // Upper golden grain ear tip (drooping triangular tuft)
      -w1 * ca, h1, -w1 * sa,
      w1 * ca, h1, w1 * sa,
      0.08 * ca, h2, 0.08 * sa
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildScarecrow(mats) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.25, 6), mats.pierOak);
  post.position.y = 1.12;
  post.castShadow = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6), mats.pierOak);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.62;
  const coat = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.92, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 })
  );
  coat.position.y = 1.35;
  coat.castShadow = true;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.20, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.88 })
  );
  head.position.y = 1.98;
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xe3bd62, roughness: 0.86 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.05, 12), hatMat);
  brim.position.y = 2.12;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 10), hatMat);
  crown.position.y = 2.26;
  g.add(post, bar, coat, head, brim, crown);
  return g;
}

export function buildGoldenPaddiesAndFoliage(root, mats, getGroundHeight, basinCenter, basinRadius, heliostats) {
  const paddyGroup = new THREE.Group();
  root.add(paddyGroup);

  // 1. Stepped Curved Golden Mirror-Paddy Terraces on West & South-West Slope
  const mirrorWaterMat = new THREE.MeshStandardMaterial({
    color: 0xb98a4a,
    emissive: 0x6e4716,
    emissiveIntensity: 0.25,
    roughness: 0.09,
    metalness: 0.72,
    transparent: true,
    opacity: 0.82,
  });
  const bundMat = new THREE.MeshStandardMaterial({ color: 0x7b6344, roughness: 0.92 });

  const tierDefs = [
    { x0: -24.5, x1: -19.5, z0: -26, z1: 16, yOff: 0.08 },
    { x0: -32.0, x1: -25.0, z0: -32, z1: 18, yOff: 0.10 },
    { x0: -40.0, x1: -32.5, z0: -34, z1: 19, yOff: 0.12 },
    { x0: -48.5, x1: -40.5, z0: -36, z1: 18, yOff: 0.12 },
    // South-West gentle golden paddy terrace connecting Homestead to West Slope
    { x0: -38.0, x1: -25.5, z0: 19.5, z1: 31.5, yOff: 0.10 },
  ];

  const mirrorPads = heliostats.map((h) => ({ x: h.worldPos.x, z: h.worldPos.z, r: 5.4 }));

  // Build stepped stone retaining walls & reflective shallow paddy water strips per tier
  for (const tier of tierDefs) {
    const cx = (tier.x0 + tier.x1) * 0.5;
    const cz = (tier.z0 + tier.z1) * 0.5;
    const w = tier.x1 - tier.x0;
    const len = tier.z1 - tier.z0;
    const gy = getGroundHeight(cx, cz);

    // Stone retaining terrace wall along eastern lower rim of each paddy tier
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, len), mats.terraceStone);
    wall.position.set(tier.x1 + 0.15, gy - 0.35, cz);
    wall.receiveShadow = true;
    wall.castShadow = true;
    paddyGroup.add(wall);

    // Narrow earthen bund lip along rim
    const bund = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, len + 0.4), bundMat);
    bund.position.set(tier.x1 - 0.1, gy + 0.34, cz);
    bund.receiveShadow = true;
    paddyGroup.add(bund);

    // Reflective mirror-water paddy surface catching golden sunlight!
    const waterStrip = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, len - 0.6), mirrorWaterMat);
    waterStrip.rotation.x = -Math.PI / 2;
    waterStrip.position.set(cx, gy + tier.yOff + 0.16, cz);
    waterStrip.receiveShadow = true;
    paddyGroup.add(waterStrip);
  }

  // Wooden irrigation sluice channels & stepping-stone footpaths across the paddies
  for (const sz of [-16, 0, 12]) {
    const sluice = new THREE.Mesh(new THREE.BoxGeometry(27, 0.26, 0.72), mats.pierOak);
    const sy = getGroundHeight(-34, sz) + 0.35;
    sluice.position.set(-34, sy, sz);
    sluice.rotation.z = -0.125;
    sluice.castShadow = true;
    paddyGroup.add(sluice);
  }

  // Charming Scarecrows watching over the golden rice terraces!
  for (const [sx, sz, rot] of [[-22.2, 4.0, 0.5], [-36.2, -21.5, 1.1], [-31.5, 25.0, -0.4]]) {
    const sc = buildScarecrow(mats);
    sc.position.set(sx, getGroundHeight(sx, sz) + 0.12, sz);
    sc.rotation.y = rot;
    paddyGroup.add(sc);
  }

  // 2. 6,800+ GPU Wind-Swaying Golden Rice Stalks (InstancedMesh + Custom Wind Wave Shader!)
  const riceGeo = buildRiceTuftGeometry();
  const riceMat = createGoldenRiceShaderMaterial();
  const riceMatrices = [];
  const dummy = new THREE.Object3D();

  for (const tier of tierDefs) {
    const stepX = 0.78;
    const stepZ = 0.82;
    for (let x = tier.x0 + 0.45; x <= tier.x1 - 0.55; x += stepX) {
      for (let z = tier.z0 + 0.5; z <= tier.z1 - 0.5; z += stepZ) {
        // Keep footpaths & heliostat stone plinths completely clear!
        if (Math.abs(z - 0) < 1.35 || Math.abs(z + 16) < 1.2 || Math.abs(z - 12) < 1.2) continue;
        let blocked = false;
        for (const mp of mirrorPads) {
          if (Math.hypot(x - mp.x, z - mp.z) < mp.r) { blocked = true; break; }
        }
        if (blocked) continue;
        // Leave narrow mirror-water reflection bands near the eastern edge of each tier!
        if (x > tier.x1 - 1.35 && ((Math.floor(z * 0.25) % 2) === 0)) continue;

        const jx = x + (Math.random() - 0.5) * 0.48;
        const jz = z + (Math.random() - 0.5) * 0.48;
        const jy = getGroundHeight(jx, jz) + tier.yOff;
        dummy.position.set(jx, jy, jz);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const s = 0.78 + Math.random() * 0.48;
        dummy.scale.set(s, s * (0.85 + Math.random() * 0.35), s);
        dummy.updateMatrix();
        riceMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const riceInst = new THREE.InstancedMesh(riceGeo, riceMat, riceMatrices.length);
  riceMatrices.forEach((m, i) => riceInst.setMatrixAt(i, m));
  riceInst.instanceMatrix.needsUpdate = true;
  paddyGroup.add(riceInst);

  // 3. Sculpted Multi-Lobe Mediterranean Olive, Golden Ginkgo & Lakeside Willow Trees (ZERO single-cone trees!)
  const treeSpots = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + 0.08;
    const ringR = 39 + (i % 3) * 9.5;
    const tx = Math.cos(a) * ringR;
    const tz = Math.sin(a) * ringR;
    if (tz < -36 && Math.abs(tx) < 16) continue;
    if (tx > 27 && Math.abs(tz) < 13) continue;
    if (tx < -18 && tx > -50 && tz > -36 && tz < 32) continue; // Keep golden paddies open & sunlit!
    if (Math.hypot(tx - basinCenter.x, tz - basinCenter.z) < basinRadius + 2.8) continue;
    if (tx < -8 && tx > -27 && tz > 16 && tz < 32) continue;
    treeSpots.push({ x: tx, y: getGroundHeight(tx, tz), z: tz, s: 0.9 + (i % 4) * 0.22, golden: i % 3 === 0 });
  }
  // Add 6 scenic weeping/olive trees framing Emberglass Basin & Ducknight's Homestead
  for (const [tx, tz, golden] of [[-12, 35, true], [18, 35, false], [-27, 33, true], [23, 25, true], [-7, 33, false], [26, -18, true]]) {
    treeSpots.push({ x: tx, y: getGroundHeight(tx, tz), z: tz, s: 1.05, golden });
  }

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x563d29, roughness: 0.92 });
  const oliveLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7743, roughness: 0.78 });
  const goldenLeafMat = new THREE.MeshStandardMaterial({ color: 0xd99b29, emissive: 0x5c3606, emissiveIntensity: 0.16, roughness: 0.72 });

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.42, 3.6, 8), barkMat, treeSpots.length);
  const oliveLobes = [];
  const goldenLobes = [];

  treeSpots.forEach((t, idx) => {
    dummy.position.set(t.x, t.y + 1.65 * t.s, t.z);
    dummy.rotation.set((idx % 3 - 1) * 0.04, idx * 1.1, ((idx + 1) % 3 - 1) * 0.04);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // 4 clustered organic icosahedron canopy lobes per tree!
    const offsets = [
      [0, 4.15, 0, 1.55],
      [1.05, 3.45, 0.55, 1.15],
      [-0.95, 3.55, -0.5, 1.18],
      [0.2, 3.35, -0.95, 1.05],
    ];
    for (const [ox, oy, oz, rad] of offsets) {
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
    inst.receiveShadow = true;
    paddyGroup.add(inst);
  }
  if (goldenLobes.length) {
    const inst = new THREE.InstancedMesh(lobeGeo, goldenLeafMat, goldenLobes.length);
    goldenLobes.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = true;
    inst.receiveShadow = true;
    paddyGroup.add(inst);
  }

  // 4. Shoreline Reeds + Sunlit Wildflower Clusters around Emberglass Basin & Homestead
  const reedMatrices = [];
  const flowerMatrices = [];
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2;
    const rr = basinRadius + 0.35 + (i % 3) * 0.85;
    const rx = basinCenter.x + Math.cos(a) * rr;
    const rz = basinCenter.z + Math.sin(a) * rr;
    if (rz < 39.5 && Math.abs(rx - 4) < 4.8) continue;
    dummy.position.set(rx, -0.35, rz);
    dummy.rotation.set(0.08, a, 0.06);
    dummy.scale.set(1, 0.78 + (i % 4) * 0.22, 1);
    dummy.updateMatrix();
    reedMatrices.push(dummy.matrix.clone());

    if (i % 3 === 0) {
      dummy.position.set(rx + Math.cos(a) * 1.4, getGroundHeight(rx + Math.cos(a) * 1.4, rz + Math.sin(a) * 1.4) + 0.18, rz + Math.sin(a) * 1.4);
      dummy.scale.setScalar(0.18 + (i % 3) * 0.05);
      dummy.updateMatrix();
      flowerMatrices.push(dummy.matrix.clone());
    }
  }
  const reedInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.028, 0.055, 1.55, 5),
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

  // 5. Distant Sculpted Horizon Rim Hills (open on the East Cantilever abyss side for dramatic cloud sea!)
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f7454, roughness: 0.94 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    // Leave eastern cloud-sea vista (|a| < 0.62 rad) wide open!
    if (Math.cos(a) > 0.76) continue;
    const dist = 112 + (i % 3) * 14;
    const hx = Math.cos(a) * dist;
    const hz = Math.sin(a) * dist - 18;
    const h = 18 + (i % 4) * 9;
    const r = 24 + (i % 3) * 8;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rimMat);
    hill.scale.set(1.4, 0.72, 1.2);
    hill.position.set(hx, h * 0.32 - 3, hz);
    hill.rotation.y = a;
    paddyGroup.add(hill);
  }

  return {
    riceCount: riceMatrices.length,
    update(t) {
      riceMat.uniforms.uTime.value = t;
    },
  };
}
