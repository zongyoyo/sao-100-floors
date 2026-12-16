---
floor: 42
audio_pack_id: "audio-floor-042-solglass"
composer_or_curator: "@zongyoyo"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 042 層音樂與聲景規格（Audio & Music Spec）

> 所有音訊均採 Web Audio API 即時合成聲景，並透過相對路徑複用倉庫合規原創音軌（`docs/shared/audio/bgm-player.js`），絕不使用任何商業原聲帶或未授權音檔。

## 1. 主城主題曲｜《琥珀穹頂下的午後》（Town Theme）

- **情緒關鍵詞**：溫暖工藝、黃銅光澤、沉穩職人節奏、黃金暮色
- **BPM / 拍號 / 調性**：92 BPM · 6/8 拍 · D 大調
- **主奏樂器**：尼龍弦吉他分解和弦、玻璃琴（Glass Harmonica）泛音點綴、大提琴長音鋪底、輕擊鍛銅鐘聲
- **結構與循環點（Loop）**：0:00–1:52 無縫循環（每 16 小節交替木管主旋律與弦樂答句）
- **編曲參考 Prompt**：`Warm Renaissance artisan city theme, nylon acoustic guitar arpeggios, delicate glass harmonica overtones, warm cello bed, subtle brass bell accents, golden dusk sunlight feel, seamless loop, 92 BPM, 6/8 time, D major`

## 2. 野外、餘溫鏡湖與迷宮氛圍（Field, Basin & Labyrinth）

- **定日鏡梯田（日間／黃昏）**：保留清亮撥弦，加入雙簧管長線條與細碎風鈴聲，日落時調性柔和轉入 B 小調拉長弦樂呼吸。
- **城南餘溫鏡湖（釣魚生活區）**：抽掉打擊樂，僅留極輕豎琴與鋼琴單音，讓位給 3D 空間環境音（溫水輕拍木棧道、遠處水鳥與浮標落水聲）。
- **聚光豎井迷宮（Labyrinth）**：切換至低頻無旋律脈動——每 4 秒一次深井鋼壁熱脹冷縮的悶響，混合遠處蝸輪齒輪咬合的金屬滑動聲，刻意留出高頻頻段方便玩家辨認雙金屬閘門的開啟訊號。

## 3. 守層 Boss 戰配樂｜《熔窯焦點》（Boss Battle — Helioklaus）

- **Phase 1（重盾壓陣）**：134 BPM · 4/4 拍 · D 小調；緊湊低音弦樂切分（Ostinato）＋鍛鐵敲砧節奏打擊樂，營造巨型機兵沉重壓迫感。
- **Phase 2（天窗焦線與汽爆破甲）**：加入長號與圓號莊嚴齊鳴；每當玩家反光誘發 Boss 水冷管汽爆破甲時，插入 1.2 秒高壓蒸氣洩壓聲與清亮定音鼓轉折，弦樂瞬間轉向昂揚進攻段落。
- **Phase 3（卸甲超載・白熱雙鉗）**：加速至 **148 BPM**，雙小提琴高速連奏配金屬鈸碎拍，推高 `Switch!` 連續彈反的生死張力；擊破歸零瞬間切入純淨玻璃泛音尾韻與多邊形碎裂清響。

## 4. 3D 實機空間聲景實作規範

- 實機 Demo (`docs/demos/floor-042/`) 使用 `BgmCrossfader` 進行主城 ↔ 野外／鏡湖 ↔ Boss 戰平滑餘弦交叉淡入淡出，並以 Web Audio API 程序化生成：
  - 轉動黃銅定日鏡蝸輪的喀嚓齒輪聲（依角度同步微調音高）
  - 雙金屬熱閘受光開啟的金屬伸展與青銅巨門轟鳴
  - 餘溫鏡湖拋竿水花、魚訊咬鉤鈴響與捲線器收線棘輪聲
  - 劍技揮斬風切、精準彈反金屬爆鳴與 Boss 前搖棘輪警報
