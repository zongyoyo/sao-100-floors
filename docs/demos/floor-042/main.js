/**
 * Floor 042 (Solglass) — Main WebGL2 Runtime (MIT)
 * Integrates: Shared LINK START, Shared AincradSky, Floor-001 Contact AO Cinema Pipeline,
 * Shared BgmCrossfader, Shared Aincrad System Menu, Heliostat Optics, Basin Fishing & Boss Combat.
 */

import * as THREE from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData, loadPreset } from '../../shared/sky/sky-render.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
import { createMenu, settingsPanel, syncSettings, paintVolume } from '../../shared/aincrad-ui/menu.js';
import { createMaterials, loadSharedHdri } from './textures.js';
import { SolglassAudio } from './audio.js';
import { WORLD_CONFIG, buildSolglassWorld, getGroundHeight, resolveHorizontalCollision } from './world-geometry.js';
import { createPlayerRig, createNpcActors, createHelioklausBoss } from './entities.js';
import { EmberglassFishing } from './fishing.js';
import { SunwarmHomestead, CROP_DEFS, COOK_RECIPES, canCookRecipe, consumeRecipeIngredients } from './farming.js';
import { SilicaRavineSystem } from './field-combat.js';
import { BossCombatEngine } from './combat.js';

const SAVE_KEY = 'sao_f042_solglass_v1';

function loadState() {
  const defaults = {
    branch: null,
    mirrorsAligned: false,
    bossCleared: false,
    rareFishCaught: false,
    fishLog: {},
    crops: { wheat: 1, sunherb: 1, melon: 0, tomato: 0 },
    plots: null,
    activeBuff: null,
    kilnTempered: false,
    homesteadHarvested: false,
    feastCooked: false,
    ducksFed: 0,
    quartzSand: 0,
    beetlesDefeated: 0,
    col: 1200,
    prefs: { quality: 'auto', show: true, skip: false, quiet: false, radar: true, muted: false, effects: 65, ambient: 45 },
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed, crops: { ...defaults.crops, ...(parsed.crops || {}) }, prefs: { ...defaults.prefs, ...(parsed.prefs || {}) } };
    }
  } catch { /* ignore storage restrictions */ }
  return defaults;
}

function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

const WAYPOINTS = [
  { id: 'plaza', label: '01 轉移門廣場', pos: [0, 0, 16], yaw: Math.PI },
  { id: 'terraces', label: '02 映光金稻梯田', pos: [-39, 0, 12], yaw: -Math.PI * 0.45 },
  { id: 'ravine', label: '03 白砂蝕谷（野外戰）', pos: [-62, 0, -56], yaw: -Math.PI * 0.72 },
  { id: 'homestead', label: '04 日暖田莊 Ducknight', pos: [-26, 0.1, 41], yaw: 0 },
  { id: 'basin', label: '05 餘溫鏡湖釣魚', pos: [8, 0.2, 61.5], yaw: 0 },
  { id: 'island', label: '06 湖心映月亭', pos: [8, 0.45, 92], yaw: 0 },
  { id: 'cantilever', label: '07 東緣垂鏡棧橋', pos: [112, 1.4, 0], yaw: Math.PI / 2 },
  { id: 'rotunda', label: '08 聚光圓窯 Boss', pos: [0, 0, -114], yaw: Math.PI, requiresGate: true },
];

export async function startFloor042() {
  const errEl = document.getElementById('err');
  const canvasHost = document.getElementById('stage');
  const state = loadState();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    errEl.textContent = `WebGL 初始化失敗：${e.message}`;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd8b88c, 0.00145);

  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 1400);

  // Shared 4x MSAA Contact AO + Bloom Pipeline (strictly calls pipeline.render(scene)!)
  const pipeline = createAincradCinemaPipeline(renderer, camera);
  if (pipeline) pipeline.setMood('dusk');

  // Lighting (driven by Shared AincradSky)
  const dirLight = new THREE.DirectionalLight(0xffdfb0, 2.5);
  dirLight.position.set(-48, 52, 26);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 5;
  dirLight.shadow.camera.far = 260;
  const sc = 105;
  dirLight.shadow.camera.left = -sc;
  dirLight.shadow.camera.right = sc;
  dirLight.shadow.camera.top = sc;
  dirLight.shadow.camera.bottom = -sc;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.03;
  scene.add(dirLight, dirLight.target);

  const hemiLight = new THREE.HemisphereLight(0xffe7c2, 0x4b3b2c, 0.95);
  scene.add(hemiLight);

  // Load Shared Aincrad Sky + Floor 042 Preset
  const clock = new AincradClock();
  clock.setHours(16.65); // Golden Amber Dusk default for Act V Solglass
  let sky = null;
  try {
    await loadStarData();
    const preset = await loadPreset('./sky-preset.json');
    sky = new AincradSky({ renderer, scene, camera, preset });
  } catch {
    scene.background = new THREE.Color(0xc89a66);
  }

  // Load Shared CC0 HDRI IBL (non-blocking)
  loadSharedHdri(renderer, scene);

  // Materials, Audio, World & Entities
  const mats = createMaterials();
  const audio = new SolglassAudio();
  audio.setVolumes(state.prefs.effects / 100, state.prefs.ambient / 100);
  audio.setMuted(state.prefs.muted);

  const world = buildSolglassWorld(scene, mats);
  if (state.mirrorsAligned) {
    for (const h of world.heliostats) {
      h.offsetDeg = 0;
      h.syncTransform();
    }
    world.setGateUnlocked(true);
  }

  const player = createPlayerRig();
  const playerPos = new THREE.Vector3(0, 0, 16);
  let playerYaw = Math.PI;
  player.root.position.copy(playerPos);
  scene.add(player.root);

  const npcs = createNpcActors(scene);
  const sanaNpc = npcs.find((n) => n.id === 'sana');
  const bossRig = createHelioklausBoss(scene, WORLD_CONFIG.arenaCenter);

  // UI Helpers
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  function showToast(msg, sec = 3.2) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastTimer = sec;
  }

  const bannerEl = document.getElementById('phase-banner');
  const bannerTitle = document.getElementById('phase-title');
  const bannerSub = document.getElementById('phase-sub');
  let bannerTimer = 0;
  function showPhaseBanner(title, sub, sec = 4.2) {
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    bannerEl.classList.add('show');
    bannerTimer = sec;
  }

  // Fishing System
  const fishing = new EmberglassFishing(scene, audio, {
    onToast: (m) => showToast(m, 3.0),
    onCatch: (fish) => {
      state.fishLog[fish.id] = (state.fishLog[fish.id] || 0) + 1;
      state.col += fish.col;
      if (fish.rare) {
        state.rareFishCaught = true;
        showPhaseBanner('🎣 釣獲稀有魚王：金紋琉璃鱒！', `獲得 ${fish.col} Col · 老源木棧道油燈永久點亮（flag_f042_gilded_trout_caught）`, 5.0);
      } else {
        showToast(`🎣 釣獲「${fish.nameZh}」！售予工坊／旅棧獲得 +${fish.col} Col`, 4.0);
      }
      saveState(state);
      syncHudSummary();
    },
  });

  // Ducknight's Sunwarm Homestead 3D Farming System
  const homestead = new SunwarmHomestead(scene, mats, audio, state.plots, {
    onToast: (m) => showToast(m, 3.2),
    onHarvest: (cropDef) => {
      state.crops[cropDef.id] = (state.crops[cropDef.id] || 0) + 1;
      state.col += cropDef.col;
      if (!state.homesteadHarvested) {
        state.homesteadHarvested = true;
        state.col += 350;
        showPhaseBanner('🌾 日暖田莊首次豐收！', `收成「${cropDef.nameZh}」＋獎金 350 Col！快去旁邊紅磚露營鍋煮一鍋農家菜！`, 4.6);
      } else {
        showToast(`🌾 收成「${cropDef.nameZh}」×1（+${cropDef.col} Col），可投入露營鍋烹調或餵小鴨！`, 3.6);
      }
      state.plots = homestead.serialize();
      saveState(state);
      syncHudSummary();
    },
  });

  // Northwest Silica Ravine Field Combat (Mirrorback Beetles + White Quartz Mining!)
  const fieldRavine = new SilicaRavineSystem(scene, mats, getGroundHeight, audio, {
    onToast: (m, sec) => showToast(m, sec || 3.0),
    onCollectQuartz: () => {
      state.quartzSand = (state.quartzSand || 0) + 1;
      state.col += 120;
      saveState(state);
      syncHudSummary();
      showToast(`⛏️ 採集高純度「白石英砂」×1（+120 Col，累計 ${state.quartzSand} 袋）！`);
    },
    onKillBeetle: () => {
      state.beetlesDefeated = (state.beetlesDefeated || 0) + 1;
      state.quartzSand = (state.quartzSand || 0) + 1;
      state.col += 220;
      saveState(state);
      syncHudSummary();
      showPhaseBanner('⚔️ 討伐鏡背甲蟲（Lv. 58）！', `獲得 高純白石英砂 ×1 ＋ 220 Col（累計討伐 ${state.beetlesDefeated} 隻）`, 3.6);
    },
    onPlayerHit: (dmg) => {
      combat.playerHp = Math.max(50, combat.playerHp - dmg);
      combat.screenShake = 0.22;
      audio.playHit(true);
      showToast(`💥 遭鏡背甲蟲衝撞（HP -${dmg}）！往巨岩陰影拉打！`, 2.0);
    },
  });
  let fieldSwingTimer = 0;

  // Boss Combat Engine
  const combat = new BossCombatEngine(bossRig, sanaNpc, world, audio, {
    onToast: (m) => showToast(m, 3.0),
    onPhaseBanner: (t, s) => showPhaseBanner(t, s, 4.5),
    onVictory: () => {
      state.bossCleared = true;
      state.col += 1800;
      saveState(state);
      syncHudSummary();
      document.getElementById('victory-overlay').classList.add('show');
    },
    onDefeat: () => {
      showPhaseBanner('HP 歸零 — 緊急轉移至圓窯入口', '點擊「再次挑戰」重整陣型（按 Q 彈反、R 呼叫紗奈 Switch!）', 5.0);
      document.getElementById('retry-btn').style.display = 'inline-block';
    },
  });
  if (state.activeBuff) combat.applyFoodBuff(state.activeBuff);
  if (state.kilnTempered) combat.applyKilnTemper();
  if (state.bossCleared) {
    combat.defeated = true;
    bossRig.root.visible = false;
  }

  // Shared Aincrad System Menu
  const menuDialog = document.getElementById('window');
  const menu = createMenu(menuDialog, {
    status: ['狀態', 'STATUS'],
    quests: ['任務', 'QUESTS'],
    fish: ['魚獲', 'FISHING'],
    settings: ['設定', 'SYSTEM'],
  }, 'FLOOR 042 // SOLGLASS');

  function renderMenuTab(id) {
    if (id === 'status') {
      const aligned = world.heliostats.filter((h) => h.aligned).length;
      const innPrice = state.branch === 'true_anneal' ? '1,155 Col（工藝固守）' : (state.branch === 'fast_glass' ? '880 Col（商會補貼）' : '1,050 Col（標準）');
      menu.render({
        id,
        info: `Col: ${state.col}`,
        html: `
          <div style="display:grid;gap:10px;font-size:13px;line-height:1.7">
            <div><strong>第 042 層｜琥珀窯都與映光梯田（Solglass）</strong></div>
            <div>所屬大幕：第五幕「繁花工藝與中樞大都會」 · 直徑 5.9 km · 鋼鐵可見度 35%</div>
            <div>定日鏡校準：<strong>${aligned} / 3</strong>（${world.isGateOpen() ? '雙金屬熱閘已開啟' : '待校準'}）</div>
            <div>主線抉擇：<strong>${state.branch === 'true_anneal' ? '分支 A｜慢速退火固守工藝' : (state.branch === 'fast_glass' ? '分支 B｜快冷鏡片商會補貼' : '尚未抉擇（請洽卡洛斯／紗奈）')}</strong></div>
            <div>松煙旅棧房價：${innPrice}</div>
            <div>守層 Boss 赫利奧克勞斯：<strong>${state.bossCleared ? '✅ 已討伐（LA：琥珀折光・日冕直劍）' : '⚔️ 待攻略（6 血條）'}</strong></div>
          </div>
        `,
      });
    } else if (id === 'quests') {
      menu.render({
        id,
        info: 'ACTIVE ARCS',
        html: `
          <div style="display:grid;gap:12px;font-size:13px;line-height:1.65">
            <div><strong>📜 主線《裂鏡的黃昏》</strong><br/>1. 登西坡定日鏡梯田，按 [F] 校準三座黃銅定日鏡對準北方受光稜鏡。<br/>2. 與卡洛斯或紗奈對話決定退火路線。<br/>3. 穿過開啟的青銅巨門，討伐守層 Boss「窯心鑄衛・赫利奧克勞斯」。</div>
            <div><strong>🌾 農家樂支線《鴨騎士的日暖田莊》</strong><br/>在西南溫室找 <strong>Ducknight</strong> 與小鴨「暖羽」種植作物（${state.homesteadHarvested ? '✅ 已豐收' : '進行中'}），並用露營鑄鐵鍋烹調招牌料理（${state.feastCooked ? '✅ 已開鍋' : '待烹調'}）。</div>
            <div><strong>🎣 支線《鏡湖的斷劍捲線器》</strong><br/>前往城南「餘溫鏡湖」木棧道與老源交談，按 [F] 下竿捕獲稀有魚王「金紋琉璃鱒」（目前：${state.rareFishCaught ? '✅ 已完成' : '進行中'}）。</div>
          </div>
        `,
      });
    } else if (id === 'fish') {
      const fishRows = [
        ['琉璃鱗鱒', state.fishLog.glass_trout || 0],
        ['銅鰓鯉', state.fishLog.copper_carp || 0],
        ['熔紋鱸', state.fishLog.kiln_bass || 0],
        ['金紋琉璃鱒（稀有）', state.fishLog.gilded_trout || 0],
      ].map(([n, c]) => `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.08)"><span>🎣 ${n}</span><strong>× ${c}</strong></div>`).join('');
      const cropRows = CROP_DEFS.map((c) => `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.08)"><span>🌾 ${c.nameZh}</span><strong>× ${state.crops[c.id] || 0}</strong></div>`).join('');
      menu.render({
        id,
        info: 'HOMESTEAD & BASIN',
        html: `<div style="font-size:13px;line-height:1.65"><div style="margin-bottom:6px"><strong>日暖田莊農產</strong>（餵鴨次數：${state.ducksFed} 次）：</div>${cropRows}<div style="margin:10px 0 6px"><strong>餘溫鏡湖漁獲</strong>：</div>${fishRows}</div>`,
      });
    } else {
      menu.render({ id: 'settings', info: 'LOCAL PREFS', html: settingsPanel(state.prefs) });
      syncSettings(menuDialog, state.prefs);
    }
  }

  menuDialog.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'close' || act === 'back') {
      menuDialog.close();
      return;
    }
    if (act.startsWith('tab-')) {
      renderMenuTab(act.slice(4));
      return;
    }
    if (act.startsWith('quality-')) {
      state.prefs.quality = act.slice(8);
      renderer.setPixelRatio(state.prefs.quality === 'smooth' ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      syncSettings(menuDialog, state.prefs);
      saveState(state);
    } else if (act.startsWith('toggle-')) {
      const k = act.slice(7);
      state.prefs[k] = !state.prefs[k];
      if (k === 'muted') audio.setMuted(state.prefs.muted);
      syncSettings(menuDialog, state.prefs);
      saveState(state);
    }
  });

  menuDialog.addEventListener('input', (ev) => {
    if (ev.target.matches('input[type="range"]')) {
      paintVolume(ev.target);
      const key = ev.target.dataset.range;
      if (key === 'effects' || key === 'ambient') {
        state.prefs[key] = Number(ev.target.value);
        audio.setVolumes(state.prefs.effects / 100, state.prefs.ambient / 100);
      }
    }
  });
  menuDialog.addEventListener('change', () => saveState(state));

  // NPC Dialog Panel
  const dlgEl = document.getElementById('hud-dialog');
  const dlgName = document.getElementById('dlg-name');
  const dlgText = document.getElementById('dlg-text');
  const dlgActions = document.getElementById('dlg-actions');
  let dialogOpen = false;

  function closeDialog() {
    dialogOpen = false;
    dlgEl.classList.remove('show');
  }

  function openNpcDialog(npc) {
    dialogOpen = true;
    dlgEl.classList.add('show');
    dlgName.textContent = `${npc.nameZh}（${npc.role}）`;
    dlgActions.innerHTML = '';

    const aligned = world.heliostats.filter((h) => h.aligned).length;
    if (npc.id === 'karlos') {
      if (state.branch === 'true_anneal') {
        dlgText.textContent = '「十二小時慢速退火撐住了。這批四色燈籍濾片夠送進第 49 層最深的長昏——別忘了，圓窯裡的赫利奧克勞斯舉盾時，用外環銅鏡反光打它背後的水冷管！」';
      } else if (state.branch === 'fast_glass') {
        dlgText.textContent = '「商會的快冷片是省事，松煙旅棧也降價了……但黃昏強逆光時，你自己看三號鏡的光束會不會抖。門開了就進去吧，活著走上第 43 層。」';
      } else {
        dlgText.textContent = aligned === 3
          ? '「三座定日鏡都咬合了！但在放行第 49 層商隊濾片前，鐵冠商會開出補貼換快冷量產。你怎麼看？這決定會改變整座主城的物價與光路。」'
          : `「別拿劍去砍北邊的青銅巨門——那是雙金屬熱敏鎖。先去西坡梯田按 [F] 校準三座黃銅定日鏡（目前 ${aligned}/3），光束一匯聚，門自己就會燙開。」`;
        if (!state.branch) {
          addDialogChoice('分支 A｜支持慢速退火（濾片零瑕疵、旅棧 +10% Col）', () => {
            state.branch = 'true_anneal';
            saveState(state);
            syncHudSummary();
            showToast('🔥 已選定分支 A：工藝固守（flag_f042_true_anneal）！獲得琥珀淬火砂包');
            closeDialog();
          });
          addDialogChoice('分支 B｜接受商會快冷補貼（旅棧降至 880 Col、黃昏光路微色散）', () => {
            state.branch = 'fast_glass';
            saveState(state);
            syncHudSummary();
            showToast('⚖️ 已選定分支 B：商路妥協（flag_f042_fast_glass_deal）！主城物價調降');
            closeDialog();
          });
        }
      }
    } else if (npc.id === 'sana') {
      dlgText.textContent = state.bossCleared
        ? '「赫利奧克勞斯倒下了！我會把你的通關紀錄附在送往第 49 層邁延山丘的雲帆商隊貨單上——通往第 43 層的鋼梯已開放。」'
        : '「這些四色濾片（琥珀、靛、青、緋）是給第 49 層商隊過暗夜交易道用的，原料來自第 41 層白貓鎮。只要西坡三座定日鏡校準開門，進入圓窯後按 [R] 喊 Switch!，我會替你拉住 Boss 正面仇恨！」';
    } else if (npc.id === 'gen') {
      dlgText.textContent = state.rareFishCaught
        ? '「你居然用我的斷劍捲線器拉起了金紋琉璃鱒！這盞防霧油燈我會一直替你留著——打累了就回棧道喝碗魚湯。」'
        : '「北方迷宮隨時都在，不急。這片餘溫鏡湖匯聚退火窯排出的 25.5°C 溫礦水，站在棧道邊按 [F] 拋竿就能釣魚。秘訣和劍士彈反一樣：魚暴衝（紅條）時別硬扯，鬆手卸力！」';
      addDialogChoice('🎣 立刻在棧道拋竿釣魚', () => {
        closeDialog();
        playerPos.copy(WORLD_CONFIG.pierPos);
        playerYaw = 0;
        fishing.startCast(playerPos, state.rareFishCaught);
      });
    } else if (npc.id === 'ducknight') {
      const bonusNote = state.mirrorsAligned ? '西坡定日鏡一對準，我溫室的作物生長直接飆到 1.5 倍速！' : '要是你能幫忙把西坡定日鏡校準，溫室反光板亮起來，作物會長得更快喔！';
      dlgText.textContent = `「嗨，旅人！我是 Ducknight，旁邊嘎嘎叫那隻是暖羽。通關交給急著往前衝的人，在這裡先把這六塊溫室地種好、釣兩條湖魚丟進紅磚大鍋燉香才是正經事！${bonusNote}」`;
      addDialogChoice('🍲 開啟紅磚露營鑄鐵鍋（現場煮增益料理）', () => openCookingDialog());
      addDialogChoice('🌾 向 Ducknight 討免費體驗包（金麥＋日照香草各 +1）', () => {
        state.crops.wheat = (state.crops.wheat || 0) + 1;
        state.crops.sunherb = (state.crops.sunherb || 0) + 1;
        saveState(state);
        syncHudSummary();
        audio.playHarvest();
        showToast('🎁 Ducknight 塞給你剛採的「金麥」與「日照香草」各 ×1！');
        closeDialog();
      });
      addDialogChoice('🦆 餵小鴨暖羽吃麥粒', () => {
        closeDialog();
        feedDuckBuddy();
      });
    }
    addDialogChoice('關閉對話', closeDialog);
  }

  function openCookingDialog() {
    dialogOpen = true;
    dlgEl.classList.add('show');
    dlgName.textContent = '🍲 日暖田莊・紅磚露營鑄鐵鍋（Ducknight 農家料理）';
    const totalFish = Object.values(state.fishLog).reduce((a, b) => a + b, 0);
    dlgText.textContent = `現有食材｜金麥 ×${state.crops.wheat || 0}、日照香草 ×${state.crops.sunherb || 0}、琥珀蜜瓜 ×${state.crops.melon || 0}、琉璃番茄 ×${state.crops.tomato || 0}、湖魚總計 ×${totalFish}。挑選一道現場烹調獲得戰前增益：`;
    dlgActions.innerHTML = '';
    for (const r of COOK_RECIPES) {
      const ok = canCookRecipe(r, state.crops, state.fishLog);
      const reqParts = Object.entries(r.requires.crops || {}).map(([k, v]) => `${(CROP_DEFS.find((c) => c.id === k)?.nameZh || k)}×${v}`);
      if (r.requires.fishAny) reqParts.push(`任意湖魚×${r.requires.fishAny}`);
      addDialogChoice(`${ok ? '🔥' : '🔒'} ${r.nameZh}（需 ${reqParts.join('+')}｜${r.desc}）`, () => {
        if (!canCookRecipe(r, state.crops, state.fishLog)) {
          showToast(`食材不足！需：${reqParts.join(' + ')}（可在溫室種田或南邊鏡湖釣魚）`);
          return;
        }
        consumeRecipeIngredients(r, state.crops, state.fishLog);
        state.activeBuff = r.buff;
        if (r.id === 'ducknight_feast') state.feastCooked = true;
        combat.applyFoodBuff(r.buff);
        audio.playCooking();
        saveState(state);
        syncHudSummary();
        showPhaseBanner(`🍲 烹調完成：${r.nameZh}！`, `已獲得永久戰前增益：${r.desc}`, 4.2);
        closeDialog();
      });
    }
    addDialogChoice('離開露營鍋', closeDialog);
  }

  function feedDuckBuddy() {
    state.ducksFed = (state.ducksFed || 0) + 1;
    world.triggerDuckHappy();
    audio.playDuckQuack();
    saveState(state);
    showToast(`🦆 暖羽開心地拍翅轉圈嘎嘎叫！（累計餵鴨 ${state.ducksFed} 次）`);
  }

  function addDialogChoice(label, fn) {
    const b = document.createElement('button');
    b.className = 'sao-btn';
    b.textContent = label;
    b.onclick = fn;
    dlgActions.appendChild(b);
  }

  // Controls & Input State (camYaw = 0 places camera south of player looking north into Solglass Plaza)
  const keys = {};
  let camYaw = 0;
  let camPitch = 0.28;
  let camDist = 7.4;
  let firstPerson = false;
  let scenicMode = null; // null | 'bench' | 'overlook'
  let todIndex = 1; // 0: dawn, 1: dusk, 2: noon, 3: night
  let dragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  function applyTodPreset(tod) {
    document.querySelectorAll('[data-tod]').forEach((x) => x.classList.toggle('active', x.dataset.tod === tod));
    if (tod === 'noon') { clock.setHours(12.5); if (pipeline) pipeline.setMood('afternoon'); }
    else if (tod === 'dusk') { clock.setHours(16.65); if (pipeline) pipeline.setMood('dusk'); }
    else if (tod === 'dawn') { clock.setHours(6.2); if (pipeline) pipeline.setMood('dawn'); }
    else { clock.setHours(21.5); if (pipeline) pipeline.setMood('dawn'); }
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    keys[code] = true;
    audio.unlock();

    if (menuDialog.open) return;
    if (code === 'Escape') {
      if (dialogOpen) { closeDialog(); return; }
      if (scenicMode) { scenicMode = null; showToast('已離開觀景／休憩視角。'); return; }
      if (fishing.isActive()) { fishing.cancel('已收竿結束釣魚。'); return; }
      renderMenuTab('status');
      menuDialog.showModal();
      return;
    }
    if (dialogOpen) return;

    if (scenicMode && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) {
      scenicMode = null;
    }

    if (fishing.isActive()) {
      if (code === 'Space' || code === 'KeyF') {
        e.preventDefault();
        fishing.setReelHeld(true);
      }
      return;
    }

    if (code === 'KeyT') {
      const nextSeed = homestead.cycleSeed();
      showToast(`🌱 切換播種種子為：${nextSeed.nameZh}（成熟 ${nextSeed.growSec}s · 售價 ${nextSeed.col} Col）`);
    } else if (code === 'KeyF' || code === 'KeyE') {
      if (combat.active && code === 'KeyE') {
        combat.triggerSwordSkill();
      } else if (code === 'KeyE' && !combat.active && fieldSwingTimer <= 0) {
        fieldSwingTimer = 0.42;
        audio.playSlash(true);
        const mult = 1 + (state.activeBuff?.dmgBonus || 0) + (state.kilnTempered ? 0.15 : 0);
        fieldRavine.handlePlayerSwing(playerPos, playerYaw, 210 * mult);
      } else {
        handleContextInteract();
      }
    } else if (code === 'KeyQ' && combat.active) {
      combat.triggerParry();
    } else if (code === 'KeyR' && combat.active) {
      combat.triggerSwitch();
    } else if (code === 'KeyC' && combat.active) {
      combat.useCrystal();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      if (combat.active) {
        const dir = getMoveInputVector();
        combat.triggerDodge(dir);
      }
    } else if (code === 'KeyV') {
      firstPerson = !firstPerson;
      showToast(firstPerson ? '切換為第一人稱視角' : '切換為第三人稱防穿模鏡頭');
    } else if (code === 'Digit1') teleportTo(0);
    else if (code === 'Digit2') teleportTo(1);
    else if (code === 'Digit3') teleportTo(2);
    else if (code === 'Digit4') teleportTo(3);
    else if (code === 'Digit5') teleportTo(4);
    else if (code === 'Digit6') teleportTo(5);
    else if (code === 'Digit7') teleportTo(6);
    else if (code === 'Digit8') teleportTo(7);
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (fishing.isActive() && (e.code === 'Space' || e.code === 'KeyF')) {
      fishing.setReelHeld(false);
    }
  });

  renderer.domElement.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (menuDialog.open || dialogOpen) return;
    if (fishing.isActive()) {
      if (e.button === 0) fishing.setReelHeld(true);
      return;
    }
    if (e.button === 0 && combat.active) {
      combat.triggerLightAttack();
    } else if (e.button === 0 && !combat.active && playerPos.x < -42 && playerPos.z < -42 && fieldSwingTimer <= 0) {
      fieldSwingTimer = 0.28;
      audio.playSlash(false);
      const mult = 1 + (state.activeBuff?.dmgBonus || 0) + (state.kilnTempered ? 0.15 : 0);
      fieldRavine.handlePlayerSwing(playerPos, playerYaw, 115 * mult);
    } else if (e.button === 2 && combat.active) {
      combat.triggerDodge(getMoveInputVector());
    }
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
    if (fishing.isActive()) fishing.setReelHeld(false);
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging || dialogOpen || menuDialog.open) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    camYaw -= dx * 0.0055;
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, -0.22, 1.12);
  });

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  renderer.domElement.addEventListener('wheel', (e) => {
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 3.8, 13.5);
  }, { passive: true });

  // Touch drag look + touch buttons
  let touchId = null;
  renderer.domElement.addEventListener('touchstart', (e) => {
    audio.unlock();
    if (e.touches.length === 1) {
      touchId = e.touches[0].identifier;
      lastMouseX = e.touches[0].clientX;
      lastMouseY = e.touches[0].clientY;
    }
  }, { passive: true });
  renderer.domElement.addEventListener('touchmove', (e) => {
    for (const t of e.touches) {
      if (t.identifier === touchId) {
        camYaw -= (t.clientX - lastMouseX) * 0.006;
        camPitch = THREE.MathUtils.clamp(camPitch + (t.clientY - lastMouseY) * 0.005, -0.22, 1.12);
        lastMouseX = t.clientX;
        lastMouseY = t.clientY;
      }
    }
  }, { passive: true });

  function getMoveInputVector() {
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const v = new THREE.Vector3();
    if (keys.KeyW || keys.ArrowUp) v.add(fwd);
    if (keys.KeyS || keys.ArrowDown) v.sub(fwd);
    if (keys.KeyD || keys.ArrowRight) v.add(right);
    if (keys.KeyA || keys.ArrowLeft) v.sub(right);
    if (v.lengthSq() > 0.001) v.normalize();
    return v;
  }

  function teleportTo(idx) {
    const wp = WAYPOINTS[idx];
    if (!wp) return;
    if (wp.requiresGate && !world.isGateOpen()) {
      showToast('北方雙金屬熱閘尚未開啟！請先到「02 定日鏡梯田」校準三座黃銅定日鏡。');
      return;
    }
    if (fishing.isActive()) fishing.cancel();
    playerPos.set(wp.pos[0], getGroundHeight(wp.pos[0], wp.pos[2]), wp.pos[2]);
    playerYaw = wp.yaw;
    camYaw = wp.yaw + Math.PI;
    showToast(`傳送至：${wp.label}`);
    if (wp.id === 'rotunda' && !combat.defeated) {
      combat.enterArena(playerPos);
    }
  }

  // Bind HUD buttons
  const wpBar = document.getElementById('waypoint-bar');
  WAYPOINTS.forEach((wp, i) => {
    const b = document.createElement('button');
    b.className = 'sao-btn';
    b.textContent = wp.label;
    b.onclick = () => teleportTo(i);
    wpBar.appendChild(b);
  });

  document.querySelectorAll('[data-tod]').forEach((btn) => {
    btn.addEventListener('click', () => applyTodPreset(btn.dataset.tod));
  });

  document.getElementById('btn-menu').onclick = () => { renderMenuTab('status'); menuDialog.showModal(); };
  document.getElementById('btn-audio').onclick = (e) => {
    audio.unlock();
    state.prefs.muted = !state.prefs.muted;
    audio.setMuted(state.prefs.muted);
    e.currentTarget.textContent = state.prefs.muted ? '🔇 靜音中' : '🔊 聲景開啟';
    saveState(state);
  };
  document.getElementById('retry-btn').onclick = (e) => {
    e.currentTarget.style.display = 'none';
    combat.resetFight(playerPos);
  };
  document.getElementById('btn-victory-close').onclick = () => {
    document.getElementById('victory-overlay').classList.remove('show');
    audio.playZone('town');
  };

  // Combat quick buttons (also usable on touch!)
  document.getElementById('btn-act-attack').onclick = () => combat.triggerLightAttack();
  document.getElementById('btn-act-skill').onclick = () => combat.triggerSwordSkill();
  document.getElementById('btn-act-parry').onclick = () => combat.triggerParry();
  document.getElementById('btn-act-switch').onclick = () => combat.triggerSwitch();
  document.getElementById('btn-act-crystal').onclick = () => combat.useCrystal();
  document.getElementById('interact-prompt').onclick = () => handleContextInteract();

  // Context interaction detection (Mirrors / NPCs / Fishing Pier / Arena Deflector Mirrors)
  let currentTarget = null;
  const promptEl = document.getElementById('interact-prompt');

  function findNearestInteractable() {
    if (dialogOpen || fishing.isActive()) return null;

    if (combat.active) {
      for (const am of world.arenaMirrors) {
        if (playerPos.distanceTo(am.worldPos) < 5.5) {
          return {
            type: 'arena_mirror',
            obj: am,
            label: am.cooldown > 0 ? `銅鏡冷卻中 (${am.cooldown.toFixed(0)}s)` : '[F] 轉動外環銅鏡 — 反光直射 Boss 水冷管！',
          };
        }
      }
      return null;
    }

    for (const h of world.heliostats) {
      if (playerPos.distanceTo(h.worldPos) < 6.0) {
        return {
          type: 'heliostat',
          obj: h,
          label: h.aligned
            ? `${h.name} ✅ 已鎖定受光稜鏡`
            : `[F] 搖動蝸輪校準 ${h.name}（偏差 ${h.offsetDeg > 0 ? '+' : ''}${h.offsetDeg}°）`,
        };
      }
    }

    // Sunwarm Homestead 6 farm plots
    for (const plot of homestead.plots) {
      if (playerPos.distanceTo(plot.worldPos) < 2.6) {
        return { type: 'farm_plot', obj: plot, label: homestead.getPlotPrompt(plot) };
      }
    }

    if (playerPos.distanceTo(WORLD_CONFIG.cookingPotPos) < 3.4) {
      return { type: 'cooking_pot', label: '[F] 🍲 使用日暖田莊紅磚露營鍋烹調料理' };
    }

    if (playerPos.distanceTo(world.duckBuddy.position) < 3.0) {
      return { type: 'duck_buddy', label: '[F] 🦆 餵食 Ducknight 的小黃鴨「暖羽」' };
    }

    if (playerPos.distanceTo(WORLD_CONFIG.benchPos) < 2.8) {
      return { type: 'bench', label: scenicMode === 'bench' ? '[F] 起身離開湖畔長椅' : '[F] 🪑 坐在湖畔長椅休憩看夕陽（緩慢回血）' };
    }

    if (playerPos.distanceTo(WORLD_CONFIG.kilnForgePos) < 4.2) {
      return {
        type: 'kiln_forge',
        label: state.kilnTempered ? '🔥 武器已完成琥珀退火淬火（傷害 +15%）' : '[F] 🔥 在舊窯退火爐進行大馬士革琥珀淬火（攻擊 +15%）',
      };
    }

    if (playerPos.distanceTo(WORLD_CONFIG.sundialPos) < 3.4) {
      return { type: 'sundial', label: '[F] ☀️ 撥動廣場黃銅日晷（切換天色＋玻璃穹頂風鈴合鳴）' };
    }

    if (playerPos.distanceTo(WORLD_CONFIG.bellOverlookPos) < 4.6) {
      return { type: 'cantilever_bell', label: scenicMode === 'overlook' ? '[F] 退出高空鋼構遠景' : '[F] 🔔 敲響東緣雲海風鐘＋仰望第 43 層鋼鐵巨構' };
    }

    const nearVein = fieldRavine.getNearestVein(playerPos);
    if (nearVein) {
      return {
        type: 'quartz_vein',
        obj: nearVein,
        label: nearVein.cooldown > 0 ? `白石英礦脈再生中 (${nearVein.cooldown.toFixed(0)}s)` : '[F] ⛏️ 採集高純度「白石英砂」礦脈',
      };
    }

    if (playerPos.distanceTo(WORLD_CONFIG.pierPos) < 4.8 || playerPos.distanceTo(WORLD_CONFIG.moonPierPos) < 4.8) {
      return { type: 'fishing', label: '[F] 🎣 在餘溫鏡湖拋竿釣魚（25.5°C 溫礦湖）' };
    }

    for (const npc of npcs) {
      if (playerPos.distanceTo(npc.group.position) < 4.5) {
        return { type: 'npc', obj: npc, label: `[F] 與 ${npc.nameZh} 交談` };
      }
    }

    return null;
  }

  function handleContextInteract() {
    const t = currentTarget;
    if (!t) return;
    if (t.type === 'npc') {
      openNpcDialog(t.obj);
    } else if (t.type === 'farm_plot') {
      homestead.interactPlot(t.obj);
      state.plots = homestead.serialize();
      saveState(state);
    } else if (t.type === 'cooking_pot') {
      openCookingDialog();
    } else if (t.type === 'duck_buddy') {
      feedDuckBuddy();
    } else if (t.type === 'bench') {
      scenicMode = scenicMode === 'bench' ? null : 'bench';
      if (scenicMode === 'bench') {
        audio.playWindChime();
        showToast('🪑 坐在餘溫鏡湖木椅上吹風休憩——HP／SP 緩緩回復（按 WASD 或 Esc 起身）');
      }
    } else if (t.type === 'kiln_forge') {
      if (state.kilnTempered) {
        showToast('🔥 你的單手劍已鍍上琥珀退火光澤（全傷害 +15% 生效中）！');
      } else {
        state.kilnTempered = true;
        combat.applyKilnTemper();
        audio.playKilnTemper();
        saveState(state);
        syncHudSummary();
        showPhaseBanner('🔥 舊窯大馬士革琥珀淬火完成！', '劍刃已覆上微槽折光塗層，斬擊與劍技傷害永久 +15%！', 4.0);
      }
    } else if (t.type === 'sundial') {
      const order = ['noon', 'dusk', 'night', 'dawn'];
      todIndex = (todIndex + 1) % order.length;
      const nextTod = order[todIndex];
      applyTodPreset(nextTod);
      audio.playWindChime();
      const labels = { noon: '正午 5200K 暖陽', dusk: '黃金暮色 2650K', night: '星夜爐火', dawn: '琥珀晨曦' };
      showToast(`☀️ 撥動黃銅日晷：天幕轉入「${labels[nextTod]}」，穹頂彩玻風鈴清響！`);
    } else if (t.type === 'cantilever_bell') {
      world.ringCantileverBell();
      audio.playWindChime();
      scenicMode = scenicMode === 'overlook' ? null : 'overlook';
      if (scenicMode === 'overlook') {
        showToast('🔔 雲海風鐘迴盪高空！切換鋼鐵之城巨構仰望視角（按 WASD 或 Esc 返回）');
      }
    } else if (t.type === 'quartz_vein') {
      fieldRavine.mineVein(t.obj);
    } else if (t.type === 'fishing') {
      fishing.startCast(playerPos, state.rareFishCaught);
    } else if (t.type === 'arena_mirror') {
      combat.triggerArenaMirror(t.obj);
    } else if (t.type === 'heliostat') {
      const h = t.obj;
      if (h.aligned) {
        showToast(`${h.name} 已精準匯聚至北方聚光豎井！`);
        return;
      }
      // Step 15 degrees toward 0° so players genuinely crank & watch the golden light beam swing into alignment!
      const step = h.offsetDeg > 0 ? -15 : 15;
      h.offsetDeg = Math.abs(h.offsetDeg) <= 15 ? 0 : h.offsetDeg + step;
      h.syncTransform();
      audio.playMirrorCrank(h.aligned);

      const alignedCount = world.heliostats.filter((x) => x.aligned).length;
      if (h.aligned) {
        showToast(`✨ ${h.name} 光束鎖定受光稜鏡！（${alignedCount} / 3）`);
      } else {
        showToast(`⚙️ 轉動蝸輪：${h.name} 尚偏 ${Math.abs(h.offsetDeg)}°`);
      }

      if (alignedCount === 3 && !state.mirrorsAligned) {
        state.mirrorsAligned = true;
        saveState(state);
        world.setGateUnlocked(true);
        audio.playGateOpen();
        showPhaseBanner('☀️ 三鏡光路匯聚 — 雙金屬熱閘開啟！', '北方聚光豎井青銅巨門已展開，可步入聚光圓窯廳挑戰守層 Boss！', 5.5);
      }
      syncHudSummary();
    }
  }

  function syncHudSummary() {
    const aligned = world.heliostats.filter((h) => h.aligned).length;
    document.getElementById('status-mirrors').textContent = `定日鏡：${aligned}/3${world.isGateOpen() ? ' (已開門)' : ''}`;
    const fishTotal = Object.values(state.fishLog).reduce((a, b) => a + b, 0);
    const cropTotal = Object.values(state.crops).reduce((a, b) => a + b, 0);
    document.getElementById('status-fish').textContent = `農產 ${cropTotal} · 漁獲 ${fishTotal} · 石英砂 ${state.quartzSand || 0} · ${state.col} Col`;
    const buffParts = [];
    if (state.activeBuff) buffParts.push(`🍲 ${state.activeBuff.label}`);
    if (state.kilnTempered) buffParts.push('🔥 琥珀淬火+15%');
    document.getElementById('status-buff').textContent = buffParts.length ? buffParts.join(' ｜ ') : '尚未進食／淬火（可至日暖田莊或舊窯強化）';
  }
  syncHudSummary();

  // Spring-Arm Anti-Clipping Camera Raycaster
  const raycaster = new THREE.Raycaster();
  const camTarget = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();

  // HUD DOM refs
  const bossHudEl = document.getElementById('boss-hud');
  const bossHpFill = document.getElementById('boss-hp-fill');
  const bossBarBadge = document.getElementById('boss-bar-badge');
  const bossStatusNote = document.getElementById('boss-status-note');
  const playerHpFill = document.getElementById('player-hp-fill');
  const playerSpFill = document.getElementById('player-sp-fill');
  const combatBarEl = document.getElementById('combat-actions');
  const fishHudEl = document.getElementById('fishing-hud');
  const fishProgFill = document.getElementById('fish-prog-fill');
  const fishTensFill = document.getElementById('fish-tens-fill');
  const fishLabelEl = document.getElementById('fish-label');
  const zoneLabelEl = document.getElementById('status-zone');
  const radarCanvas = document.getElementById('sao-radar');
  const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;

  function drawSaoRadar() {
    if (!radarCtx) return;
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 0.36; // 140m radius mapped cleanly onto 128px radar
    radarCtx.clearRect(0, 0, w, h);

    // Translucent dark optical disc + range rings
    radarCtx.save();
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    radarCtx.fillStyle = 'rgba(12, 18, 26, 0.78)';
    radarCtx.fill();
    radarCtx.clip();

    const toMap = (wx, wz) => [cx + (wx - playerPos.x) * scale, cy + (wz - playerPos.z) * scale];

    // District silhouettes
    const drawDisc = (wx, wz, r, fill) => {
      const [mx, my] = toMap(wx, wz);
      radarCtx.beginPath();
      radarCtx.arc(mx, my, r * scale, 0, Math.PI * 2);
      radarCtx.fillStyle = fill;
      radarCtx.fill();
    };
    drawDisc(0, 0, 38, 'rgba(217, 164, 75, 0.22)'); // Plaza
    drawDisc(-74, 0, 42, 'rgba(234, 179, 8, 0.24)'); // Golden Paddies
    drawDisc(-88, -82, 34, 'rgba(248, 113, 113, 0.16)'); // Silica Ravine
    drawDisc(-30, 48, 16, 'rgba(74, 222, 128, 0.25)'); // Ducknight Homestead
    drawDisc(8, 96, 38, 'rgba(56, 189, 248, 0.26)'); // Great Emberglass Basin
    drawDisc(8, 96, 10.5, 'rgba(245, 179, 73, 0.38)'); // Moon Island
    drawDisc(0, -142, 35, 'rgba(239, 68, 68, 0.22)'); // Boss Rotunda

    // East Skybridge bar
    const [bx0, by0] = toMap(36, 0);
    const [bx1, by1] = toMap(126, 0);
    radarCtx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    radarCtx.lineWidth = 4;
    radarCtx.beginPath();
    radarCtx.moveTo(bx0, by0);
    radarCtx.lineTo(bx1, by1);
    radarCtx.stroke();

    // Heliostats (orange -> emerald when aligned)
    for (const m of world.heliostats) {
      const [mx, my] = toMap(m.worldPos.x, m.worldPos.z);
      radarCtx.fillStyle = m.aligned ? '#34e0a1' : '#f59e0b';
      radarCtx.fillRect(mx - 3, my - 3, 6, 6);
    }

    // Silica Ravine Mirrorback Beetles (red / ice-blue when brittle)
    for (const b of fieldRavine.beetles) {
      if (!b.alive) continue;
      const [mx, my] = toMap(b.pos.x, b.pos.z);
      radarCtx.beginPath();
      radarCtx.arc(mx, my, 3.2, 0, Math.PI * 2);
      radarCtx.fillStyle = b.brittleTimer > 0 ? '#38bdf8' : '#ef4444';
      radarCtx.fill();
    }

    // NPCs (cyan dots)
    for (const npc of npcs) {
      const [mx, my] = toMap(npc.group.position.x, npc.group.position.z);
      radarCtx.beginPath();
      radarCtx.arc(mx, my, 2.5, 0, Math.PI * 2);
      radarCtx.fillStyle = npc.id === 'ducknight' ? '#4ade80' : '#7dd3fc';
      radarCtx.fill();
    }

    // Range rings
    radarCtx.strokeStyle = 'rgba(245, 179, 73, 0.22)';
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, 24, 0, Math.PI * 2);
    radarCtx.arc(cx, cy, 46, 0, Math.PI * 2);
    radarCtx.stroke();

    // Player arrow at center
    radarCtx.translate(cx, cy);
    radarCtx.rotate(-camYaw);
    radarCtx.fillStyle = '#34e0a1';
    radarCtx.beginPath();
    radarCtx.moveTo(0, -6);
    radarCtx.lineTo(4.5, 5);
    radarCtx.lineTo(-4.5, 5);
    radarCtx.closePath();
    radarCtx.fill();
    radarCtx.restore();

    // Rim & N compass tick
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    radarCtx.strokeStyle = 'rgba(245, 179, 73, 0.58)';
    radarCtx.lineWidth = 1.6;
    radarCtx.stroke();
    radarCtx.fillStyle = '#fde68a';
    radarCtx.font = 'bold 9px monospace';
    radarCtx.textAlign = 'center';
    radarCtx.fillText('N', cx, 11);
  }

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main 60 FPS Loop
  let lastNow = performance.now();
  let lastZoneMusic = 'town';

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const t = now * 0.001;

    // 1. Update Shared Sky + Dynamic Player-Following Shadows across the 320m Open World!
    if (sky) {
      sky.update(clock.tick(dt), dt);
      sky.applyLighting({ sun: dirLight, hemi: hemiLight, fog: scene.fog });
    }
    dirLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    dirLight.position.set(playerPos.x - 52, playerPos.y + 62, playerPos.z + 32);

    // 2. Player Movement & Sliding Collision (faster open-world sprint: 15 m/s!)
    let moveSpeed = 0;
    const sprinting = Boolean(keys.ShiftLeft || keys.ShiftRight) && !combat.active;
    if (!dialogOpen && !menuDialog.open && !fishing.isActive() && combat.dodgeTimer <= 0) {
      const inputVec = getMoveInputVector();
      if (inputVec.lengthSq() > 0.001) {
        const baseSpd = sprinting ? 15.0 : (combat.active ? 8.2 : 8.2);
        const speedMult = combat.postDelay > 0 ? 0.35 : 1.0;
        moveSpeed = baseSpd * speedMult;
        playerPos.addScaledVector(inputVec, moveSpeed * dt);
        const desiredYaw = Math.atan2(inputVec.x, inputVec.z);
        const diff = Math.atan2(Math.sin(desiredYaw - playerYaw), Math.cos(desiredYaw - playerYaw));
        playerYaw += diff * Math.min(1, dt * 12);
      }
    }

    resolveHorizontalCollision(playerPos, 0.55, world.colliders, world.isGateOpen());
    playerPos.y = getGroundHeight(playerPos.x, playerPos.z);
    player.root.position.copy(playerPos);
    player.root.rotation.y = playerYaw;
    player.root.visible = !firstPerson;

    // Trigger Boss Fight seamlessly when crossing into the Ø70m Kiln-Heart Rotunda!
    if (playerPos.z < -109 && Math.abs(playerPos.x) < 40 && !combat.active && !combat.defeated) {
      combat.enterArena(playerPos);
    }

    // Zone music & HUD label update
    let zoneName = '索爾格拉斯・琥珀穹頂主城（安全區）';
    let targetMusic = 'town';
    if (playerPos.z < -106 && Math.abs(playerPos.x) < 42) {
      zoneName = '聚光圓窯廳（守層 Boss 區）';
      targetMusic = combat.active ? 'boss' : 'field';
    } else if (playerPos.x < -44 && playerPos.z < -42) {
      zoneName = '西北・白砂蝕谷（野外鏡背甲蟲區 · 左鍵/E 攻擊）';
      targetMusic = 'field';
    } else if (playerPos.x < -14 && playerPos.x > -46 && playerPos.z > 34 && playerPos.z < 64) {
      zoneName = '西南・Ducknight 的日暖田莊';
      targetMusic = 'town';
    } else if (playerPos.x < -34) {
      zoneName = '西坡・八階映光金稻梯田';
      targetMusic = 'field';
    } else if (Math.hypot(playerPos.x - WORLD_CONFIG.basinCenter.x, playerPos.z - WORLD_CONFIG.basinCenter.z) < WORLD_CONFIG.islandRadius + 2) {
      zoneName = '城南・餘溫鏡湖・湖心映月亭';
      targetMusic = 'town';
    } else if (playerPos.z > 50) {
      zoneName = '城南・餘溫鏡湖與跨湖拱橋';
      targetMusic = 'town';
    } else if (playerPos.x > 66) {
      zoneName = '東緣・92m 垂鏡鋼骨棧橋（35% 鋼構外緣）';
      targetMusic = 'field';
    } else if (playerPos.x > 36) {
      zoneName = '城東・索爾格拉斯工匠商業大道';
      targetMusic = 'town';
    }
    zoneLabelEl.textContent = zoneName;
    if (targetMusic !== lastZoneMusic) {
      lastZoneMusic = targetMusic;
      audio.playZone(targetMusic);
    }

    // 3. Update Subsystems
    world.update(dt, t, {
      bossPhase: combat.active ? combat.phase : 0,
      bossDefeated: combat.defeated,
      rareFishCaught: state.rareFishCaught,
    });
    homestead.update(dt, t, world.isGateOpen());
    if (fieldSwingTimer > 0) fieldSwingTimer = Math.max(0, fieldSwingTimer - dt);
    fieldRavine.update(dt, t, playerPos, combat.dodgeTimer > 0);
    drawSaoRadar();
    if (scenicMode === 'bench') {
      combat.playerHp = Math.min(combat.playerMaxHp, combat.playerHp + dt * 65);
      combat.playerSp = Math.min(combat.playerMaxSp, combat.playerSp + dt * 25);
    }
    for (const npc of npcs) npc.update(dt, t, playerPos, combat.active);
    combat.update(dt, playerPos, playerYaw);
    player.updateAnimation(dt, {
      speed: moveSpeed,
      sprinting,
      attackTimer: Math.max(combat.attackTimer, fieldSwingTimer),
      attackKind: combat.active ? combat.attackKind : (fieldSwingTimer > 0.28 ? 'skill' : 'light'),
      parryTimer: combat.parryTimer,
      dodgeTimer: combat.dodgeTimer,
      inCombat: combat.active || (playerPos.x < -44 && playerPos.z < -42),
    });

    // Fishing HUD update
    const fishSnap = fishing.update(dt, t);
    if (fishSnap) {
      fishHudEl.classList.add('show');
      fishProgFill.style.width = `${fishSnap.progress.toFixed(1)}%`;
      fishTensFill.style.width = `${fishSnap.tension.toFixed(1)}%`;
      fishTensFill.style.background = fishSnap.surging ? '#f43f5e' : '#38bdf8';
      fishLabelEl.textContent = fishSnap.state === 'waiting'
        ? '等待魚群咬鉤…'
        : (fishSnap.state === 'bite' ? '❗ 浮標下沉！立刻按住收線！' : `${fishSnap.fishName} ${fishSnap.surging ? '⚠ 暴衝中：鬆手卸力！' : '✔ 穩定期：按住收線！'}`);
    } else {
      fishHudEl.classList.remove('show');
    }

    // Boss & Player Combat HUD
    bossHudEl.classList.toggle('show', combat.active);
    combatBarEl.classList.toggle('show', combat.active);
    if (combat.active) {
      const barHp = 1000;
      const barsLeft = Math.max(1, Math.ceil(combat.hp / barHp));
      const curBarRatio = ((combat.hp - 1) % barHp + 1) / barHp;
      bossHpFill.style.width = `${(combat.hp > 0 ? curBarRatio * 100 : 0).toFixed(1)}%`;
      bossHpFill.style.background = barsLeft > 4 ? '#34d399' : (barsLeft > 2 ? '#f59e0b' : '#ef4444');
      bossBarBadge.textContent = `×${barsLeft} / 6 BARS · PHASE ${combat.phase}`;
      bossStatusNote.textContent = combat.bossState === 'stagger'
        ? '💥 破甲失衡中！傷害 ×1.6 全力輸出！'
        : (combat.bossShielded ? '🛡 聚光巨盾減傷中 — 按 [R] 呼叫紗奈 Switch，去外環銅鏡按 [F] 破甲！' : '注意前搖紅圈，按 [Q] 精準彈反或 [Shift] 翻滾');
      document.getElementById('btn-act-crystal').textContent = `💎 結晶 [C] ×${combat.crystals}`;
    }

    playerHpFill.style.width = `${((combat.playerHp / combat.playerMaxHp) * 100).toFixed(1)}%`;
    playerHpFill.style.background = combat.playerHp > 500 ? '#34d399' : (combat.playerHp > 250 ? '#f59e0b' : '#ef4444');
    playerSpFill.style.width = `${((combat.playerSp / combat.playerMaxSp) * 100).toFixed(1)}%`;

    // Context prompt update
    currentTarget = findNearestInteractable();
    if (currentTarget) {
      promptEl.textContent = currentTarget.label;
      promptEl.classList.add('show');
    } else {
      promptEl.classList.remove('show');
    }

    // Timers for toast & banner
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('show');
    }
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) bannerEl.classList.remove('show');
    }

    // 4. Camera Placement with Scenic Overlook / Bench Modes & Spring-Arm Anti-Clipping
    camTarget.set(playerPos.x, playerPos.y + 1.55, playerPos.z);
    if (scenicMode === 'overlook') {
      desiredCamPos.set(104, 8.5, 16.0);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.5));
      camera.lookAt(136, 28, -8);
    } else if (scenicMode === 'bench') {
      desiredCamPos.set(-11.5, 3.2, 50.5);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.5));
      camera.lookAt(8.0, 0.8, 96.0);
    } else if (firstPerson) {
      camera.position.copy(camTarget);
      camera.lookAt(
        camTarget.x - Math.sin(camYaw) * 10,
        camTarget.y - Math.sin(camPitch) * 6,
        camTarget.z - Math.cos(camYaw) * 10
      );
    } else {
      const horiz = Math.cos(camPitch) * camDist;
      const vert = Math.sin(camPitch) * camDist;
      desiredCamPos.set(
        camTarget.x + Math.sin(camYaw) * horiz,
        camTarget.y + Math.max(0.5, vert + 0.8),
        camTarget.z + Math.cos(camYaw) * horiz
      );

      // Raycast from player head to desired camera position to avoid wall clipping
      const rayDir = desiredCamPos.clone().sub(camTarget);
      const maxD = rayDir.length();
      if (maxD > 0.1) {
        raycaster.set(camTarget, rayDir.normalize());
        raycaster.far = maxD;
        const hits = raycaster.intersectObjects(world.cameraObstructions, false);
        if (hits.length > 0 && hits[0].distance < maxD) {
          desiredCamPos.copy(camTarget).addScaledVector(rayDir, Math.max(1.6, hits[0].distance - 0.45));
        }
      }

      // Micro camera shake on Parry / Steam Rupture / Heavy Hit
      if (combat.screenShake > 0.01) {
        desiredCamPos.x += (Math.random() - 0.5) * combat.screenShake;
        desiredCamPos.y += (Math.random() - 0.5) * combat.screenShake;
      }

      camera.position.lerp(desiredCamPos, Math.min(1, dt * 14));
      camera.lookAt(camTarget);
    }

    // 5. Render via Shared Contact AO + Bloom Pipeline (strictly passing scene!)
    if (pipeline) {
      pipeline.render(scene);
    } else {
      renderer.render(scene, camera);
    }
  }

  requestAnimationFrame(animate);
}
