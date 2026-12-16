/**
 * Floor 042 (Solglass) — Articulated Player, 3 Living NPCs (+ Sana Switch Ally) & 5.4m Boss Helioklaus (MIT)
 * Uses shared PBR GLBs when available with zero-pop articulated rigged geometry, plus SAO Polygon Shatter VFX.
 */

import * as THREE from 'three';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js';

function makeLimb(w, h, d, mat, pivotTop = true) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = pivotTop ? -h / 2 : 0;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

export function createPlayerRig() {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.62, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xdcb05c, roughness: 0.3, metalness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1d2b6, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.75 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdce6f2, roughness: 0.16, metalness: 0.94, emissive: 0x182638, emissiveIntensity: 0.25 });

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.26), coatMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  hips.add(torso);

  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.08, 0.29), trimMat);
  chestStrap.position.y = 0.34;
  chestStrap.rotation.z = 0.42;
  hips.add(chestStrap);

  const coatTail = makeLimb(0.50, 0.52, 0.28, coatMat, true);
  coatTail.position.set(0, 0.04, -0.02);
  hips.add(coatTail);

  const head = new THREE.Group();
  head.position.y = 0.68;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skinMat);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.y = 0.02;
  head.add(skull, hair);
  hips.add(head);

  const leftLeg = makeLimb(0.15, 0.88, 0.16, coatMat, true);
  leftLeg.position.set(-0.13, 0, 0);
  const rightLeg = makeLimb(0.15, 0.88, 0.16, coatMat, true);
  rightLeg.position.set(0.13, 0, 0);
  hips.add(leftLeg, rightLeg);

  const leftArm = makeLimb(0.13, 0.62, 0.13, coatMat, true);
  leftArm.position.set(-0.31, 0.52, 0);
  const rightArm = makeLimb(0.13, 0.62, 0.13, coatMat, true);
  rightArm.position.set(0.31, 0.52, 0);
  hips.add(leftArm, rightArm);

  // Damascus One-Handed Sword attached to RightHand socket
  const sword = new THREE.Group();
  sword.position.set(0, -0.58, 0.08);
  sword.rotation.x = Math.PI / 2;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 8), trimMat);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), trimMat);
  guard.position.y = 0.12;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.05, 0.018), bladeMat);
  blade.position.y = 0.66;
  blade.castShadow = true;
  sword.add(hilt, guard, blade);
  rightArm.add(sword);

  // Swept Sword Skill Trail Arc
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(new THREE.RingGeometry(0.95, 2.25, 20, 1, -Math.PI * 0.4, Math.PI * 0.9), arcMat);
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.y = 1.15;
  root.add(slashArc);

  // SAO Green Safe-Zone / Combat Diamond Cursor overhead
  const cursorMat = new THREE.MeshBasicMaterial({ color: 0x34e0a1, transparent: true, opacity: 0.88 });
  const cursor = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), cursorMat);
  cursor.position.y = 2.15;
  root.add(cursor);

  // Upgrade player to shared 360° PBR auto-rigged swordsman GLB when loaded
  let glbRig = null;
  loadSmartGlb('player_swordsman.glb', 'player', { targetHeight: 1.74 })
    .then((loaded) => {
      if (!loaded || !loaded.group) return;
      glbRig = loaded;
      loaded.group.position.set(0, 0, 0);
      root.add(loaded.group);
      hips.visible = false;
    })
    .catch(() => { /* keep articulated fallback */ });

  return {
    root,
    hips,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    coatTail,
    slashArc,
    arcMat,
    cursor,
    cursorMat,
    gaitPhase: 0,
    updateAnimation(dt, { speed = 0, sprinting = false, attackTimer = 0, attackKind = 'light', parryTimer = 0, dodgeTimer = 0, inCombat = false }) {
      cursor.rotation.y += dt * 2.2;
      cursor.position.y = 2.15 + Math.sin(performance.now() * 0.004) * 0.05;
      cursorMat.color.setHex(inCombat ? 0xf59e0b : 0x34e0a1);

      if (glbRig && typeof glbRig.update === 'function') {
        const stateName = dodgeTimer > 0 ? 'dodge' : (attackTimer > 0 ? 'attack' : (speed > 0.15 ? (sprinting ? 'sprint' : 'walk') : 'idle'));
        glbRig.update(dt, stateName, speed);
      }

      if (dodgeTimer > 0) {
        hips.rotation.x = (1 - dodgeTimer / 0.34) * Math.PI * 2;
        hips.position.y = 0.65;
        return;
      }
      hips.rotation.x = 0;

      if (speed > 0.15) {
        this.gaitPhase += dt * (sprinting ? 13.5 : 9.2);
        const amp = sprinting ? 0.72 : 0.48;
        leftLeg.rotation.x = Math.sin(this.gaitPhase) * amp;
        rightLeg.rotation.x = -Math.sin(this.gaitPhase) * amp;
        leftArm.rotation.x = -Math.sin(this.gaitPhase) * amp * 0.7;
        hips.position.y = 0.94 + Math.abs(Math.sin(this.gaitPhase)) * 0.06;
        coatTail.rotation.x = 0.25 + (sprinting ? 0.38 : 0.18) + Math.sin(this.gaitPhase * 2) * 0.08;
      } else {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 10);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 10);
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, dt * 10);
        hips.position.y = 0.94 + Math.sin(performance.now() * 0.003) * 0.015;
        coatTail.rotation.x = THREE.MathUtils.lerp(coatTail.rotation.x, 0.08, dt * 8);
      }

      if (parryTimer > 0) {
        rightArm.rotation.set(-1.15, -0.75, 0.55);
        leftArm.rotation.set(-0.9, 0.5, -0.3);
        arcMat.opacity = 0;
      } else if (attackTimer > 0) {
        const dur = attackKind === 'skill' ? 0.48 : 0.28;
        const p = 1 - attackTimer / dur;
        rightArm.rotation.set(-1.35 + p * 1.9, -0.9 + p * 2.2, 0.35);
        arcMat.color.setHex(attackKind === 'skill' ? 0xffc65c : 0x5eead4);
        arcMat.opacity = Math.sin(p * Math.PI) * (attackKind === 'skill' ? 0.92 : 0.62);
        slashArc.rotation.z = -0.7 + p * 2.4;
      } else {
        rightArm.rotation.set(
          THREE.MathUtils.lerp(rightArm.rotation.x, speed > 0.15 ? Math.sin(this.gaitPhase) * 0.35 : -0.15, dt * 10),
          THREE.MathUtils.lerp(rightArm.rotation.y, 0, dt * 10),
          THREE.MathUtils.lerp(rightArm.rotation.z, 0.12, dt * 10)
        );
        arcMat.opacity = 0;
      }
    },
  };
}

export const NPC_DATA = [
  {
    id: 'karlos',
    nameZh: '舊窯首席吹玻師・卡洛斯',
    role: '系統 AI NPC',
    pos: new THREE.Vector3(11.6, 0, -6.5),
    coatColor: 0x6b3f24,
    accentColor: 0xe6a14c,
    hairColor: 0xbcb9b2,
  },
  {
    id: 'sana',
    nameZh: '雲帆商隊驗光師・紗奈',
    role: 'Lv. 54 玩家 / Switch 支援',
    pos: new THREE.Vector3(-11.8, 0, 5.2),
    coatColor: 0x3b5842,
    accentColor: 0x7dd3fc,
    hairColor: 0x1e2028,
  },
  {
    id: 'gen',
    nameZh: '餘溫鏡湖釣叟・老源',
    role: 'Lv. 49 玩家 / 釣魚導師',
    pos: new THREE.Vector3(6.4, 0.18, 32.2),
    coatColor: 0x2c4764,
    accentColor: 0xd8b87e,
    hairColor: 0x8f8e8c,
  },
];

export function createNpcActors(scene) {
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xefd0b4, roughness: 0.72 });

  return NPC_DATA.map((cfg) => {
    const group = new THREE.Group();
    group.position.copy(cfg.pos);

    const coatMat = new THREE.MeshStandardMaterial({ color: cfg.coatColor, roughness: 0.72 });
    const accMat = new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.38, metalness: 0.45 });
    const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.75 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 10), coatMat);
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);

    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.36), accMat);
    sash.position.y = 1.15;
    group.add(sash);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), skinMat);
    head.position.y = 1.62;
    head.castShadow = true;
    group.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    hair.position.y = 1.64;
    group.add(hair);

    // Extra iconic prop per NPC (Karlos blowpipe, Sana rapier, Gen fishing rod + straw hat)
    if (cfg.id === 'gen') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.05, 14), accMat);
      brim.position.y = 1.78;
      group.add(brim);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 3.2, 6), accMat);
      rod.position.set(0.36, 1.6, 0.75);
      rod.rotation.x = 0.72;
      group.add(rod);
    } else if (cfg.id === 'karlos') {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 8), accMat);
      pipe.position.set(0.32, 1.05, 0.18);
      pipe.rotation.z = -0.18;
      group.add(pipe);
    } else if (cfg.id === 'sana') {
      const rapier = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 1.15, 6), accMat);
      rapier.position.set(-0.32, 0.92, 0.12);
      rapier.rotation.x = 0.55;
      group.add(rapier);
    }

    // Floating SAO Quest Marker Diamond
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16),
      new THREE.MeshBasicMaterial({ color: cfg.id === 'gen' ? 0x38bdf8 : 0xfbbf24 })
    );
    marker.position.y = 2.25;
    group.add(marker);

    scene.add(group);
    return {
      ...cfg,
      homePos: cfg.pos.clone(),
      group,
      marker,
      update(dt, t, playerPos, inBossMode = false) {
        marker.rotation.y = t * 1.9;
        marker.position.y = 2.22 + Math.sin(t * 3.0) * 0.07;
        marker.visible = !(cfg.id === 'sana' && inBossMode);
        if (!inBossMode || cfg.id !== 'sana') {
          const dist = group.position.distanceTo(playerPos);
          if (dist < 10) {
            const targetYaw = Math.atan2(playerPos.x - group.position.x, playerPos.z - group.position.z);
            group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetYaw, dt * 4);
          }
        }
      },
    };
  });
}

export function createHelioklausBoss(scene, arenaCenter) {
  const root = new THREE.Group();
  root.position.set(arenaCenter.x, 0, arenaCenter.z - 8);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3f4650, roughness: 0.36, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca84a, roughness: 0.26, metalness: 0.92 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xffd278, emissive: 0xff6a14, emissiveIntensity: 1.6, roughness: 0.1 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xb87333, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.32, metalness: 0.85 });
  const hotIronMat = new THREE.MeshStandardMaterial({ color: 0x452b22, emissive: 0xff4500, emissiveIntensity: 1.2, roughness: 0.38, metalness: 0.8 });

  // Lower pelvis & heavy hydraulic legs (5.4m total height!)
  const pelvis = new THREE.Group();
  pelvis.position.y = 2.15;
  root.add(pelvis);

  const leftLeg = makeLimb(0.76, 2.15, 0.82, steelMat, true);
  leftLeg.position.set(-0.92, 0, 0);
  const rightLeg = makeLimb(0.76, 2.15, 0.82, steelMat, true);
  rightLeg.position.set(0.92, 0, 0);
  pelvis.add(leftLeg, rightLeg);

  // Upper torso furnace chassis
  const torso = new THREE.Group();
  torso.position.y = 0.2;
  pelvis.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.22, 2.15, 8), steelMat);
  chest.position.y = 1.1;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Detachable Brass Armor Plates (blown off in Phase 3!)
  const armorPlates = new THREE.Group();
  for (const sx of [-1.42, 1.42]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 1.35), brassMat);
    pauldron.position.set(sx, 1.9, 0);
    pauldron.castShadow = true;
    armorPlates.add(pauldron);
  }
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.36), brassMat);
  chestPlate.position.set(0, 1.25, 1.15);
  armorPlates.add(chestPlate);
  torso.add(armorPlates);

  // Convex Optical Furnace Core Lens
  const coreLens = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), lensMat);
  coreLens.position.set(0, 1.25, 1.28);
  torso.add(coreLens);

  // Head helm & optical visor
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.92, 8), brassMat);
  head.position.y = 2.65;
  head.castShadow = true;
  torso.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.56), lensMat);
  visor.position.set(0, 2.68, 0.36);
  torso.add(visor);

  // 4 Rear Copper Cooling Pipes (vulnerable target for Phase 2 mirror deflection!)
  for (const [px, pz] of [[-0.7, -1.15], [0.7, -1.15], [-0.4, -1.35], [0.4, -1.35]]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.3, 8), pipeMat);
    pipe.position.set(px, 2.1, pz);
    pipe.rotation.x = -0.22;
    pipe.castShadow = true;
    torso.add(pipe);
  }

  // Left Arm + 3.2m Polished Brass Mirror Shield (shed in Phase 3)
  const leftArm = new THREE.Group();
  leftArm.position.set(-1.82, 1.85, 0);
  const lUpper = makeLimb(0.56, 2.1, 0.56, steelMat, true);
  leftArm.add(lUpper);

  const mirrorShield = new THREE.Group();
  mirrorShield.position.set(-0.3, -1.55, 0.55);
  const shieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 2.4), brassMat);
  shieldFrame.castShadow = true;
  const shieldFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.08, metalness: 0.98 })
  );
  shieldFace.rotation.y = Math.PI / 2;
  shieldFace.position.x = 0.18;
  mirrorShield.add(shieldFrame, shieldFace);
  leftArm.add(mirrorShield);

  // Phase 3 Left White-Hot Tongs Blade (hidden until Phase 3)
  const leftHotBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 0.38), hotIronMat);
  leftHotBlade.position.set(0, -2.55, 0.45);
  leftHotBlade.rotation.x = 0.35;
  leftHotBlade.visible = false;
  leftArm.add(leftHotBlade);
  torso.add(leftArm);

  // Right Arm + Long-Handle Forged Tongs Hammer
  const rightArm = new THREE.Group();
  rightArm.position.set(1.82, 1.85, 0);
  const rUpper = makeLimb(0.56, 2.1, 0.56, steelMat, true);
  rightArm.add(rUpper);

  const tongsShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.8, 8), steelMat);
  tongsShaft.position.set(0, -2.3, 0.75);
  tongsShaft.rotation.x = 0.62;
  const tongsHead = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.35, 0.85), hotIronMat);
  tongsHead.position.set(0, -3.55, 1.75);
  tongsHead.castShadow = true;
  rightArm.add(tongsShaft, tongsHead);
  torso.add(rightArm);

  // Boss Focus Beam & Ground Telegraph Ring (pure optical/physical cues!)
  const focusBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.95, 28, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  focusBeam.rotation.x = Math.PI / 2;
  focusBeam.position.set(0, 3.4, 15);
  root.add(focusBeam);

  const telegraphMat = new THREE.MeshBasicMaterial({ color: 0xff4d2e, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 7.6, 32), telegraphMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.08;
  root.add(telegraphRing);

  // Polygon Shatter Pool (110 triangular crystals for canon SAO victory burst!)
  const shatterGroup = new THREE.Group();
  shatterGroup.visible = false;
  const shards = [];
  const shardGeo = new THREE.TetrahedronGeometry(0.45);
  for (let i = 0; i < 110; i++) {
    const sm = new THREE.Mesh(
      shardGeo,
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffd27a : (i % 3 === 1 ? 0x67e8f9 : 0xffffff),
        transparent: true,
        opacity: 1,
      })
    );
    shatterGroup.add(sm);
    shards.push({
      mesh: sm,
      vel: new THREE.Vector3((Math.random() - 0.5) * 14, 3 + Math.random() * 11, (Math.random() - 0.5) * 14),
      rot: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
    });
  }
  scene.add(shatterGroup);
  scene.add(root);

  return {
    root,
    pelvis,
    torso,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    armorPlates,
    mirrorShield,
    leftHotBlade,
    lensMat,
    pipeMat,
    hotIronMat,
    focusBeam,
    telegraphRing,
    telegraphMat,
    shatterGroup,
    shards,
    triggerShatter() {
      root.visible = false;
      shatterGroup.visible = true;
      shatterGroup.position.copy(root.position);
      for (const s of shards) {
        s.mesh.position.set((Math.random() - 0.5) * 2.8, 0.8 + Math.random() * 4.2, (Math.random() - 0.5) * 2.8);
        s.mesh.material.opacity = 1;
        s.mesh.scale.setScalar(0.6 + Math.random() * 1.1);
      }
    },
    updateShatter(dt) {
      if (!shatterGroup.visible) return;
      for (const s of shards) {
        s.mesh.position.addScaledVector(s.vel, dt);
        s.vel.y -= 6.5 * dt;
        s.mesh.rotation.x += s.rot.x * dt;
        s.mesh.rotation.y += s.rot.y * dt;
        s.mesh.material.opacity = Math.max(0, s.mesh.material.opacity - dt * 0.42);
      }
    },
    resetVisuals(arenaCenterPos) {
      root.visible = true;
      shatterGroup.visible = false;
      root.position.set(arenaCenterPos.x, 0, arenaCenterPos.z - 8);
      root.rotation.set(0, 0, 0);
      armorPlates.visible = true;
      mirrorShield.visible = true;
      leftHotBlade.visible = false;
      focusBeam.material.opacity = 0;
      telegraphMat.opacity = 0;
      pipeMat.emissive.setHex(0x000000);
      pipeMat.emissiveIntensity = 0;
    },
  };
}
