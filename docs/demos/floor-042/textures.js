/**
 * Floor 042 (Solglass) — Shared CC0 PBR Texture Loader + Procedural Amber Glass & Brass Maps (MIT)
 * Reuses Poly Haven CC0 PBR suites from ../floor-001/textures/pbr/ with zero asset duplication.
 */

import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const PBR_BASE = '../floor-001/textures/pbr/';

function loadTex(loader, url, { srgb = false, repeat = [1, 1] } = {}) {
  const tex = loader.load(url);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSuite(loader, prefix, { repeat = [1, 1], color = 0xffffff, roughness = 0.85, metalness = 0.05, normalScale = 1.0 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    map: loadTex(loader, `${PBR_BASE}${prefix}_diff.webp`, { srgb: true, repeat }),
    normalMap: loadTex(loader, `${PBR_BASE}${prefix}_nor.webp`, { repeat }),
    roughnessMap: loadTex(loader, `${PBR_BASE}${prefix}_rough.webp`, { repeat }),
    roughness,
    metalness,
    normalScale: new THREE.Vector2(normalScale, normalScale),
  });
}

function makeSundialTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const cx = 512, cy = 512;

  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 500);
  grad.addColorStop(0, '#4e4135');
  grad.addColorStop(0.55, '#685947');
  grad.addColorStop(0.88, '#554738');
  grad.addColorStop(1, '#3d332a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Concentric stone rings & brass degree inlays
  const radii = [90, 175, 290, 415, 482];
  for (const r of radii) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r === 290 || r === 482 ? '#d9a44b' : '#b2863d';
    ctx.lineWidth = r === 482 ? 12 : 6;
    ctx.stroke();
  }

  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? 175 : 430;
    const r1 = 480;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = major ? '#e7bc6b' : 'rgba(217, 164, 75, 0.55)';
    ctx.lineWidth = major ? 5 : 2;
    ctx.stroke();
  }

  // Geometric Solglass 12-point solar compass
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(14, -22);
    ctx.lineTo(0, -165);
    ctx.lineTo(-14, -22);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#d8a64e' : '#9c7233';
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeAmberGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c97d28';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 64;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const hueShift = ((x * 13 + y * 29) % 5) * 6;
      const l = 52 + ((x + y * 3) % 4) * 5;
      ctx.fillStyle = `hsl(${34 + hueShift * 0.5}, 82%, ${l}%)`;
      ctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
      ctx.strokeStyle = '#332419';
      ctx.lineWidth = 4;
      ctx.strokeRect(x * cell, y * cell, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials() {
  const loader = new THREE.TextureLoader();

  const plazaStone = makeSuite(loader, 'cobble', { repeat: [14, 14], color: 0xe6d4b8, roughness: 0.78, normalScale: 1.1 });
  const terraceStone = makeSuite(loader, 'castle_stone', { repeat: [6, 2], color: 0xd8c3a5, roughness: 0.86, normalScale: 1.15 });
  const rotundaBrick = makeSuite(loader, 'castle_stone', { repeat: [10, 4], color: 0xb78462, roughness: 0.88, normalScale: 1.25 });
  const plasterWall = makeSuite(loader, 'plaster', { repeat: [3, 2], color: 0xf4e4cb, roughness: 0.88, normalScale: 0.8 });
  const terracottaRoof = makeSuite(loader, 'roof', { repeat: [4, 2], color: 0xd58a5c, roughness: 0.76, normalScale: 1.05 });
  const rivetedSteel = makeSuite(loader, 'dark_iron', { repeat: [6, 2], color: 0x626b75, roughness: 0.42, metalness: 0.82, normalScale: 1.2 });
  const darkIron = makeSuite(loader, 'dark_iron', { repeat: [3, 3], color: 0x3b4047, roughness: 0.46, metalness: 0.86, normalScale: 1.1 });
  const pierOak = makeSuite(loader, 'oak_wood', { repeat: [5, 2], color: 0xba8d64, roughness: 0.74, normalScale: 1.0 });

  const sundialDisk = new THREE.MeshStandardMaterial({
    map: makeSundialTexture(),
    roughness: 0.56,
    metalness: 0.28,
  });

  const brassPolished = new THREE.MeshStandardMaterial({
    color: 0xdcb05c,
    roughness: 0.24,
    metalness: 0.90,
  });

  const mirrorSurface = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    roughness: 0.06,
    metalness: 0.98,
    emissive: 0x402a08,
    emissiveIntensity: 0.25,
  });

  const amberGlass = new THREE.MeshPhysicalMaterial({
    map: makeAmberGlassTexture(),
    color: 0xffc670,
    roughness: 0.16,
    metalness: 0.08,
    transmission: 0.42,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const kilnGlow = new THREE.MeshStandardMaterial({
    color: 0xff8030,
    emissive: 0xff5a12,
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });

  const silicaGround = makeSuite(loader, 'plaster', { repeat: [32, 32], color: 0xffffff, roughness: 0.92, normalScale: 0.85 });
  silicaGround.vertexColors = true;

  return {
    plazaStone,
    terraceStone,
    rotundaBrick,
    plasterWall,
    terracottaRoof,
    rivetedSteel,
    darkIron,
    pierOak,
    sundialDisk,
    brassPolished,
    mirrorSurface,
    amberGlass,
    kilnGlow,
    silicaGround,
  };
}

export function loadSharedHdri(renderer, scene) {
  return new Promise((resolve) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    new RGBELoader().load(
      `${PBR_BASE}aincrad_sky_1k.hdr`,
      (hdr) => {
        const envMap = pmrem.fromEquirectangular(hdr).texture;
        scene.environment = envMap;
        scene.environmentIntensity = 0.72;
        hdr.dispose();
        pmrem.dispose();
        resolve(envMap);
      },
      undefined,
      () => {
        pmrem.dispose();
        resolve(null);
      }
    );
  });
}
