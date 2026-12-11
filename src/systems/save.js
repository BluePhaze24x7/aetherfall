// localStorage persistence: character state, progress, settings.
const KEY = 'aetherfall_save_v2';
const LEGACY_KEY = 'aetherfall_save_v1';
const SETTINGS_KEY = 'aetherfall_settings_v1';

export function saveGame(game) {
  try {
    const p = game.player;
    if (!p) return;
    const data = {
      v: 2,
      ts: Date.now(),
      classId: p.classId,
      level: p.level, xp: p.xp, gold: p.gold,
      equipment: p.equipment,
      inventory: p.inventory,
      potions: p.potions,
      unlockedDepth: game.unlockedDepth,
      kills: game.stats.kills,
      deepestDepth: game.stats.deepestDepth,
      deepestRegion: game.stats.deepestRegion || 0,
      regionSeeds: game.regionSeeds || {},
      regionProgress: game.regionProgress
        ? Object.fromEntries(Object.entries(game.regionProgress).map(([k, v]) => [k, {
            bossKilled: !!v.bossKilled,
            openedChests: [...(v.openedChests || [])],
            clearedGroups: [...(v.clearedGroups || [])],
            caves: Object.fromEntries(Object.entries(v.caves || {}).map(([ck, cv]) => [ck, { bossKilled: !!cv.bossKilled, openedChests: [...cv.openedChests], clearedGroups: [...cv.clearedGroups] }])),
          }]))
        : {},
      waystones: [...(game.waystones || [])],   // attuned waystone kingdom ids
      fishingLog: game.fishingLog || {},
      fishingTotal: game.fishingTotal || 0,
      bountyClaimed: game.bountyClaimed || {},
      loreState: game.loreState || { chronicles: {}, relics: {}, readClasses: {} },
      achievements: game.achState || { unlocked: {}, counts: {}, felled: {} },
      playtime: game.stats.playtime,
    };
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) { return false; }
}

export function loadSave() {
  try {
    // v2 first; fall back to the v1 key and upgrade in place
    const raw = localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.classId) return null;
    if (data.v === 1) {
      data.v = 2;
      data.waystones = data.waystones || [];
      // v1 didn't persist top-level openedChests — restore defaults
      for (const v of Object.values(data.regionProgress || {})) v.openedChests = v.openedChests || [];
    }
    return data;
  } catch (e) { return null; }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(LEGACY_KEY); } catch (e) {}
}

export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : { muted: false };
  } catch (e) { return { muted: false }; }
}