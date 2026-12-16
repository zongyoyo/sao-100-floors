/**
 * Floor 042 (Solglass) — Northwest Silica Ravine Field Combat & White Quartz Mining (MIT)
 * Implements canon non-magic ecology from floors/floor-042/README.md:
 *  - Sandstone canyon rock arches casting cool physical shadow zones
 *  - Mirrorback Beetles (Lv. 58): heat-hardened in sunlight (-75% dmg), lure into shadow for
 *    3-second thermal-shock brittleness (x2.5 dmg)!
 *  - 4 White Quartz Ore Veins for harvesting high-purity silica sand
 */

import * as THREE from 'three';

function buildMirrorbackBeetleMesh() {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2f2822, roughness: 0.72, metalness: 0.35 });
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    emissive: 0x92540c,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.92,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4d2e });

  // Domed iridescent silica carapace
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), shellMat);
  shell.scale.set(0.92, 0.58, 1.32);
  shell.position.y = 0.85;
  shell.castShadow = true;
  g.add(shell);

  // Dorsal mirror ridge
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 1.9), shellMat);
  ridge.position.set(0, 1.28, -0.05);
  g.add(ridge);

  // Head & twin curved mandibles
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), darkMat);
  head.position.set(0, 0.65, 1.25);
  g.add(head);
  for (const sx of [-0.26, 0.26]) {
    const mand = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), darkMat);
    mand.position.set(sx, 0.56, 1.65);
    mand.rotation.set(Math.PI / 2, 0, sx > 0 ? 0.38 : -0.38);
    g.add(mand);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), eyeMat);
    eye.position.set(sx * 0.85, 0.78, 1.56);
    g.add(eye);
  }

  // 6 Articulated insect legs
  const legs = [];
  for (let i = 0; i < 3; i++) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 1.05, 6), darkMat);
      leg.position.set(sx * 0.98, 0.48, -0.65 + i * 0.65);
      leg.rotation.z = sx * 0.62;
      g.add(leg);
      legs.push(leg);
    }
  }

  // Overhead status ring (Gold = Hardened, Ice Blue = Shadow-Brittle!)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  const statusRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.6, 24), ringMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.08;
  g.add(statusRing);

  return { group: g, shellMat, ringMat, legs };
}

export class SilicaRavineSystem {
  constructor(scene, mats, getGroundHeight, audio, { onToast, onCollectQuartz, onKillBeetle, onPlayerHit }) {
    this.scene = scene;
    this.getGroundHeight = getGroundHeight;
    this.audio = audio;
    this.onToast = onToast;
    this.onCollectQuartz = onCollectQuartz;
    this.onKillBeetle = onKillBeetle;
    this.onPlayerHit = onPlayerHit;

    this.group = new THREE.Group();
    scene.add(this.group);

    // 1. Sculpted Sandstone Rock Arches casting physical Shadow Zones in NW Silica Ravine!
    this.shadowZones = [
      { x: -78, z: -64, r: 9.5 },
      { x: -102, z: -84, r: 10.0 },
      { x: -72, z: -96, r: 9.5 },
    ];
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xcab08c, roughness: 0.90 });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x101828, transparent: true, opacity: 0.44, depthWrite: false });

    for (const sz of this.shadowZones) {
      const gy = getGroundHeight(sz.x, sz.z);
      // Giant curved stone arch overhead
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9.2, 2.2, 8, 18, Math.PI), sandstoneMat);
      arch.position.set(sz.x, gy - 0.5, sz.z);
      arch.rotation.y = (sz.x * 0.1) % Math.PI;
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.group.add(arch);

      // Visible dark cool shadow patch on ground so players clearly read the Shadow-Brittle trap!
      const patch = new THREE.Mesh(new THREE.CircleGeometry(sz.r, 24), shadowMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(sz.x, gy + 0.09, sz.z);
      this.group.add(patch);
    }

    // Canyon perimeter sandstone spires
    for (const [rx, rz, h, rad] of [
      [-124, -68, 20, 9], [-120, -104, 24, 11], [-90, -118, 22, 10],
      [-56, -112, 18, 8], [-116, -48, 16, 8],
    ]) {
      const gy = getGroundHeight(rx, rz);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), sandstoneMat);
      spire.position.set(rx, gy + h * 0.45, rz);
      spire.castShadow = true;
      this.group.add(spire);
    }

    // 2. 4 White Quartz Ore Veins for Mining
    const quartzMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.65,
      roughness: 0.14,
      metalness: 0.25,
    });
    const veinCoords = [[-66, -58], [-92, -68], [-110, -96], [-64, -102]];
    this.veins = veinCoords.map(([vx, vz], idx) => {
      const gy = getGroundHeight(vx, vz);
      const vg = new THREE.Group();
      vg.position.set(vx, gy, vz);
      const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15), sandstoneMat);
      baseRock.scale.set(1.2, 0.65, 1.1);
      baseRock.position.y = 0.45;
      vg.add(baseRock);
      const crystals = [];
      for (let c = 0; c < 4; c++) {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.42 + (c % 2) * 0.16), quartzMat);
        cr.scale.set(0.65, 1.5, 0.65);
        cr.position.set((c - 1.5) * 0.34, 0.95 + (c % 2) * 0.2, (c % 2 - 0.5) * 0.3);
        cr.rotation.z = (c - 1.5) * 0.24;
        vg.add(cr);
        crystals.push(cr);
      }
      this.group.add(vg);
      return { id: `quartz-${idx}`, worldPos: new THREE.Vector3(vx, gy, vz), group: vg, crystals, cooldown: 0 };
    });

    // 3. 3 Patroling Mirrorback Beetles (Lv. 58)
    const beetleSpawns = [
      new THREE.Vector3(-68, 0, -68),
      new THREE.Vector3(-94, 0, -78),
      new THREE.Vector3(-82, 0, -102),
    ];
    this.beetles = beetleSpawns.map((sp, idx) => {
      const rig = buildMirrorbackBeetleMesh();
      sp.y = getGroundHeight(sp.x, sp.z);
      rig.group.position.copy(sp);
      this.group.add(rig.group);
      return {
        id: `beetle-${idx}`,
        home: sp.clone(),
        pos: sp.clone(),
        rig,
        maxHp: 460,
        hp: 460,
        alive: true,
        respawnTimer: 0,
        brittleTimer: 0,
        attackCd: 1.5,
        windup: 0,
      };
    });
  }

  isInShadow(pos) {
    for (const sz of this.shadowZones) {
      if (Math.hypot(pos.x - sz.x, pos.z - sz.z) <= sz.r) return true;
    }
    return false;
  }

  mineVein(vein) {
    if (vein.cooldown > 0) {
      this.onToast(`白石英礦脈再生中（剩餘 ${vein.cooldown.toFixed(0)}s）`);
      return;
    }
    vein.cooldown = 35;
    vein.crystals.forEach((c) => { c.visible = false; });
    this.audio.playHarvest();
    if (this.onCollectQuartz) this.onCollectQuartz();
  }

  handlePlayerSwing(playerPos, playerYaw, rawDmg) {
    let hitAny = false;
    const forward = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
    for (const b of this.beetles) {
      if (!b.alive) continue;
      const toB = new THREE.Vector3().subVectors(b.pos, playerPos);
      toB.y = 0;
      const d = toB.length();
      if (d > 4.6) continue;
      const dot = d > 0.01 ? forward.dot(toB.clone().normalize()) : 1;
      if (dot < 0.1) continue;

      hitAny = true;
      const brittle = b.brittleTimer > 0;
      const dmg = Math.round(rawDmg * (brittle ? 2.5 : 0.28));
      b.hp = Math.max(0, b.hp - dmg);
      this.audio.playHit(brittle);

      if (!brittle) {
        this.onToast(`🛡 鏡背甲蟲陽光下矽甲硬化（僅造成 ${dmg} 傷）！把牠引進旁邊巨岩「陰影」使其驟冷脆裂！`, 3.4);
      } else {
        this.onToast(`💥 陰影脆裂破防！對鏡背甲蟲造成 ${dmg} 傷害（剩餘 HP ${b.hp}/${b.maxHp}）`, 2.2);
      }

      if (b.hp <= 0) {
        b.alive = false;
        b.respawnTimer = 28;
        b.rig.group.visible = false;
        this.audio.playParry();
        if (this.onKillBeetle) this.onKillBeetle();
      }
    }
    return hitAny;
  }

  getNearestVein(playerPos) {
    for (const v of this.veins) {
      if (playerPos.distanceTo(v.worldPos) < 3.6) return v;
    }
    return null;
  }

  update(dt, t, playerPos, isDodging) {
    // Regenerate mined quartz veins
    for (const v of this.veins) {
      if (v.cooldown > 0) {
        v.cooldown = Math.max(0, v.cooldown - dt);
        if (v.cooldown <= 0) v.crystals.forEach((c) => { c.visible = true; });
      }
    }

    // Update Mirrorback Beetles
    for (const b of this.beetles) {
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.alive = true;
          b.hp = b.maxHp;
          b.pos.copy(b.home);
          b.brittleTimer = 0;
          b.rig.group.position.copy(b.pos);
          b.rig.group.visible = true;
        }
        continue;
      }

      // Check Shadow-Brittle physics!
      if (this.isInShadow(b.pos)) {
        if (b.brittleTimer <= 0) {
          this.onToast('❄️ 鏡背甲蟲進入巨岩陰影！矽質背甲驟冷脆裂（傷害 ×2.5）！', 2.8);
        }
        b.brittleTimer = 5.0;
      } else if (b.brittleTimer > 0) {
        b.brittleTimer = Math.max(0, b.brittleTimer - dt);
      }

      const brittle = b.brittleTimer > 0;
      b.rig.shellMat.color.setHex(brittle ? 0x67e8f9 : 0xe6b85c);
      b.rig.shellMat.emissive.setHex(brittle ? 0x0284c7 : 0x92540c);
      b.rig.ringMat.color.setHex(brittle ? 0x38bdf8 : 0xf59e0b);

      // Chase player inside Silica Ravine or return to home patrol
      const distPlayer = Math.hypot(playerPos.x - b.pos.x, playerPos.z - b.pos.z);
      const distHome = Math.hypot(b.home.x - b.pos.x, b.home.z - b.pos.z);
      b.attackCd = Math.max(0, b.attackCd - dt);

      let moveDir = null;
      let spd = 3.2;
      if (distPlayer < 22 && distHome < 32) {
        if (distPlayer > 2.8) {
          moveDir = new THREE.Vector3(playerPos.x - b.pos.x, 0, playerPos.z - b.pos.z).normalize();
          spd = brittle ? 3.0 : 4.5;
        } else if (b.attackCd <= 0) {
          b.attackCd = 2.2;
          if (!isDodging && this.onPlayerHit) this.onPlayerHit(75);
        }
      } else if (distHome > 2.5) {
        moveDir = new THREE.Vector3(b.home.x - b.pos.x, 0, b.home.z - b.pos.z).normalize();
        spd = 3.0;
      }

      if (moveDir) {
        b.pos.addScaledVector(moveDir, spd * dt);
        b.pos.y = this.getGroundHeight(b.pos.x, b.pos.z);
        b.rig.group.position.copy(b.pos);
        const yaw = Math.atan2(moveDir.x, moveDir.z);
        b.rig.group.rotation.y = THREE.MathUtils.lerp(b.rig.group.rotation.y, yaw, dt * 6);
        b.rig.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 11 + i) * 0.35; });
      }
    }
  }
}
