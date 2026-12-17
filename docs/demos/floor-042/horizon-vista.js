/**
 * Floor 042 (Solglass) — Cinema-Grade Distant Horizon Vista & Aincrad Megastructure (MIT)
 * Replaces primitive cone hills and flat cloud discs with:
 *  1. Two sculpted procedural multi-octave mountain ridge rings with elevation/slope vertex coloring
 *  2. Distant hillside landmarks (spinning ridge windmills, stone aqueduct arches, glowing distant cottages, 320-tree foothill forest belt)
 *  3. Soft-feathered volumetric cloud-sea shader banks drifting below the floating castle rim
 *  4. Architectural Floor 43 underside steel lattice ring, suspension buttresses & warm dusk god-rays
 */

import * as THREE from 'three';

function ridgeNoise(a, seed = 0) {
  return (
    Math.sin(a * 3.0 + seed) * 0.42 +
    Math.sin(a * 7.0 - seed * 1.7) * 0.26 +
    Math.cos(a * 13.0 + seed * 2.3) * 0.16 +
    Math.sin(a * 23.0 - seed * 0.9) * 0.10 +
    Math.cos(a * 37.0 + seed * 3.1) * 0.06
  );
}

function buildMountainRing({
  innerRadius,
  outerRadius,
  baseY,
  peakHeight,
  angularSegs = 160,
  radialSegs = 8,
  seed = 1.2,
  lowColor = 0x3b6338,
  midColor = 0x567c46,
  rockColor = 0x7c7464,
  crestColor = 0x9e906b,
  openEastAngle = 0.56, // Keep East Cantilever cloud-sea vista cleanly open!
}) {
  const positions = [];
  const colors = [];
  const indices = [];

  const cLow = new THREE.Color(lowColor);
  const cMid = new THREE.Color(midColor);
  const cRock = new THREE.Color(rockColor);
  const cCrest = new THREE.Color(crestColor);
  const cTmp = new THREE.Color();

  for (let i = 0; i <= angularSegs; i++) {
    const u = i / angularSegs;
    const angle = u * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Smooth taper down to cliff edge on the open Eastern Abyss (-openEastAngle .. +openEastAngle)
    const eastAbs = Math.abs(Math.atan2(sinA, cosA));
    const eastFade = THREE.MathUtils.smoothstep(eastAbs, openEastAngle * 0.72, openEastAngle * 1.35);

    const hNoise = ridgeNoise(angle, seed) * 0.5 + 0.5;
    const ridgePeak = (0.35 + hNoise * 0.85) * peakHeight * eastFade;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs; // 0 = inner foot, 0.55 = main crest, 1 = outer drop-off
      const r = THREE.MathUtils.lerp(innerRadius, outerRadius, v);
      // Bell-shaped mountain profile with secondary sub-ridge shoulder
      const profile = Math.sin(v * Math.PI) * (0.85 + 0.15 * Math.sin(v * Math.PI * 3.0 + angle * 5.0));
      const detail = Math.sin(angle * 19.0 + v * 9.0 + seed) * 2.2 * profile * eastFade;
      const y = baseY + profile * ridgePeak + detail - (1 - eastFade) * 18;

      positions.push(cosA * r, y, sinA * r - 12);

      // Elevation + slope-driven anime mountain shading
      const elev = THREE.MathUtils.clamp((y - baseY) / Math.max(1, peakHeight), 0, 1);
      cTmp.copy(cLow).lerp(cMid, THREE.MathUtils.smoothstep(elev, 0.08, 0.48));
      cTmp.lerp(cRock, THREE.MathUtils.smoothstep(elev, 0.45, 0.78) * 0.65);
      cTmp.lerp(cCrest, THREE.MathUtils.smoothstep(elev, 0.72, 1.0) * 0.55);
      // Warm sunset rim-lighting bias on western/southern sunlit slopes
      const sunDot = Math.max(0, -cosA * 0.65 + sinA * 0.35);
      cTmp.offsetHSL(-0.015 * sunDot, 0.04 * sunDot, 0.05 * sunDot * elev);

      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < angularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  return mesh;
}

function createVolumetricCloudMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(0xffe7c2) },
      uBaseColor: { value: new THREE.Color(0x98899c) },
      uOpacity: { value: 0.52 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uBaseColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float wisp = sin(p.x * 4.5 + uTime * 0.25) * cos(p.y * 4.2 - uTime * 0.18) * 0.14
                   + sin((p.x - p.y) * 7.5 + uTime * 0.35) * 0.07;
        float mask = 1.0 - smoothstep(0.28, 0.98, d + wisp);
        if (mask < 0.01) discard;
        vec3 col = mix(uBaseColor, uTopColor, smoothstep(-0.6, 0.65, p.y * 0.5 + 0.45 - d * 0.4));
        gl_FragColor = vec4(col, mask * uOpacity);
      }
    `,
  });
}

function buildDistantWindmill(mats) {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 12.5, 8), mats.plasterWall);
  tower.position.y = 6.25;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.6, 8), mats.terracottaRoof);
  roof.position.y = 13.7;
  const sails = new THREE.Group();
  sails.position.set(0, 11.4, 1.45);
  for (let i = 0; i < 4; i++) {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.2, 0.16), mats.pierOak);
    spar.position.y = 3.1;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 0.08), mats.plasterWall);
    cloth.position.set(0.55, 3.6, 0.05);
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    arm.add(spar, cloth);
    sails.add(arm);
  }
  g.add(tower, roof, sails);
  return { group: g, sails };
}

function buildDistantAqueductSpan(mats, arches = 6) {
  const g = new THREE.Group();
  const span = 8.5;
  const totalLen = arches * span;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(totalLen, 1.8, 3.2), mats.terraceStone);
  deck.position.y = 13.5;
  g.add(deck);
  for (let i = 0; i <= arches; i++) {
    const px = -totalLen * 0.5 + i * span;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14.0, 3.0), mats.terraceStone);
    pier.position.set(px, 6.5, 0);
    g.add(pier);
    if (i < arches) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(span * 0.42, 0.72, 6, 12, Math.PI), mats.terraceStone);
      arch.position.set(px + span * 0.5, 9.6, 0);
      g.add(arch);
    }
  }
  return g;
}

export function buildHorizonVista(root, mats) {
  const vista = new THREE.Group();
  root.add(vista);

  // 1. Inner Sculpted Emerald-Olive Foothill Ring (r = 148..208m, peak ~46m)
  const innerRidges = buildMountainRing({
    innerRadius: 146,
    outerRadius: 212,
    baseY: -4,
    peakHeight: 46,
    angularSegs: 168,
    radialSegs: 9,
    seed: 1.4,
    lowColor: 0x3b6935,
    midColor: 0x558442,
    rockColor: 0x7d7665,
    crestColor: 0xa69b6d,
    openEastAngle: 0.54,
  });
  vista.add(innerRidges);

  // 2. Outer Hazy Alpine Silhouette Range (r = 228..325m, peak ~88m — aerial perspective!)
  const outerRidges = buildMountainRing({
    innerRadius: 226,
    outerRadius: 332,
    baseY: -10,
    peakHeight: 88,
    angularSegs: 140,
    radialSegs: 7,
    seed: 4.8,
    lowColor: 0x4b6859,
    midColor: 0x677e6f,
    rockColor: 0x898984,
    crestColor: 0xc2aa8c,
    openEastAngle: 0.48,
  });
  vista.add(outerRidges);

  // 3. Distant Foothill Forest Belt (320 instanced cypress/pine crowns blending playable forest into hills!)
  const dummy = new THREE.Object3D();
  const ridgeTreeMats = [
    new THREE.MeshStandardMaterial({ color: 0x335c33, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x4f783b, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x9c8234, roughness: 0.86 }),
  ];
  const buckets = [[], [], []];
  for (let i = 0; i < 320; i++) {
    const a = (i / 320) * Math.PI * 2;
    const eastAbs = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (eastAbs < 0.62) continue;
    const r = 134 + (i % 7) * 5.8;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r - 12;
    const ty = 1.5 + (i % 7) * 1.4 + Math.max(0, ridgeNoise(a, 1.4)) * 5.0;
    const s = 2.4 + (i % 4) * 0.85;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(s * 0.9, s * 1.4, s * 0.9);
    dummy.updateMatrix();
    buckets[i % 3].push(dummy.matrix.clone());
  }
  const treeGeo = new THREE.IcosahedronGeometry(1.0, 1);
  buckets.forEach((matsList, idx) => {
    if (!matsList.length) return;
    const inst = new THREE.InstancedMesh(treeGeo, ridgeTreeMats[idx], matsList.length);
    matsList.forEach((m, i) => inst.setMatrixAt(i, m));
    vista.add(inst);
  });

  // 4. Distant Hillside Landmarks (3 Spinning Windmills, 2 Stone Aqueduct Spans & Glowing Foothill Cottages!)
  const distantWindmills = [];
  for (const [wx, wy, wz, rot] of [
    [-142, 16, 48, 0.85],
    [-124, 13, 98, 0.45],
    [48, 12, -158, -0.5],
  ]) {
    const wm = buildDistantWindmill(mats);
    wm.group.position.set(wx, wy, wz);
    wm.group.rotation.y = rot;
    vista.add(wm.group);
    distantWindmills.push(wm);
  }

  const aq1 = buildDistantAqueductSpan(mats, 6);
  aq1.position.set(78, 2, 136);
  aq1.rotation.y = -0.58;
  const aq2 = buildDistantAqueductSpan(mats, 5);
  aq2.position.set(-82, 4, -152);
  aq2.rotation.y = 0.45;
  vista.add(aq1, aq2);

  // Distant Hillside Village Cottages with warm glowing sunset windows (makes the 5.9 km floor feel populated!)
  const villageSpots = [];
  for (const [cx, cy, cz] of [
    [-92, 6, 122], [-102, 8, 114], [-84, 5, 130], [-96, 7, 128], [-110, 9, 106],
    [82, 5, -134], [92, 6, -126], [74, 4, -142], [98, 7, -118],
    [104, 6, 86], [112, 7, 76], [96, 5, 96],
  ]) {
    villageSpots.push([cx, cy, cz]);
  }
  const cottageBody = new THREE.InstancedMesh(new THREE.BoxGeometry(5.5, 4.2, 4.6), mats.plasterWall, villageSpots.length);
  const cottageRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(4.4, 2.8, 4), mats.terracottaRoof, villageSpots.length);
  const cottageGlow = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.4, 1.2, 4.75),
    new THREE.MeshBasicMaterial({ color: 0xffcf70 }),
    villageSpots.length
  );
  villageSpots.forEach(([x, y, z], i) => {
    const yaw = Math.atan2(-x, -z);
    dummy.position.set(x, y + 2.1, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cottageBody.setMatrixAt(i, dummy.matrix);
    cottageGlow.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y + 5.5, z);
    dummy.rotation.set(0, yaw + Math.PI / 4, 0);
    dummy.updateMatrix();
    cottageRoof.setMatrixAt(i, dummy.matrix);
  });
  vista.add(cottageBody, cottageRoof, cottageGlow);

  // 5. Monumental Aincrad Outer Steel Rim & Architectural Floor 43 Underside Megastructure (y = 94m!)
  const megaGroup = new THREE.Group();
  megaGroup.position.set(0, 94, -10);

  // Triple concentric riveted steel ceiling rings
  for (const [rad, tube] of [[112, 2.4], [182, 3.4], [258, 4.6]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 64), mats.darkIron);
    ring.rotation.x = Math.PI / 2;
    megaGroup.add(ring);
  }
  // 12 Radial mega-girders + warm backlit dome seam ribs
  const seamGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0.28 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(516, 3.2, 3.4), mats.darkIron);
    beam.rotation.y = a;
    megaGroup.add(beam);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(490, 0.45, 0.8), seamGlowMat);
    seam.rotation.y = a + Math.PI / 12;
    seam.position.y = -1.6;
    megaGroup.add(seam);
  }
  // 10 Colossal Inter-Floor Steel Perimeter Buttress Pillars curving down around the eastern & outer rim
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (let i = 0; i < 10; i++) {
    const a = -0.65 + (i / 9) * 1.3; // Framing the dramatic eastern sky abyss!
    const r = 195;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const col = new THREE.Mesh(new THREE.BoxGeometry(4.2, 160, 4.2), mats.rivetedSteel);
    col.position.set(px, -62, pz);
    col.rotation.z = -0.14;
    megaGroup.add(col);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), beaconMat);
    beacon.position.set(px - 2.5, -28, pz);
    megaGroup.add(beacon);
  }
  vista.add(megaGroup);

  // 6. Soft-Feathered Volumetric Cloud Sea & High-Altitude Drift Clouds (38 billowing shader banks!)
  const cloudMat = createVolumetricCloudMaterial();
  const cloudBanks = [];
  const cloudGeo = new THREE.PlaneGeometry(1, 1);
  cloudGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 38; i++) {
    const isEastSea = i < 24;
    const mesh = new THREE.Mesh(cloudGeo, cloudMat);
    const w = isEastSea ? 52 + (i % 5) * 18 : 68 + (i % 4) * 24;
    const h = w * (0.68 + (i % 3) * 0.14);
    mesh.scale.set(w, 1, h);
    if (isEastSea) {
      // Layered cloud sea below the eastern 92m steel skybridge & floating rim
      mesh.position.set(
        118 + (i % 5) * 44 + Math.sin(i * 2.1) * 18,
        -24 - (i % 4) * 8,
        -190 + (i / 24) * 380
      );
    } else {
      // Distant high horizon clouds encircling the mountains below Floor 43 ceiling
      const a = ((i - 24) / 14) * Math.PI * 2;
      mesh.position.set(Math.cos(a) * 240, 42 + (i % 3) * 11, Math.sin(a) * 240 - 10);
    }
    mesh.rotation.y = i * 0.7;
    vista.add(mesh);
    cloudBanks.push({ mesh, speed: isEastSea ? 2.2 + (i % 3) * 0.8 : 1.1, isEastSea });
  }

  // 7. Distant Crepuscular Golden Sun-Shafts (Fresnel edge-faded silky volumetric rays!)
  const godRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffdf96) },
      uOpacity: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 2.2);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
        float a = edge * vertFade * uOpacity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const godRays = [];
  for (const [gx, gy, gz, rad] of [
    [-108, 44, 18, 18],
    [-86, 48, -56, 20],
    [138, 38, -28, 26],
    [146, 36, 42, 24],
  ]) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.45, rad * 1.15, 118, 20, 1, true), godRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.12, 0, -0.34);
    vista.add(ray);
    godRays.push(ray);
  }

  return {
    update(dt, t, sunHeightFactor = 0.7) {
      cloudMat.uniforms.uTime.value = t;
      godRayMat.uniforms.uOpacity.value = THREE.MathUtils.clamp(sunHeightFactor * 0.18, 0.02, 0.18);

      for (const wm of distantWindmills) {
        wm.sails.rotation.z -= dt * 0.72;
      }
      for (const cb of cloudBanks) {
        if (cb.isEastSea) {
          cb.mesh.position.z += dt * cb.speed;
          if (cb.mesh.position.z > 210) cb.mesh.position.z = -210;
        } else {
          cb.mesh.rotation.y += dt * 0.015;
        }
      }
    },
  };
}
