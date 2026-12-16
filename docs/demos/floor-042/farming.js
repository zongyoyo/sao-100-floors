/**
 * Floor 042 (Solglass) — Ducknight's Sunwarm Homestead Farming, Cooking Pot & Leisure Systems (MIT)
 * Non-magic life-skill gameplay:
 *  - 6 physical 3D farm plots (Sow -> Water -> Grow -> Harvest; x1.5 growth when Heliostats align!)
 *  - 4 Act V crops: Golden Wheat, Sunherb, Amber Melon, Glass Tomato
 *  - 4 real combat-buff cooking recipes linking Farming + Emberglass Basin Fishing
 *  - Duck companion feeding & water-droplet / steam particle bursts
 */

import * as THREE from 'three';

export const CROP_DEFS = [
  { id: 'wheat', nameZh: '金麥', growSec: 12, col: 65, color: 0xeab308, fruitType: 'stalk' },
  { id: 'sunherb', nameZh: '日照香草', growSec: 14, col: 80, color: 0x22c55e, fruitType: 'herb' },
  { id: 'melon', nameZh: '琥珀蜜瓜', growSec: 18, col: 130, color: 0xf59e0b, fruitType: 'melon' },
  { id: 'tomato', nameZh: '琉璃番茄', growSec: 15, col: 95, color: 0xef4444, fruitType: 'berry' },
];

export const COOK_RECIPES = [
  {
    id: 'herb_trout',
    nameZh: '香草烤琉璃鱒',
    desc: '回復滿血＋Boss 戰最大 HP 上限 +150',
    requires: { crops: { sunherb: 1 }, fishAny: 1 },
    buff: { maxHpBonus: 150, spRegenBonus: 0, dmgBonus: 0.05, dodgeDiscount: 0, label: '香草烤琉璃鱒 (HP+150)' },
  },
  {
    id: 'wheat_soup',
    nameZh: '金麥溫礦魚湯',
    desc: '耐力回復速度 +35%（持續整場戰鬥）',
    requires: { crops: { wheat: 1 }, fishAny: 1 },
    buff: { maxHpBonus: 60, spRegenBonus: 5.5, dmgBonus: 0, dodgeDiscount: 0, label: '金麥溫礦魚湯 (SP回復+35%)' },
  },
  {
    id: 'melon_cooler',
    nameZh: '琥珀蜜瓜冰露',
    desc: '閃避翻滾體力消耗 -25%＋跑速微幅提升',
    requires: { crops: { melon: 1 }, fishAny: 0 },
    buff: { maxHpBonus: 50, spRegenBonus: 2.0, dmgBonus: 0, dodgeDiscount: 0.25, label: '琥珀蜜瓜冰露 (閃避省力)' },
  },
  {
    id: 'ducknight_feast',
    nameZh: 'Ducknight 招牌・鴨騎士農家大鍋',
    desc: '最大 HP +250、劍技與斬擊傷害 +18%、耐力回復 +25%！',
    requires: { crops: { wheat: 1, tomato: 1 }, fishAny: 1 },
    buff: { maxHpBonus: 250, spRegenBonus: 3.8, dmgBonus: 0.18, dodgeDiscount: 0.12, label: '鴨騎士農家大鍋 (全強化!)' },
  },
];

function buildCropVisual(cropDef, stage) {
  const g = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8c47, roughness: 0.78 });
  const fruitMat = new THREE.MeshStandardMaterial({
    color: cropDef.color,
    emissive: cropDef.color,
    emissiveIntensity: stage === 2 ? 0.28 : 0.05,
    roughness: 0.35,
  });

  const positions = [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45], [0, 0]];
  for (const [px, pz] of positions) {
    if (stage === 0) {
      // Sprout
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 5), leafMat);
      s.position.set(px, 0.18, pz);
      g.add(s);
    } else if (stage === 1) {
      // Growing foliage
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.52, 6), leafMat);
      stem.position.set(px, 0.30, pz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22), leafMat);
      crown.position.set(px, 0.56, pz);
      g.add(stem, crown);
    } else {
      // Mature harvestable crop!
      if (cropDef.fruitType === 'melon') {
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 7), leafMat);
        vine.position.set(px, 0.12, pz);
        const melon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), fruitMat);
        melon.scale.set(1.1, 0.92, 1.0);
        melon.position.set(px, 0.32, pz);
        melon.castShadow = true;
        g.add(vine, melon);
      } else if (cropDef.fruitType === 'stalk') {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.95, 6), fruitMat);
        stalk.position.set(px, 0.52, pz);
        const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), fruitMat);
        head.position.set(px, 1.05, pz);
        head.castShadow = true;
        g.add(stalk, head);
      } else {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28), leafMat);
        bush.position.set(px, 0.36, pz);
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), fruitMat);
        fruit.position.set(px + 0.12, 0.52, pz + 0.08);
        fruit.castShadow = true;
        g.add(bush, fruit);
      }
    }
  }
  return g;
}

export class SunwarmHomestead {
  constructor(scene, mats, audio, savedPlots, { onToast, onHarvest }) {
    this.scene = scene;
    this.audio = audio;
    this.onToast = onToast;
    this.onHarvest = onHarvest;
    this.selectedCropIdx = 0;

    this.group = new THREE.Group();
    scene.add(this.group);

    this.soilDryMat = new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.94 });
    this.soilWetMat = new THREE.MeshStandardMaterial({ color: 0x3b2718, roughness: 0.62 });

    // 6 raised timber garden plots in a 3x2 grid inside expanded Sunwarm Homestead (-33.5..-26.7, z: 46.5..49.9)
    this.plots = [];
    const baseX = -33.5;
    const baseZ = 46.5;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const idx = row * 3 + col;
        const px = baseX + col * 3.4;
        const pz = baseZ + row * 3.4;

        const plotGroup = new THREE.Group();
        plotGroup.position.set(px, 0.08, pz);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.28, 2.65), mats.pierOak);
        frame.position.y = 0.14;
        frame.castShadow = true;
        frame.receiveShadow = true;
        plotGroup.add(frame);

        const soil = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 2.35), this.soilDryMat);
        soil.position.y = 0.20;
        soil.receiveShadow = true;
        plotGroup.add(soil);

        const readyGlow = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.42, 24),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
        );
        readyGlow.rotation.x = -Math.PI / 2;
        readyGlow.position.y = 0.34;
        plotGroup.add(readyGlow);

        const cropHolder = new THREE.Group();
        cropHolder.position.y = 0.26;
        plotGroup.add(cropHolder);
        this.group.add(plotGroup);

        // Pre-seed two plots with ready/growing crops so the homestead looks alive on first arrival!
        const initSaved = savedPlots && savedPlots[idx];
        const state = initSaved || (idx === 0
          ? { cropId: 'melon', watered: true, growth: 1.0 }
          : (idx === 1 ? { cropId: 'wheat', watered: true, growth: 1.0 } : { cropId: null, watered: false, growth: 0 }));

        const plot = {
          index: idx,
          worldPos: new THREE.Vector3(px, 0.15, pz),
          soil,
          readyGlow,
          cropHolder,
          cropId: state.cropId,
          watered: Boolean(state.watered),
          growth: Number(state.growth) || 0,
          renderedStage: -1,
        };
        this._rebuildPlotMesh(plot);
        this.plots.push(plot);
      }
    }

    // Water splash particle burst pool
    this.splashes = [];
    const dropGeo = new THREE.SphereGeometry(0.06, 6, 5);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      this.group.add(m);
      this.splashes.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
  }

  _spawnSplash(pos) {
    for (const s of this.splashes) {
      s.mesh.visible = true;
      s.mesh.position.set(pos.x + (Math.random() - 0.5) * 1.1, pos.y + 0.55, pos.z + (Math.random() - 0.5) * 1.1);
      s.vel.set((Math.random() - 0.5) * 2.4, 1.8 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4);
      s.life = 0.55;
    }
  }

  _rebuildPlotMesh(plot) {
    while (plot.cropHolder.children.length > 0) {
      plot.cropHolder.remove(plot.cropHolder.children[0]);
    }
    plot.soil.material = plot.watered ? this.soilWetMat : this.soilDryMat;
    if (!plot.cropId) {
      plot.renderedStage = -1;
      plot.readyGlow.material.opacity = 0;
      return;
    }
    const def = CROP_DEFS.find((c) => c.id === plot.cropId) || CROP_DEFS[0];
    const stage = plot.growth >= 1 ? 2 : (plot.growth >= 0.45 ? 1 : 0);
    plot.renderedStage = stage;
    plot.cropHolder.add(buildCropVisual(def, stage));
    plot.readyGlow.material.opacity = stage === 2 ? 0.65 : 0;
  }

  getSelectedCrop() {
    return CROP_DEFS[this.selectedCropIdx];
  }

  cycleSeed() {
    this.selectedCropIdx = (this.selectedCropIdx + 1) % CROP_DEFS.length;
    return this.getSelectedCrop();
  }

  serialize() {
    return this.plots.map((p) => ({ cropId: p.cropId, watered: p.watered, growth: Number(p.growth.toFixed(2)) }));
  }

  getPlotPrompt(plot) {
    if (!plot.cropId) {
      const seed = this.getSelectedCrop();
      return `[F] 播種「${seed.nameZh}」（[T] 可切換種子）`;
    }
    const def = CROP_DEFS.find((c) => c.id === plot.cropId) || CROP_DEFS[0];
    if (plot.growth >= 1) return `[F] 🌾 收成成熟的「${def.nameZh}」！`;
    if (!plot.watered) return `[F] 💧 提溫礦渠水澆灌「${def.nameZh}」`;
    const pct = Math.floor(plot.growth * 100);
    return `[F] 💧 再次澆水催熟「${def.nameZh}」（${pct}%，生長加速！）`;
  }

  interactPlot(plot) {
    if (!plot.cropId) {
      const seed = this.getSelectedCrop();
      plot.cropId = seed.id;
      plot.watered = false;
      plot.growth = 0.05;
      this._rebuildPlotMesh(plot);
      this.audio.playWatering();
      this.onToast(`🌱 已在第 ${plot.index + 1} 畦播下「${seed.nameZh}」！再按 [F] 澆溫礦水開始生長`);
      return 'sown';
    }
    const def = CROP_DEFS.find((c) => c.id === plot.cropId) || CROP_DEFS[0];
    if (plot.growth >= 1) {
      plot.cropId = null;
      plot.watered = false;
      plot.growth = 0;
      this._rebuildPlotMesh(plot);
      this.audio.playHarvest();
      if (this.onHarvest) this.onHarvest(def);
      return 'harvested';
    }
    // Watering: first water starts growth; watering again gives +38% solar-warm boost so players never feel stuck waiting!
    plot.watered = true;
    plot.growth = Math.min(1, plot.growth + 0.38);
    this._spawnSplash(plot.worldPos);
    this.audio.playWatering();
    this._rebuildPlotMesh(plot);
    this.onToast(
      plot.growth >= 1
        ? `✨ 「${def.nameZh}」在溫室暖陽下完全成熟了！按 [F] 收成！`
        : `💧 澆灌溫礦水完成！「${def.nameZh}」長勢來到 ${Math.floor(plot.growth * 100)}%`
    );
    return 'watered';
  }

  update(dt, t, mirrorsAligned = false) {
    const mult = mirrorsAligned ? 1.5 : 1.0;
    for (const p of this.plots) {
      if (p.cropId && p.watered && p.growth < 1) {
        const def = CROP_DEFS.find((c) => c.id === p.cropId) || CROP_DEFS[0];
        p.growth = Math.min(1, p.growth + (dt / def.growSec) * mult);
        const stage = p.growth >= 1 ? 2 : (p.growth >= 0.45 ? 1 : 0);
        if (stage !== p.renderedStage) this._rebuildPlotMesh(p);
      }
      if (p.renderedStage === 2) {
        p.readyGlow.material.opacity = 0.45 + Math.sin(t * 4.5 + p.index) * 0.25;
        p.cropHolder.rotation.z = Math.sin(t * 2.1 + p.index) * 0.035;
      }
    }

    for (const s of this.splashes) {
      if (s.life > 0) {
        s.life -= dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.vel.y -= 8.5 * dt;
        if (s.life <= 0) s.mesh.visible = false;
      }
    }
  }
}

export function canCookRecipe(recipe, cropsBag, fishLog) {
  for (const [k, need] of Object.entries(recipe.requires.crops || {})) {
    if ((cropsBag[k] || 0) < need) return false;
  }
  const totalFish = Object.values(fishLog || {}).reduce((a, b) => a + b, 0);
  if (totalFish < (recipe.requires.fishAny || 0)) return false;
  return true;
}

export function consumeRecipeIngredients(recipe, cropsBag, fishLog) {
  for (const [k, need] of Object.entries(recipe.requires.crops || {})) {
    cropsBag[k] = Math.max(0, (cropsBag[k] || 0) - need);
  }
  let fishNeed = recipe.requires.fishAny || 0;
  if (fishNeed > 0) {
    // Prefer common fish before consuming rare Gilded Trout
    for (const fid of ['glass_trout', 'copper_carp', 'kiln_bass', 'gilded_trout']) {
      while (fishNeed > 0 && (fishLog[fid] || 0) > 0) {
        fishLog[fid] -= 1;
        fishNeed -= 1;
      }
    }
  }
}
