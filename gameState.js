export const RANK_DATA = [
  { name: "未登録", cost: 0, employees: 0 },
  { name: "粗末な木箱の並ぶ店", cost: 0, employees: 0 },
  { name: "こぢんまりとした屋台", cost: 50000, employees: 1 },
  { name: "町外れの店舗", cost: 450000, employees: 2 },
  { name: "王都の宝石商", cost: 1200000, employees: 4 },
  { name: "王室御用達の伝説店", cost: 2500000, employees: 8 }
];

export const ALCHEMY_MAX_LEVEL = 12;
// 錬金術レベル n → n+1 に必要なXP（Lv2到達で東方の錬金術書の発見イベント）
export const ALCHEMY_XP_TABLE = { 1: 150, 2: 750, 3: 850, 4: 950, 5: 1150, 6: 1300, 7: 1450, 8: 1900, 9: 2300, 10: 2700, 11: 3200 };
export const BOOK_PRICE = 5000000;
export const TOHO_TOLERANCE_SCALE = 0.75;
// 融合の演算（錬成方法）。錬金術レベルで段階解放され、手数料はモードごとに異なる。
// 融合は図鑑コンプリートの手段であり、資金稼ぎにはならない（むしろ資金が減る）設計
export const FUSION_OPS = [
  { id: 'mix',  name: '混合', unlockLevel: 1, feeNormal: 2000, feeToho: 10000, formula: '2つのRGBの平均' },
  { id: 'diff', name: '分離', unlockLevel: 3, feeNormal: 2000, feeToho: 15000, formula: '2つのRGBの差の絶対値' },
  { id: 'rss',  name: '昇華', unlockLevel: 5, feeNormal: 3500, feeToho: 20000, formula: '2つのRGBの二乗和の平方根（上限255）' },
  { id: 'sum',  name: '蒸溜', unlockLevel: 7, feeNormal: 4000, feeToho: 30000, formula: '2つのRGBの和（上限255）' },
];
export function getFusionOp(id) {
  return FUSION_OPS.find(o => o.id === id) || FUSION_OPS[0];
}
export function currentFusionFee(isToho) {
  const op = getFusionOp(state.labOp);
  return isToho ? op.feeToho : op.feeNormal;
}
export const TOHO_KUZU_UNIT_PRICE = 1000;
export const TOHO_LAB_CAP = 20;

// 工房レベルシステム（2026-11-13設計・2026-11-14実装）: 技の熟練＝品目の解放と時間短縮
// 経験値 = 完成品の売却額 ÷ 100（受け取り時に付与）。全員Lv1から、遡及なし。
export const WORKSHOP_MAX_LEVEL = 50;
export const WORKSHOP_XP_TABLE = { 1: 300, 2: 600, 3: 1000, 4: 1600 };
export const WORKSHOP_ITEMS = [
  { id: 'ring', name: '指輪', unlockLevel: 1, baseMinutes: 30, multMin: 1.2, multMax: 2.2, fee: 1000 },
  { id: 'necklace', name: '首飾り', unlockLevel: 2, baseMinutes: 60, multMin: 1.8, multMax: 3.2, fee: 2000 },
  { id: 'crown', name: '宝冠', unlockLevel: 4, baseMinutes: 120, multMin: 2.6, multMax: 4.6, fee: 5000 },
];
export function getWorkshopItem(id) {
  return WORKSHOP_ITEMS.find(i => i.id === id) || WORKSHOP_ITEMS[0];
}

// 工房Lv n → n+1 に必要なXP。Lv1〜4は従来テーブル、Lv5以降は緩やかな直線増加
export function workshopXpRequired(level) {
  if (level < 5) return WORKSHOP_XP_TABLE[level] || 1600;
  return 1600 + 200 * (level - 4);
}
// 10レベルごとの節目ボーナス: 節目1つにつき加工費 −10% / 宝飾品の売却額 +10%
export function workshopMilestone() {
  return Math.floor(state.workshopLevel / 10);
}
export function workshopFee(item) {
  return Math.floor(item.fee * (1 - 0.1 * workshopMilestone()));
}
export function workshopSellFactor() {
  return 1 + 0.1 * workshopMilestone();
}
// 錬金術Lv10ボーナス: 東方貿易のクズ石が1個 700 G（−30%）
export function tohoKuzuUnitPrice() {
  return state.alchemyLevel >= 10 ? 700 : TOHO_KUZU_UNIT_PRICE;
}
// 弟子による時間短縮: Lv3で ×2/3、Lv5で ×1/2
export function workshopTimeFactor() {
  return state.workshopLevel >= 5 ? 0.5 : (state.workshopLevel >= 3 ? 2 / 3 : 1);
}
export function workshopCraftMinutes(item) {
  return Math.round(item.baseMinutes * workshopTimeFactor());
}

// 採掘費用（規模勾配方式・2026-11-14決定）: 費用 = その派遣の粗収入分布の目標赤字率分位点（実測表、40,000試行）
// 目標赤字率: 長期10分 45% / 自分の鉱山Lv1・Lv2 30% / 特別20分 30% / 長期50分 18% / 特別60分・隣国 15%
// ※鉱山Lv1は当初45%だったが、購入資産なのに遠征と同率で割に合わないため、2026-11-15のテストプレイで30%に変更（項目39）。
//   2026-11-18（項目40）: 鉱山の石数を 8×〜12× → 10×〜15×（従業員ボーナス連動、Lv2は2倍）に増やし、Lv1/Lv2費用を30%で再設定した。
//   ランク1・2の費用は実コードの石数（8×〜12×従業員ボーナス個）で再計測した。
// ボタ山は救済措置のため費用0のまま。スライダー派遣は測定点の間を線形補間する。
// 例外: ランク1の長期10分は実測20,281だと初期資金（60,000 G）での立ち上がりが窮屈なため、
// 2026-11-14のテストプレイを受けて 20,000 G に丸めた（初期資金も 15,000 → 60,000 G に変更）。
export const MINING_FEE_TABLE = {
  1: { lv1: 12000, lv2: null, long10: 20000, long50: 98000, noble20: null, noble60: null, neighbor: null },
  2: { lv1: 15000, lv2: null, long10: 22000, long50: 107000, noble20: null, noble60: null, neighbor: null },
  3: { lv1: 18000, lv2: null, long10: 24000, long50: 117000, noble20: 30000, noble60: 92000, neighbor: null },
  4: { lv1: 26000, lv2: 109000, long10: 28000, long50: 137000, noble20: 35000, noble60: 108000, neighbor: null },
  5: { lv1: 47000, lv2: 185000, long10: 36000, long50: 176000, noble20: 45000, noble60: 138000, neighbor: 69000 },
};
// 費用は表示の分かりやすさのため1,000 G単位に丸める（2026-11-15・項目38）。
// 補間で生じる中間値も、ヘルパー側で同じく1,000 G単位に丸める。
export function roundFee(v) { return Math.round(v / 1000) * 1000; }
function miningFeeRow() {
  const rank = Math.min(5, Math.max(1, state.shopRank));
  return MINING_FEE_TABLE[rank];
}
export function miningFeePersonal() {
  const row = miningFeeRow();
  return roundFee((state.ownMineUpgraded && row.lv2 != null) ? row.lv2 : row.lv1);
}
export function miningFeeLong(minutes) {
  const row = miningFeeRow();
  const t = Math.min(1, Math.max(0, (minutes - 10) / 40));
  return roundFee(row.long10 + (row.long50 - row.long10) * t);
}
export function miningFeeNoble(minutes) {
  const rank = Math.min(5, Math.max(3, state.shopRank));
  const row = MINING_FEE_TABLE[rank];
  const t = Math.min(1, Math.max(0, (minutes - 20) / 40));
  return roundFee(row.noble20 + (row.noble60 - row.noble20) * t);
}
export function miningFeeNeighbor() {
  const row = miningFeeRow();
  return roundFee(row.neighbor != null ? row.neighbor : 69000);
}

export const state = {
  money: 60000,
  shopRank: 1,
  alchemyLevel: 1,
  alchemyXP: 0,
  bookDiscovered: false,
  bookObtained: false,
  endingSeen: false,
  labMode: 'normal',
  labOp: 'mix',
  tohoLabInventory: [],   // 東方融合用のクズ石（通常分とは完全分離）
  tohoLabSelection: [],
  tohoZukanData: {},      // 東方の宝石図録
  employees: 0,
  nobleQuestState: 0,
  countessQuestState: 0,
  neighborTradeUnlocked: false,
  ownMinePurchased: false,
  ownMineUpgraded: false,
  workshopUnlocked: false,
  workshopLevel: 1,
  workshopXP: 0,
  craftItemType: 'ring',   // 工房で選択中の品目（セッションのみ）
  activeMissions: {},
  activeCraft: null,
  zukanData: {},
  inventory: [],       // 宝石（加工用）
  labInventory: [],    // クズ石（融合用）
  labSelection: []     // 融合のために選択中のインデックス
};

// 錬金術XPを加算し、レベルアップと書の発見を処理する。戻り値: { levelsGained: number[], bookDiscovered: boolean }
export function grantAlchemyXP(gain) {
  const events = { levelsGained: [], bookDiscovered: false };
  if (state.alchemyLevel >= ALCHEMY_MAX_LEVEL || gain <= 0) return events;
  state.alchemyXP += gain;
  while (state.alchemyLevel < ALCHEMY_MAX_LEVEL && state.alchemyXP >= ALCHEMY_XP_TABLE[state.alchemyLevel]) {
    state.alchemyXP -= ALCHEMY_XP_TABLE[state.alchemyLevel];
    state.alchemyLevel++;
    events.levelsGained.push(state.alchemyLevel);
    if (state.alchemyLevel === 2 && !state.bookDiscovered) {
      state.bookDiscovered = true;
      events.bookDiscovered = true;
    }
  }
  if (state.alchemyLevel >= ALCHEMY_MAX_LEVEL) state.alchemyXP = 0;
  return events;
}

// 工房XPを加算し、レベルアップを処理する。戻り値: { levelsGained: number[] }
export function grantWorkshopXP(gain) {
  const events = { levelsGained: [] };
  if (state.workshopLevel >= WORKSHOP_MAX_LEVEL || gain <= 0) return events;
  state.workshopXP += gain;
  while (state.workshopLevel < WORKSHOP_MAX_LEVEL && state.workshopXP >= workshopXpRequired(state.workshopLevel)) {
    state.workshopXP -= workshopXpRequired(state.workshopLevel);
    state.workshopLevel++;
    events.levelsGained.push(state.workshopLevel);
  }
  if (state.workshopLevel >= WORKSHOP_MAX_LEVEL) state.workshopXP = 0;
  return events;
}

export function saveData() {
  localStorage.setItem('rgbMiner_money', state.money.toString());
  localStorage.setItem('rgbMiner_alchemyLevel', state.alchemyLevel.toString());
  localStorage.setItem('rgbMiner_alchemyXP', state.alchemyXP.toString());
  localStorage.setItem('rgbMiner_bookDiscovered', state.bookDiscovered ? "1" : "0");
  localStorage.setItem('rgbMiner_bookObtained', state.bookObtained ? "1" : "0");
  localStorage.setItem('rgbMiner_endingSeen', state.endingSeen ? "1" : "0");
  localStorage.setItem('rgbMiner_tohoLabInventory', JSON.stringify(state.tohoLabInventory));

  const tohoZukanToSave = {};
  // Guard: if gem data failed to load, tohoZukanData is empty; never wipe the saved catalog.
  let storedToho = {};
  try { storedToho = JSON.parse(localStorage.getItem('rgbMiner_tohoZukan') || '{}'); } catch {}
  for (const key in storedToho) tohoZukanToSave[key] = storedToho[key];
  for (const key in state.tohoZukanData) {
    tohoZukanToSave[key] = {
      discovered: state.tohoZukanData[key].discovered || !!(storedToho[key] && storedToho[key].discovered),
      maxPurity: state.tohoZukanData[key].maxPurity,
      bestCarat: state.tohoZukanData[key].bestCarat,
      bestClarity: state.tohoZukanData[key].bestClarity
    };
  }
  localStorage.setItem('rgbMiner_tohoZukan', JSON.stringify(tohoZukanToSave));
  localStorage.setItem('rgbMiner_shopRank', state.shopRank.toString());
  localStorage.setItem('rgbMiner_nobleQuestState', state.nobleQuestState.toString());
  localStorage.setItem('rgbMiner_countessQuestState', state.countessQuestState.toString());
  localStorage.setItem('rgbMiner_neighborTradeUnlocked', state.neighborTradeUnlocked ? "1" : "0");
  localStorage.setItem('rgbMiner_ownMinePurchased', state.ownMinePurchased ? "1" : "0");
  localStorage.setItem('rgbMiner_ownMineUpgraded', state.ownMineUpgraded ? "1" : "0");
  localStorage.setItem('rgbMiner_workshopUnlocked', state.workshopUnlocked ? "1" : "0");
  localStorage.setItem('rgbMiner_workshopLevel', state.workshopLevel.toString());
  localStorage.setItem('rgbMiner_workshopXP', state.workshopXP.toString());
  localStorage.setItem('rgbMiner_missions', JSON.stringify(state.activeMissions));
  localStorage.setItem('rgbMiner_activeCraft', JSON.stringify(state.activeCraft));
  localStorage.setItem('rgbMiner_inventory', JSON.stringify(state.inventory)); 
  localStorage.setItem('rgbMiner_labInventory', JSON.stringify(state.labInventory));
  
  const zukanToSave = {};
  let storedZukan = {};
  try { storedZukan = JSON.parse(localStorage.getItem('rgbMiner_zukan') || '{}'); } catch {}
  for (const key in storedZukan) zukanToSave[key] = storedZukan[key];
  for (const key in state.zukanData) {
    zukanToSave[key] = {
      discovered: state.zukanData[key].discovered || !!(storedZukan[key] && storedZukan[key].discovered),
      maxPurity: state.zukanData[key].maxPurity,
      bestCarat: state.zukanData[key].bestCarat,
      bestClarity: state.zukanData[key].bestClarity
    };
  }
  localStorage.setItem('rgbMiner_zukan', JSON.stringify(zukanToSave));
}

export function loadSaveData() {
  const savedMoney = localStorage.getItem('rgbMiner_money');
  if (savedMoney !== null) state.money = parseInt(savedMoney, 10);

  const savedAlchemyLevel = localStorage.getItem('rgbMiner_alchemyLevel');
  if (savedAlchemyLevel !== null) state.alchemyLevel = parseInt(savedAlchemyLevel, 10);
  const savedAlchemyXP = localStorage.getItem('rgbMiner_alchemyXP');
  if (savedAlchemyXP !== null) state.alchemyXP = parseInt(savedAlchemyXP, 10);
  if (localStorage.getItem('rgbMiner_bookDiscovered') === "1") state.bookDiscovered = true;
  if (localStorage.getItem('rgbMiner_bookObtained') === "1") state.bookObtained = true;
  if (localStorage.getItem('rgbMiner_endingSeen') === "1") state.endingSeen = true;

  const savedTohoLabInventory = localStorage.getItem('rgbMiner_tohoLabInventory');
  if (savedTohoLabInventory) state.tohoLabInventory = JSON.parse(savedTohoLabInventory);

  const savedTohoZukan = localStorage.getItem('rgbMiner_tohoZukan');
  if (savedTohoZukan) {
    const parsedToho = JSON.parse(savedTohoZukan);
    for (const key in parsedToho) {
      if (state.tohoZukanData[key]) {
        state.tohoZukanData[key].discovered = parsedToho[key].discovered;
        state.tohoZukanData[key].maxPurity = parsedToho[key].maxPurity || 0;
        state.tohoZukanData[key].bestCarat = parsedToho[key].bestCarat || 0;
        state.tohoZukanData[key].bestClarity = parsedToho[key].bestClarity || '-';
      }
    }
  }

  const savedRank = localStorage.getItem('rgbMiner_shopRank');
  if (savedRank !== null) state.shopRank = parseInt(savedRank, 10);
  
  const savedQuest = localStorage.getItem('rgbMiner_nobleQuestState');
  if (savedQuest !== null) state.nobleQuestState = parseInt(savedQuest, 10);

  const savedCountess = localStorage.getItem('rgbMiner_countessQuestState');
  if (savedCountess !== null) state.countessQuestState = parseInt(savedCountess, 10);

  if (localStorage.getItem('rgbMiner_neighborTradeUnlocked') === "1") state.neighborTradeUnlocked = true;
  if (localStorage.getItem('rgbMiner_ownMinePurchased') === "1") state.ownMinePurchased = true;
  if (localStorage.getItem('rgbMiner_ownMineUpgraded') === "1") state.ownMineUpgraded = true;
  if (localStorage.getItem('rgbMiner_workshopUnlocked') === "1") state.workshopUnlocked = true;
  const savedWorkshopLevel = localStorage.getItem('rgbMiner_workshopLevel');
  if (savedWorkshopLevel !== null) state.workshopLevel = parseInt(savedWorkshopLevel, 10);
  const savedWorkshopXP = localStorage.getItem('rgbMiner_workshopXP');
  if (savedWorkshopXP !== null) state.workshopXP = parseInt(savedWorkshopXP, 10);
  
  const savedMissions = localStorage.getItem('rgbMiner_missions');
  if (savedMissions) state.activeMissions = JSON.parse(savedMissions);

  const savedCraft = localStorage.getItem('rgbMiner_activeCraft');
  if (savedCraft) state.activeCraft = JSON.parse(savedCraft);

  const savedInventory = localStorage.getItem('rgbMiner_inventory'); 
  if (savedInventory) state.inventory = JSON.parse(savedInventory);

  const savedLabInventory = localStorage.getItem('rgbMiner_labInventory'); 
  if (savedLabInventory) state.labInventory = JSON.parse(savedLabInventory);
  
  const savedZukan = localStorage.getItem('rgbMiner_zukan');
  if (savedZukan) {
    const parsed = JSON.parse(savedZukan);
    for (const key in parsed) {
      if (state.zukanData[key]) {
        state.zukanData[key].discovered = parsed[key].discovered;
        state.zukanData[key].maxPurity = parsed[key].maxPurity || 0;
        state.zukanData[key].bestCarat = parsed[key].bestCarat || 0;
        state.zukanData[key].bestClarity = parsed[key].bestClarity || '-';
      }
    }
  }
}
