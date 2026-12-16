/**
 * Floor 042 (Solglass) — Hardcore Non-Magic Action Combat & 3-Phase Helioklaus Boss Engine (MIT)
 * Implements swept spatial blade hitboxes, Just Parry (55ms hitstop), Sana Switch! aggro swap,
 * Phase 2 outer-ring mirror steam-rupture break, and Phase 3 twin white-hot tongs.
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from './world-geometry.js';

export class BossCombatEngine {
  constructor(bossRig, sanaNpc, world, audio, { onToast, onPhaseBanner, onVictory, onDefeat }) {
    this.boss = bossRig;
    this.sana = sanaNpc;
    this.world = world;
    this.audio = audio;
    this.onToast = onToast;
    this.onPhaseBanner = onPhaseBanner;
    this.onVictory = onVictory;
    this.onDefeat = onDefeat;

    this.active = false;
    this.defeated = false;
    this.maxHp = 6000; // 6 canon bars x 1000 HP
    this.hp = this.maxHp;
    this.phase = 1;

    this.playerMaxHp = 1000;
    this.playerHp = 1000;
    this.playerMaxSp = 100;
    this.playerSp = 100;
    this.crystals = 3;
    this.buffs = { maxHpBonus: 0, spRegenBonus: 0, dmgBonus: 0, dodgeDiscount: 0, kilnTempered: false };
    this.parryStreak = 0;
    this.leapStart = new THREE.Vector3();
    this.leapEnd = new THREE.Vector3();
    this.steamNovaAnim = 0;

    // Player action timers
    this.attackTimer = 0;
    this.attackKind = 'light';
    this.attackHitApplied = false;
    this.postDelay = 0;
    this.skillCooldown = 0;
    this.parryTimer = 0;
    this.parryCooldown = 0;
    this.dodgeTimer = 0;
    this.dodgeDir = new THREE.Vector3();
    this.hitstopTimer = 0;
    this.screenShake = 0;

    // Switch! Ally (Sana)
    this.switchActiveTimer = 0;
    this.switchCooldown = 0;

    // Boss AI state machine
    this.bossState = 'idle'; // idle | chase | telegraph | strike | recover | stagger | beam_sweep
    this.bossTimer = 0;
    this.bossMove = 'cleave';
    this.bossHitApplied = false;
    this.bossShielded = false;
    this.staggerTimer = 0;
    this.walkPhase = 0;
  }

  applyFoodBuff(buff) {
    this.buffs.maxHpBonus = Math.max(this.buffs.maxHpBonus, buff.maxHpBonus || 0);
    this.buffs.spRegenBonus = Math.max(this.buffs.spRegenBonus, buff.spRegenBonus || 0);
    this.buffs.dmgBonus = Math.max(this.buffs.dmgBonus, buff.dmgBonus || 0);
    this.buffs.dodgeDiscount = Math.max(this.buffs.dodgeDiscount, buff.dodgeDiscount || 0);
    this.playerMaxHp = 1000 + this.buffs.maxHpBonus;
    this.playerHp = this.playerMaxHp;
  }

  applyKilnTemper() {
    this.buffs.kilnTempered = true;
  }

  enterArena(playerPos) {
    if (this.active || this.defeated) return;
    this.active = true;
    this.hp = this.maxHp;
    this.phase = 1;
    this.playerMaxHp = 1000 + this.buffs.maxHpBonus;
    this.playerHp = this.playerMaxHp;
    this.playerSp = this.playerMaxSp;
    this.crystals = 3;
    this.parryStreak = 0;
    this.bossState = 'chase';
    this.bossTimer = 1.6;
    this.bossShielded = false;
    this.staggerTimer = 0;
    this.switchActiveTimer = 0;
    this.switchCooldown = 0;
    this.boss.resetVisuals(WORLD_CONFIG.arenaCenter);
    for (const sm of this.boss.slagMeteors) { sm.rock.visible = false; sm.warn.visible = false; sm.active = false; }

    // Move Sana into Boss Arena for Switch! support
    const entryZ = WORLD_CONFIG.arenaCenter.z + 28;
    this.sana.group.position.set(playerPos.x - 4.5, 0, Math.min(entryZ, playerPos.z - 2));
    this.audio.playZone('boss');
    this.onPhaseBanner('PHASE I — 窯心鑄衛・赫利奧克勞斯', '精準彈反 [Q] 鐵鉗橫掃，或喊 Switch! [R] 交由紗奈拉走仇恨');
  }

  _armSlagBarrage(targetPos) {
    const bossPos = this.boss.root.position;
    this.boss.slagMeteors.forEach((sm, idx) => {
      const a = (idx / this.boss.slagMeteors.length) * Math.PI * 2 + Math.random() * 0.4;
      const dist = idx === 0 ? 0.5 : 4.2 + Math.random() * 4.5;
      const tx = THREE.MathUtils.clamp(targetPos.x + Math.cos(a) * dist, -26, 26);
      const tz = THREE.MathUtils.clamp(targetPos.z + Math.sin(a) * dist, WORLD_CONFIG.arenaCenter.z - 26, WORLD_CONFIG.arenaCenter.z + 26);
      sm.start.set(bossPos.x, 4.2, bossPos.z);
      sm.target.set(tx, 0.35, tz);
      sm.rock.position.copy(sm.start);
      sm.rock.visible = true;
      sm.warn.position.set(tx, 0.08, tz);
      sm.warn.visible = true;
      sm.active = true;
    });
    this.onToast('🔥 赫利奧克勞斯啟動「熔渣火雨」！閃開地面 5 個預警紅圈！');
  }

  resetFight(playerPos) {
    this.active = false;
    this.defeated = false;
    playerPos.set(0, 0, WORLD_CONFIG.arenaCenter.z + 28);
    this.enterArena(playerPos);
  }

  triggerLightAttack() {
    if (!this.active || this.attackTimer > 0 || this.postDelay > 0 || this.dodgeTimer > 0) return false;
    this.attackKind = 'light';
    this.attackTimer = 0.28;
    this.attackHitApplied = false;
    this.audio.playSlash(false);
    return true;
  }

  triggerSwordSkill() {
    if (!this.active || this.attackTimer > 0 || this.postDelay > 0 || this.dodgeTimer > 0) return false;
    if (this.skillCooldown > 0 || this.playerSp < 26) {
      this.onToast(this.skillCooldown > 0 ? '劍技冷卻中…' : '體力不足（需 26 SP）');
      return false;
    }
    this.playerSp -= 26;
    this.skillCooldown = 3.2;
    this.attackKind = 'skill';
    this.attackTimer = 0.48;
    this.postDelay = 0.24; // Canon Sword Skill post-motion delay!
    this.attackHitApplied = false;
    this.audio.playSlash(true);
    this.onToast('⚔️ 單手劍技《琥珀連星斬》！注意收招硬直！');
    return true;
  }

  triggerParry() {
    if (!this.active || this.parryCooldown > 0 || this.dodgeTimer > 0) return false;
    this.parryTimer = 0.34;
    this.parryCooldown = 0.85;
    this.audio.playSlash(false);
    return true;
  }

  triggerDodge(moveDir) {
    const cost = Math.round(18 * (1 - (this.buffs.dodgeDiscount || 0)));
    if (!this.active || this.dodgeTimer > 0 || this.playerSp < cost) return false;
    this.playerSp -= cost;
    this.dodgeTimer = 0.34;
    this.dodgeDir.copy(moveDir.lengthSq() > 0.01 ? moveDir : new THREE.Vector3(0, 0, 1)).normalize();
    return true;
  }

  triggerSwitch() {
    if (!this.active) return false;
    if (this.switchCooldown > 0) {
      this.onToast(`Switch! 紗奈換手冷卻中（${this.switchCooldown.toFixed(1)}s）`);
      return false;
    }
    this.switchActiveTimer = 5.5;
    this.switchCooldown = 11.0;
    this.postDelay = 0; // Switch cancels post-motion vulnerability!
    this.audio.playSwitchCall();
    this.onToast('⚡ Switch! 紗奈切入正面吸住赫利奧克勞斯仇恨（5.5 秒）— 趁機繞背或轉動外環銅鏡！');
    return true;
  }

  useCrystal() {
    if (!this.active) return false;
    if (this.crystals <= 0) {
      this.onToast('高階回復結晶已耗盡！');
      return false;
    }
    this.crystals -= 1;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 450);
    this.audio.playFishCatch(false);
    this.onToast(`💎 捏碎高階回復結晶！HP +450（剩餘 ${this.crystals}）`);
    return true;
  }

  triggerArenaMirror(mirror) {
    if (!this.active) return false;
    if (mirror.cooldown > 0) {
      this.onToast('該座外環反射銅鏡剛過熱，冷卻中…');
      return false;
    }
    mirror.cooldown = 10.0;
    mirror.beamTimer = 1.6;
    mirror.beam.visible = true;

    const toBoss = new THREE.Vector3().subVectors(
      new THREE.Vector3(this.boss.root.position.x, 3.2, this.boss.root.position.z),
      new THREE.Vector3(mirror.worldPos.x, 2.6, mirror.worldPos.z)
    );
    const dist = toBoss.length();
    mirror.beam.lookAt(this.boss.root.position.x, 3.2, this.boss.root.position.z);
    mirror.beam.scale.set(1.4, 1.4, dist);
    this.audio.playMirrorCrank(true);

    if (this.phase === 2 || this.bossShielded) {
      // Direct steam rupture break on Boss rear cooling pipes!
      this.bossShielded = false;
      this.bossState = 'stagger';
      this.staggerTimer = 6.0;
      this.bossTimer = 6.0;
      this.boss.focusBeam.material.opacity = 0;
      this.boss.telegraphMat.opacity = 0;
      this.boss.pipeMat.emissive.setHex(0x38bdf8);
      this.boss.pipeMat.emissiveIntensity = 2.6;
      this.screenShake = 0.45;
      this.audio.playSteamBurst();
      this.damageBoss(380, true);
      this.onPhaseBanner('💥 水冷管汽爆破甲！', '黃銅巨盾脫鎖 6 秒（傷害 ×1.6）— 全力輸出劍技！');
    } else {
      this.damageBoss(160, false);
      this.onToast('反射光束灼傷赫利奧克勞斯外甲！（於 Phase 2 舉盾期使用可觸發水冷管汽爆破甲）');
    }
    return true;
  }

  damageBoss(rawDmg, isBreak = false) {
    if (!this.active || this.defeated) return;
    let dmg = rawDmg;
    if (this.bossShielded && !isBreak) dmg *= 0.45;
    if (this.bossState === 'stagger') dmg *= 1.6;
    this.hp = Math.max(0, this.hp - Math.round(dmg));
    this.hitstopTimer = isBreak ? 0.065 : 0.045;
    this.screenShake = Math.max(this.screenShake, isBreak ? 0.35 : 0.14);
    this.audio.playHit(isBreak);

    const ratio = this.hp / this.maxHp;
    if (this.phase === 1 && ratio <= 0.66 && this.hp > 0) {
      this.phase = 2;
      this.bossShielded = true;
      this.bossState = 'chase';
      this.bossTimer = 1.2;
      this.onPhaseBanner('PHASE II — 天窗全開・聚光巨盾', '正面減傷 55%！喊 Switch! [R] 讓紗奈坦住，衝去外環銅鏡按 [F] 反打水冷管！');
    } else if (this.phase === 2 && ratio <= 0.30 && this.hp > 0) {
      this.phase = 3;
      this.bossShielded = false;
      this.boss.armorPlates.visible = false;
      this.boss.mirrorShield.visible = false;
      this.boss.leftHotBlade.visible = true;
      this.boss.hotIronMat.emissiveIntensity = 2.6;
      this.bossState = 'chase';
      this.bossTimer = 1.0;
      this.audio.playSteamBurst();
      this.onPhaseBanner('PHASE III — 卸甲超載・白熱雙鉗', '厚甲崩落移速大增！抓準 0.8s 前搖彈反 [Q] 或翻滾 [Shift] 決勝負！');
    } else if (this.hp <= 0) {
      this.defeated = true;
      this.active = false;
      this.boss.triggerShatter();
      this.audio.playVictoryShatter();
      this.sana.group.position.copy(this.sana.homePos);
      this.onVictory();
    }
  }

  _damagePlayer(dmg) {
    if (this.dodgeTimer > 0) {
      this.onToast('⚡ 翻滾無敵幀閃避成功！');
      return;
    }
    if (this.parryTimer > 0) {
      // JUST PARRY! (2 consecutive parries in Phase 3 trigger Overheat Counter 3.2s stagger!)
      this.parryTimer = 0;
      this.playerSp = Math.min(this.playerMaxSp, this.playerSp + 35);
      this.parryStreak += 1;
      const overload = this.phase === 3 && this.parryStreak >= 2;
      if (overload) this.parryStreak = 0;
      this.bossState = 'stagger';
      this.staggerTimer = overload ? 3.4 : 2.4;
      this.bossTimer = this.staggerTimer;
      this.boss.telegraphMat.opacity = 0;
      this.boss.focusBeam.material.opacity = 0;
      this.hitstopTimer = overload ? 0.08 : 0.065;
      this.screenShake = overload ? 0.5 : 0.38;
      this.audio.playParry();
      if (overload) {
        this.damageBoss(260, true);
        this.onPhaseBanner('🔥 過載反制 OVERHEAT COUNTER！', '雙鉗連彈過載停機 3.4 秒！立刻接劍技斬擊！', 3.0);
      } else {
        this.onToast('✨ JUST PARRY 精準彈反！赫利奧克勞斯失衡 2.4 秒，立刻反擊！');
      }
      return;
    }
    this.parryStreak = 0;

    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.screenShake = 0.3;
    this.audio.playHit(true);
    if (this.playerHp <= 0) {
      this.active = false;
      this.onDefeat();
    }
  }

  update(dt, playerPos, playerYaw) {
    if (this.defeated) {
      this.boss.updateShatter(dt);
      return;
    }
    if (!this.active) return;

    // Hitstop freeze frame for juicy blade impact!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }
    this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

    // Spin Boss clockwork gears faster per phase!
    const gearSpd = this.phase === 3 ? 4.8 : (this.phase === 2 ? 2.6 : 1.1);
    this.boss.gears.forEach((g, idx) => { g.rotation.z += dt * gearSpd * (idx % 2 === 0 ? 1 : -1.4); });

    // Expanding Steam Nova visual decay
    if (this.steamNovaAnim > 0) {
      this.steamNovaAnim = Math.max(0, this.steamNovaAnim - dt);
      const p = 1 - this.steamNovaAnim / 0.55;
      this.boss.steamNovaRing.scale.setScalar(1 + p * 3.8);
      this.boss.steamNovaMat.opacity = (1 - p) * 0.72;
    } else {
      this.boss.steamNovaMat.opacity = 0;
    }

    // Regen SP & decay cooldowns (includes food buff bonus!)
    this.playerSp = Math.min(this.playerMaxSp, this.playerSp + dt * (14 + (this.buffs.spRegenBonus || 0)));
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.parryTimer = Math.max(0, this.parryTimer - dt);
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.postDelay = Math.max(0, this.postDelay - dt);
    this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    if (this.switchActiveTimer > 0) this.switchActiveTimer = Math.max(0, this.switchActiveTimer - dt);

    // Dodge burst displacement
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      playerPos.addScaledVector(this.dodgeDir, dt * 16.5);
    }

    // Swept Player Weapon Hitbox check (true 3D distance + forward cone!)
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      const hitWindow = this.attackKind === 'skill' ? 0.24 : 0.14;
      if (!this.attackHitApplied && this.attackTimer <= hitWindow) {
        this.attackHitApplied = true;
        const toBoss = new THREE.Vector3().subVectors(this.boss.root.position, playerPos);
        toBoss.y = 0;
        const dist = toBoss.length();
        const forward = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
        const dot = dist > 0.01 ? forward.dot(toBoss.clone().normalize()) : 1;
        const range = this.attackKind === 'skill' ? 5.8 : 4.6;
        if (dist <= range && dot > 0.15) {
          const mult = 1 + (this.buffs.dmgBonus || 0) + (this.buffs.kilnTempered ? 0.15 : 0);
          const base = (this.attackKind === 'skill' ? 320 : 125) * mult;
          // Bonus backstab on rear cooling pipes!
          const bossFwd = new THREE.Vector3(Math.sin(this.boss.root.rotation.y), 0, Math.cos(this.boss.root.rotation.y));
          const isBack = bossFwd.dot(toBoss.clone().normalize()) > 0.35;
          this.damageBoss(isBack ? base * 1.35 : base, this.attackKind === 'skill');
        }
      }
    }

    // Update Sana AI Ally position (orbits or engages Boss during Switch!)
    const bossPos = this.boss.root.position;
    if (this.switchActiveTimer > 0) {
      const targetSana = bossPos.clone().add(new THREE.Vector3(0, 0, 3.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), performance.now() * 0.0018));
      this.sana.group.position.lerp(targetSana, dt * 5.2);
      this.sana.group.lookAt(bossPos.x, 0, bossPos.z);
      if (Math.random() < dt * 1.8) this.damageBoss(28, false);
    } else {
      const escortPos = new THREE.Vector3(playerPos.x - 4.2, 0, Math.min(WORLD_CONFIG.arenaCenter.z + 28, playerPos.z + 2.5));
      this.sana.group.position.lerp(escortPos, dt * 2.2);
      this.sana.group.lookAt(bossPos.x, 0, bossPos.z);
    }

    // Boss Target Selection (Switch! forces Boss onto Sana)
    const targetPos = this.switchActiveTimer > 0 ? this.sana.group.position : playerPos;
    const toTarget = new THREE.Vector3().subVectors(targetPos, bossPos);
    toTarget.y = 0;
    const dist = toTarget.length();
    const desiredYaw = Math.atan2(toTarget.x, toTarget.z);

    // Boss State Machine
    this.bossTimer -= dt;
    if (this.bossState === 'stagger') {
      this.boss.torso.rotation.x = 0.36;
      this.boss.leftArm.rotation.x = 0.25;
      this.boss.rightArm.rotation.x = 0.25;
      if (this.bossTimer <= 0) {
        this.bossState = 'chase';
        this.bossTimer = 1.4;
        this.boss.torso.rotation.x = 0;
        this.boss.pipeMat.emissive.setHex(0x000000);
        this.boss.pipeMat.emissiveIntensity = 0;
        if (this.phase === 2) this.bossShielded = true;
      }
      return;
    }

    this.boss.torso.rotation.x = THREE.MathUtils.lerp(this.boss.torso.rotation.x, 0, dt * 6);

    if (this.bossState === 'chase') {
      this.boss.root.rotation.y = THREE.MathUtils.lerp(this.boss.root.rotation.y, desiredYaw, dt * (this.phase === 3 ? 4.8 : 3.2));
      const moveSpeed = this.phase === 3 ? 6.6 : 4.2;
      if (dist > 4.8) {
        bossPos.addScaledVector(toTarget.clone().normalize(), moveSpeed * dt);
        this.walkPhase += dt * (this.phase === 3 ? 7.5 : 4.8);
        this.boss.leftLeg.rotation.x = Math.sin(this.walkPhase) * 0.45;
        this.boss.rightLeg.rotation.x = -Math.sin(this.walkPhase) * 0.45;
      }
      // Keep boss inside arena & outside player collision cylinder (prevents #213 camera-inside-boss bug!)
      const bdx = bossPos.x - WORLD_CONFIG.arenaCenter.x;
      const bdz = bossPos.z - WORLD_CONFIG.arenaCenter.z;
      const bd = Math.hypot(bdx, bdz);
      if (bd > 25) {
        bossPos.x = WORLD_CONFIG.arenaCenter.x + (bdx / bd) * 25;
        bossPos.z = WORLD_CONFIG.arenaCenter.z + (bdz / bd) * 25;
      }

      if (this.bossTimer <= 0 || dist < 5.6) {
        const roll = Math.random();
        if (this.phase === 2 && roll < 0.38) {
          this.bossMove = 'solar_sweep';
          this.bossTimer = 1.05;
        } else if (this.phase >= 2 && roll < 0.60) {
          this.bossMove = 'slag_barrage';
          this.bossTimer = 1.05;
          this._armSlagBarrage(targetPos);
        } else if (this.phase >= 2 && dist < 8.5 && roll < 0.78) {
          this.bossMove = 'steam_nova';
          this.bossTimer = 0.95;
        } else if (this.phase === 3 && roll < 0.88) {
          this.bossMove = 'leap_cleave';
          this.bossTimer = 1.05;
          this.leapStart.copy(bossPos);
          this.leapEnd.copy(targetPos);
        } else if (this.phase === 3) {
          this.bossMove = 'triple_thrust';
          this.bossTimer = 0.85;
        } else if (dist < 6.8) {
          this.bossMove = 'cleave';
          this.bossTimer = 0.88;
        } else {
          this.bossMove = 'slam';
          this.bossTimer = 1.05;
        }
        this.bossState = 'telegraph';
        this.bossHitApplied = false;
        this.audio.playTelegraph();
      }
    } else if (this.bossState === 'telegraph') {
      this.boss.root.rotation.y = THREE.MathUtils.lerp(this.boss.root.rotation.y, desiredYaw, dt * 3.5);
      this.boss.telegraphMat.opacity = 0.45 + Math.sin(performance.now() * 0.025) * 0.25;
      this.boss.telegraphRing.scale.setScalar(this.bossMove === 'steam_nova' ? 1.25 : (this.bossMove === 'slam' ? 1.15 : 0.82));

      if (this.bossMove === 'cleave' || this.bossMove === 'triple_thrust') {
        this.boss.rightArm.rotation.set(-1.75, -0.45, 0.3);
        if (this.bossMove === 'triple_thrust') this.boss.leftArm.rotation.set(-1.55, 0.35, -0.2);
      } else if (this.bossMove === 'slam' || this.bossMove === 'leap_cleave') {
        this.boss.rightArm.rotation.set(-2.6, 0, 0);
        this.boss.leftArm.rotation.set(-2.3, 0, 0);
        if (this.bossMove === 'leap_cleave') this.boss.pelvis.position.y = 1.65;
      } else if (this.bossMove === 'solar_sweep') {
        this.boss.lensMat.emissiveIntensity = 4.2;
        this.boss.focusBeam.material.opacity = 0.22;
      } else if (this.bossMove === 'steam_nova') {
        this.boss.pipeMat.emissive.setHex(0xff5500);
        this.boss.pipeMat.emissiveIntensity = 2.8;
      }

      if (this.bossTimer <= 0) {
        this.boss.pelvis.position.y = 2.15;
        if (this.bossMove === 'solar_sweep') {
          this.bossState = 'beam_sweep';
          this.bossTimer = 1.8;
        } else if (this.bossMove === 'slag_barrage') {
          this.bossState = 'slag_drop';
          this.bossTimer = 0.72;
        } else if (this.bossMove === 'leap_cleave') {
          this.bossState = 'leap_air';
          this.bossTimer = 0.65;
        } else {
          this.bossState = 'strike';
          this.bossTimer = 0.42;
        }
        this.boss.telegraphMat.opacity = 0;
      }
    } else if (this.bossState === 'slag_drop') {
      const p = 1 - Math.max(0, this.bossTimer / 0.72);
      for (const sm of this.boss.slagMeteors) {
        if (!sm.active) continue;
        sm.rock.position.lerpVectors(sm.start, sm.target, p);
        sm.rock.position.y += Math.sin(p * Math.PI) * 9.5;
        sm.rock.rotation.x += dt * 7;
      }
      if (this.bossTimer <= 0) {
        this.audio.playLeapImpact();
        this.screenShake = 0.32;
        let hit = false;
        for (const sm of this.boss.slagMeteors) {
          if (sm.active && Math.hypot(playerPos.x - sm.target.x, playerPos.z - sm.target.z) < 2.7) hit = true;
          sm.rock.visible = false;
          sm.warn.visible = false;
          sm.active = false;
        }
        if (hit && this.switchActiveTimer <= 0) this._damagePlayer(165);
        this.bossState = 'recover';
        this.bossTimer = 1.1;
      }
    } else if (this.bossState === 'leap_air') {
      const p = 1 - Math.max(0, this.bossTimer / 0.65);
      bossPos.lerpVectors(this.leapStart, this.leapEnd, p);
      bossPos.y = Math.sin(p * Math.PI) * 6.5;
      if (this.bossTimer <= 0) {
        bossPos.y = 0;
        this.audio.playLeapImpact();
        this.screenShake = 0.45;
        this.steamNovaAnim = 0.55;
        if (Math.hypot(playerPos.x - bossPos.x, playerPos.z - bossPos.z) < 7.2 && this.switchActiveTimer <= 0) {
          this._damagePlayer(225);
        }
        this.bossState = 'recover';
        this.bossTimer = 1.6; // Generous back-core punish window!
      }
    } else if (this.bossState === 'strike') {
      this.boss.rightArm.rotation.set(0.55, 0.65, 0);
      if (this.bossMove === 'triple_thrust') this.boss.leftArm.rotation.set(0.45, -0.5, 0);

      if (!this.bossHitApplied && this.bossTimer < 0.28) {
        this.bossHitApplied = true;
        const pDist = Math.hypot(playerPos.x - bossPos.x, playerPos.z - bossPos.z);
        if (this.bossMove === 'steam_nova') {
          this.steamNovaAnim = 0.55;
          this.boss.pipeMat.emissive.setHex(0x000000);
          this.boss.pipeMat.emissiveIntensity = 0;
          this.audio.playSteamBurst();
          this.screenShake = 0.32;
          if (pDist < 9.0 && this.switchActiveTimer <= 0) this._damagePlayer(160);
        } else {
          const reach = this.bossMove === 'slam' ? 8.0 : 6.2;
          if (pDist < reach && this.switchActiveTimer <= 0) {
            const dmg = this.bossMove === 'slam' ? 210 : (this.bossMove === 'triple_thrust' ? 185 : 155);
            this._damagePlayer(dmg);
          } else if (this.bossMove === 'slam') {
            this.screenShake = 0.24;
            this.audio.playHit(true);
          }
        }
      }
      if (this.bossTimer <= 0) {
        this.bossState = 'recover';
        this.bossTimer = this.phase === 3 ? 0.72 : 1.15;
      }
    } else if (this.bossState === 'beam_sweep') {
      this.boss.root.rotation.y += dt * 0.95;
      this.boss.focusBeam.material.opacity = 0.72;
      // Ray cone check against player
      const toPlayer = new THREE.Vector3().subVectors(playerPos, bossPos);
      toPlayer.y = 0;
      const pDist = toPlayer.length();
      const bFwd = new THREE.Vector3(Math.sin(this.boss.root.rotation.y), 0, Math.cos(this.boss.root.rotation.y));
      if (pDist < 26 && pDist > 2.0 && bFwd.dot(toPlayer.clone().normalize()) > 0.94 && !this.bossHitApplied) {
        this.bossHitApplied = true;
        this._damagePlayer(170);
      }
      if (this.bossTimer <= 0) {
        this.boss.focusBeam.material.opacity = 0;
        this.boss.lensMat.emissiveIntensity = 1.6;
        this.bossState = 'recover';
        this.bossTimer = 1.2;
      }
    } else if (this.bossState === 'recover') {
      this.boss.rightArm.rotation.set(THREE.MathUtils.lerp(this.boss.rightArm.rotation.x, -0.2, dt * 6), 0, 0);
      this.boss.leftArm.rotation.set(THREE.MathUtils.lerp(this.boss.leftArm.rotation.x, -0.2, dt * 6), 0, 0);
      if (this.bossTimer <= 0) {
        this.bossState = 'chase';
        this.bossTimer = this.phase === 3 ? 1.1 : 1.8;
      }
    }

    // Physical Boss-Player Body Separation (prevents walking inside Boss torso — fixes #213 anti-pattern!)
    const sepDx = playerPos.x - bossPos.x;
    const sepDz = playerPos.z - bossPos.z;
    const sepD = Math.hypot(sepDx, sepDz);
    const minSep = 2.45;
    if (sepD < minSep && sepD > 0.001) {
      playerPos.x = bossPos.x + (sepDx / sepD) * minSep;
      playerPos.z = bossPos.z + (sepDz / sepD) * minSep;
    }
  }
}
