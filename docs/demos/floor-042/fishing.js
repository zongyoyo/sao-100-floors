/**
 * Floor 042 (Solglass) — Emberglass Basin Physical Tension Fishing System (MIT)
 * Non-magic life-skill mini-game at South Basin Pier (25.5°C warm mineral lake).
 */

import * as THREE from 'three';

export const FISH_TABLE = [
  { id: 'glass_trout', nameZh: '琉璃鱗鱒', nameEn: 'Glass-Scale Trout', col: 140, rare: false, weight: 46, stamina: 1.0, surgeFreq: 0.75, scaleNote: '半透明矽質鱗片，舊窯吹玻師收購作微光釉料' },
  { id: 'copper_carp', nameZh: '銅鰓鯉', nameEn: 'Copper-Gill Carp', col: 180, rare: false, weight: 30, stamina: 1.2, surgeFreq: 0.90, scaleNote: '棲息於溫礦渠口，魚肉緊實適合慢火熬湯' },
  { id: 'kiln_bass', nameZh: '熔紋鱸', nameEn: 'Kiln-Stripe Bass', col: 260, rare: false, weight: 16, stamina: 1.45, surgeFreq: 1.10, scaleNote: '背脊帶暗橘礦紋，拉力強勁的深水掠食魚' },
  { id: 'gilded_trout', nameZh: '金紋琉璃鱒（稀有）', nameEn: 'Gilded Glass-Scale Trout', col: 680, rare: true, weight: 8, stamina: 1.8, surgeFreq: 1.35, scaleNote: '老源尋覓數週的溫礦湖稀有魚王！完成支線《鏡湖的斷劍捲線器》' },
];

export class EmberglassFishing {
  constructor(scene, audio, { onCatch, onToast }) {
    this.scene = scene;
    this.audio = audio;
    this.onCatch = onCatch;
    this.onToast = onToast;

    this.state = 'idle'; // idle | waiting | bite | reeling
    this.timer = 0;
    this.waitTarget = 2.5;
    this.biteWindow = 1.4;
    this.fish = null;
    this.progress = 0; // 0..100
    this.tension = 28; // 0..100 (100 snaps line)
    this.surging = false;
    this.surgeTimer = 0;
    this.reelHeld = false;
    this.tickAccum = 0;

    // 3D bobber & water ripple
    this.group = new THREE.Group();
    this.group.visible = false;

    const bobberMat = new THREE.MeshStandardMaterial({ color: 0xe84c3d, roughness: 0.35 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffc864, emissiveIntensity: 0.4 });
    this.bobber = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bobberMat);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.34, 8), topMat);
    tip.position.y = 0.22;
    this.bobber.add(body, tip);
    this.group.add(this.bobber);

    const rippleGeo = new THREE.RingGeometry(0.22, 0.34, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    this.rippleMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    this.ripple = new THREE.Mesh(rippleGeo, this.rippleMat);
    this.ripple.position.y = 0.04;
    this.group.add(this.ripple);

    // Fishing line from pier rod tip to bobber
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 6)]);
    this.line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf7ebd2, transparent: true, opacity: 0.8 }));
    this.scene.add(this.line);
    this.line.visible = false;

    this.scene.add(this.group);
    this.castOrigin = new THREE.Vector3(4.0, 1.5, 36.2);
    this.bobberPos = new THREE.Vector3(4.0, -0.86, 44.5);
  }

  isActive() {
    return this.state !== 'idle';
  }

  _rollFish(hasRareAlready) {
    // Boost rare rate slightly if player hasn't caught Gilded Trout yet so quest feels rewarding
    const table = FISH_TABLE.map((f) => ({ ...f, w: f.rare && !hasRareAlready ? 22 : f.weight }));
    const total = table.reduce((s, f) => s + f.w, 0);
    let r = Math.random() * total;
    for (const f of table) {
      r -= f.w;
      if (r <= 0) return f;
    }
    return table[0];
  }

  startCast(playerPos, hasRareAlready = false) {
    this.state = 'waiting';
    this.timer = 0;
    this.waitTarget = 1.8 + Math.random() * 2.2;
    this.fish = this._rollFish(hasRareAlready);
    this.progress = 26;
    this.tension = 22;
    this.surging = false;
    this.surgeTimer = 1.0;
    this.reelHeld = false;

    this.castOrigin.set(playerPos.x, playerPos.y + 1.45, playerPos.z + 0.6);
    this.bobberPos.set(
      playerPos.x + (Math.random() - 0.5) * 6.5,
      -0.96,
      playerPos.z + 7.5 + Math.random() * 5.0
    );
    this.group.position.copy(this.bobberPos);
    this.group.visible = true;
    this.line.visible = true;
    this.audio.playSplash();
    this.onToast('已向餘溫鏡湖拋竿——觀察浮標沉動與水紋訊號！');
  }

  cancel(reason = '') {
    this.state = 'idle';
    this.reelHeld = false;
    this.group.visible = false;
    this.line.visible = false;
    if (reason) this.onToast(reason);
  }

  setReelHeld(held) {
    if (this.state === 'bite' && held) {
      this.state = 'reeling';
      this.timer = 0;
      this.audio.playSplash();
      this.onToast(`魚上鉤了！按住收線，魚群發力（紅光）時放手卸力！`);
    }
    this.reelHeld = held;
  }

  update(dt, t) {
    if (this.state === 'idle') return null;

    this.timer += dt;

    // Update fishing line vertices
    const posAttr = this.line.geometry.attributes.position;
    posAttr.setXYZ(0, this.castOrigin.x, this.castOrigin.y, this.castOrigin.z);
    posAttr.setXYZ(1, this.group.position.x, this.group.position.y + 0.25, this.group.position.z);
    posAttr.needsUpdate = true;

    if (this.state === 'waiting') {
      this.bobber.position.y = Math.sin(t * 2.6) * 0.04;
      const s = 1 + ((t * 0.8) % 1.4);
      this.ripple.scale.setScalar(s);
      this.rippleMat.opacity = Math.max(0, 0.55 - (s - 1) * 0.4);

      if (this.timer >= this.waitTarget) {
        this.state = 'bite';
        this.timer = 0;
        this.audio.playFishBite();
        this.onToast('❗ 浮標下沉！立刻按住 [滑鼠左鍵 / 空白鍵 / F] 揚竿收線！');
      }
    } else if (this.state === 'bite') {
      this.bobber.position.y = -0.14 + Math.sin(t * 24) * 0.06;
      const s = 1 + ((t * 2.8) % 2.0);
      this.ripple.scale.setScalar(s);
      this.rippleMat.opacity = 0.85;

      if (this.timer >= this.biteWindow) {
        this.cancel('慢了一拍，魚群掙脫浮標游走了。再試一次！');
        return null;
      }
    } else if (this.state === 'reeling') {
      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) {
        this.surging = !this.surging;
        this.surgeTimer = this.surging
          ? 0.95 + Math.random() * 0.85
          : 1.1 + Math.random() * 1.1;
        if (this.surging) this.audio.playSplash();
      }

      const surgeMult = this.surging ? 1.85 * this.fish.surgeFreq : 0.7;
      if (this.reelHeld) {
        this.tension += (this.surging ? 48 * this.fish.surgeFreq : 16) * dt;
        const gain = this.surging ? 8 : 30 / this.fish.stamina;
        this.progress += gain * dt;
        this.tickAccum += dt;
        if (this.tickAccum > 0.11) {
          this.tickAccum = 0;
          this.audio.playReelTick();
        }
      } else {
        this.tension -= (this.surging ? 22 : 34) * dt;
        this.progress -= (this.surging ? 14 : 6) * dt;
      }

      this.tension = Math.max(0, Math.min(100, this.tension));
      this.progress = Math.max(0, Math.min(100, this.progress));

      // Move bobber closer as progress rises
      const pull = this.progress / 100;
      const sway = Math.sin(t * (this.surging ? 14 : 4)) * (this.surging ? 1.1 : 0.35);
      this.group.position.set(
        THREE.MathUtils.lerp(this.bobberPos.x, this.castOrigin.x, pull * 0.72) + sway,
        -0.86 + (this.surging ? -0.10 : 0.02),
        THREE.MathUtils.lerp(this.bobberPos.z, this.castOrigin.z + 2.2, pull * 0.78)
      );
      const s = 1.2 + Math.sin(t * 10) * 0.45 * surgeMult;
      this.ripple.scale.setScalar(Math.max(0.6, s));
      this.rippleMat.opacity = this.surging ? 0.9 : 0.55;

      if (this.tension >= 100) {
        this.cancel('魚線張力過高繃斷了！下次魚群暴衝（紅條）時鬆開收線。');
        return null;
      }
      if (this.progress <= 0) {
        this.cancel('放線太久，魚脫鉤游回深水區了。');
        return null;
      }
      if (this.progress >= 100) {
        const caught = this.fish;
        this.audio.playFishCatch(caught.rare);
        this.cancel();
        if (this.onCatch) this.onCatch(caught);
        return null;
      }
    }

    return {
      state: this.state,
      progress: this.progress,
      tension: this.tension,
      surging: this.surging,
      fishName: this.state === 'reeling' ? (this.fish?.nameZh || '') : '',
    };
  }
}
