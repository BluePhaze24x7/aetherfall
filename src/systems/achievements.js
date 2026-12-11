// Achievement system: definitions, progress tracking, toast popups,
// a stats panel (P or Start-ish), save persistence, and share cards.
import { KINGDOMS } from '../data/worldmap.js';

// target: (game) => current progress value; achievements unlock when >= target
export const ACHIEVEMENTS = [
  { id: 'first-blood', name: 'First Blood', desc: 'Slay your first creature.', icon: '🗡️', target: 1, get: (g) => g.stats?.kills || 0 },
  { id: 'slayer-100', name: 'Centurion', desc: 'Slay 100 creatures.', icon: '⚔️', target: 100, get: (g) => g.stats?.kills || 0 },
  { id: 'slayer-500', name: 'Butcher of Aetherfall', desc: 'Slay 500 creatures.', icon: '💀', target: 500, get: (g) => g.stats?.kills || 0 },
  { id: 'slayer-1000', name: 'The Realm\'s Bane', desc: 'Slay 1000 creatures.', icon: '☠️', target: 1000, get: (g) => g.stats?.kills || 0 },
  { id: 'level-5', name: 'Apprentice', desc: 'Reach level 5.', icon: '✨', target: 5, get: (g) => g.player?.level || 0 },
  { id: 'level-10', name: 'Veteran', desc: 'Reach level 10.', icon: '🌟', target: 10, get: (g) => g.player?.level || 0 },
  { id: 'level-20', name: 'Archhero', desc: 'Reach level 20.', icon: '👑', target: 20, get: (g) => g.player?.level || 0 },
  { id: 'guardian-1', name: 'Ward Breaker', desc: 'Fell a kingdom guardian.', icon: '🛡️', target: 1, get: (g) => g.achCounts?.guardiansKilled || 0 },
  { id: 'guardian-5', name: 'Guardianhunter', desc: 'Fell 5 kingdom guardians.', icon: '⚜️', target: 5, get: (g) => g.achCounts?.guardiansKilled || 0 },
  { id: 'guardian-all', name: 'The Long Peace', desc: 'Fell every kingdom guardian — all 24.', icon: '🕊️', target: KINGDOMS.length, get: (g) => Object.values(g.achCounts?.guardiansFelled || {}).filter(Boolean).length },
  { id: 'depth-5', name: 'Delver', desc: 'Reach dungeon depth 5.', icon: '🕳️', target: 5, get: (g) => g.stats?.deepestDepth || 0 },
  { id: 'depth-10', name: 'Riftwalker', desc: 'Reach dungeon depth 10.', icon: '🌀', target: 10, get: (g) => g.stats?.deepestDepth || 0 },
  { id: 'cartographer', name: 'Cartographer', desc: 'Attune waystones in 8 kingdoms.', icon: '🗺️', target: 8, get: (g) => g.waystones?.size || 0 },
  { id: 'waystone-all', name: 'Threadbender', desc: 'Attune waystones in every kingdom.', icon: '🔮', target: 24, get: (g) => (g.waystones ? KINGDOMS.filter((k) => g.waystones.has(k.id)).length : 0) },
  { id: 'treasure-20', name: 'Magpie', desc: 'Open 20 treasure caches.', icon: '💰', target: 20, get: (g) => g.achCounts?.chestsOpened || 0 },
  { id: 'lore-keeper', name: 'Lorekeeper', desc: 'Record 6 kingdom chronicles.', icon: '📜', target: 6, get: (g) => Object.keys(g.loreState?.chronicles || {}).length },
  { id: 'lore-master', name: 'Chronicler of Aetherfall', desc: 'Record all 24 kingdom chronicles.', icon: '📚', target: KINGDOMS.length, get: (g) => Object.keys(g.loreState?.chronicles || {}).length },
  { id: 'relic-5', name: 'Relic Hunter', desc: 'Recover 5 class relics.', icon: '✦', target: 5, get: (g) => Object.keys(g.loreState?.relics || {}).length },
  { id: 'relic-all', name: 'The Assembly', desc: 'Recover all 10 class relics.', icon: '🏺', target: 10, get: (g) => Object.keys(g.loreState?.relics || {}).length },
  { id: 'legendary', name: 'Firelight', desc: 'Claim a legendary item.', icon: '🔥', target: 1, get: (g) => g.achCounts?.legendaryFound || 0 },
  { id: 'gold-1000', name: 'Hoarder', desc: 'Carry 1,000 gold at once.', icon: '🪙', target: 1000, get: (g) => g.player?.gold || 0 },
  { id: 'wealthy', name: 'Tycoon of the Reach', desc: 'Carry 10,000 gold at once.', icon: '💎', target: 10000, get: (g) => g.player?.gold || 0 },
  { id: 'hour', name: 'The Flame Endures', desc: 'Play for one full hour.', icon: '⏳', target: 3600, get: (g) => Math.floor(g.stats?.playtime || 0) },
  { id: 'first-cast', name: 'First Cast', desc: 'Land your first fishing catch.', icon: '🎣', target: 1, get: (g) => g.achCounts?.fishCaught || 0 },
  { id: 'angler-10', name: 'Riverwright', desc: 'Catch 10 fish.', icon: '🐟', target: 10, get: (g) => g.achCounts?.fishCaught || 0 },
  { id: 'angler-30', name: 'The Patient Line', desc: 'Catch 30 fish.', icon: '🪝', target: 30, get: (g) => g.achCounts?.fishCaught || 0 },
  { id: 'angler-legend', name: 'Leviathan\u2019s Toll', desc: 'Land a legendary fish.', icon: '🐋', target: 1, get: (g) => g.achCounts?.fishLegendary || 0 },
  { id: 'angler-variety', name: 'The Angler\u2019s Codex', desc: 'Catch 12 different species across Aetherfall.', icon: '📖', target: 12, get: (g) => Object.keys(g.fishingLog || {}).length },
];
const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

export function initAchievements(game) {
  game.achState = { unlocked: {}, counts: { guardiansKilled: 0, chestsOpened: 0, legendaryFound: 0, fishCaught: 0, fishLegendary: 0 }, felled: {} };
  game.achCounts = game.achState.counts;
  game._achQueue = [];
  game._achChecking = 0;
}

export function loadAchievements(game, save) {
  const a = save?.achievements;
  game.achState = {
    unlocked: a?.unlocked || {},
    counts: { guardiansKilled: a?.counts?.guardiansKilled || 0, chestsOpened: a?.counts?.chestsOpened || 0, legendaryFound: a?.counts?.legendaryFound || 0, fishCaught: a?.counts?.fishCaught || 0, fishLegendary: a?.counts?.fishLegendary || 0 },
    felled: a?.felled || {},
  };
  game.achCounts = game.achState.counts;
}

export function achievementsSaveData(game) {
  return JSON.parse(JSON.stringify(game.achState || { unlocked: {}, counts: {}, felled: {} }));
}

// Progress-tracking events the game calls.
export function notifyGuardianFelled(game, kingdomId) {
  if (!game.achState) return;
  game.achCounts.guardiansKilled++;
  game.achState.felled[kingdomId] = true;
}
export function notifyChestOpened(game) {
  if (!game.achState) return;
  game.achCounts.chestsOpened++;
}
export function notifyLegendary(game, item) {
  if (!game.achState) return;
  game.achCounts.legendaryFound++;
  if (!game._pendingLegendary) game._pendingLegendary = item?.name || 'a legendary item';
}

// Called every frame: evaluate cheap conditions, surface unlocks as toasts.
export function updateAchievements(game, dt) {
  if (!game.achState || !game.player) return;
  game._achChecking -= dt;
  if (game._achChecking > 0) return;
  game._achChecking = 0.5;

  for (const a of ACHIEVEMENTS) {
    if (game.achState.unlocked[a.id]) continue;
    let val = 0;
    try { val = a.get(game) || 0; } catch { continue; }
    if (val >= a.target) {
      game.achState.unlocked[a.id] = Date.now();
      game._achQueue.push(a);
      game._autosave();
    }
  }
}

// ---------- toast ----------
export function pumpAchievementToasts(game) {
  if (!game._achQueue?.length) return;
  if (game._achToastActive) return;
  const a = game._achQueue.shift();
  game._achToastActive = true;
  game.audio.play('levelUp');
  game.hud.showAchievementToast(a);
  setTimeout(() => { game._achToastActive = false; }, 3600);
}

// ---------- panel ----------
export function showAchievementsPanel(hud) {
  const g = hud.game;
  if (!g.achState) return;
  let el = document.getElementById('ach-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ach-overlay';
    el.className = 'ach-overlay';
    document.getElementById('ui-root').appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) hideAchievementsPanel(hud); });
  }
  const unlockedCount = ACHIEVEMENTS.filter((a) => g.achState.unlocked[a.id]).length;
  const cards = ACHIEVEMENTS.map((a) => {
    const on = !!g.achState.unlocked[a.id];
    const prog = Math.min(a.target, (() => { try { return a.get(g) || 0; } catch { return 0; } })());
    const pct = Math.round((prog / a.target) * 100);
    return `<div class="ach-card${on ? ' on' : ''}">
      <div class="ach-icon">${on ? a.icon : '🔒'}</div>
      <div class="ach-info">
        <div class="ach-name">${a.name}</div>
        <div class="ach-desc">${a.desc}</div>
        ${on ? '' : `<div class="ach-prog"><div class="ach-prog-fill" style="width:${pct}%"></div></div><div class="ach-prog-text">${prog} / ${a.target}</div>`}
      </div>
      ${on ? `<span class="ach-share-row">
        <button class="ach-share" data-share="${a.id}" title="Share with friends">📣</button>
        <button class="ach-share" data-card="${a.id}" title="Share as a picture card">🖼️</button>
      </span>` : ''}
    </div>`;
  }).join('');
  el.innerHTML = `<div class="ach-panel">
    <div class="ach-head">Deeds of Aetherfall <span>${unlockedCount}/${ACHIEVEMENTS.length} · [P]/[Esc] close · 📣 share</span></div>
    <div class="ach-grid">${cards}</div>
  </div>`;
  el.style.display = 'flex';
  hud.achPanelOpen = true;
  el.querySelectorAll('.ach-share[data-share]').forEach((b) => b.addEventListener('click', () => {
    shareAchievement(g, b.dataset.share);
    g.audio.play('uiClick');
  }));
  el.querySelectorAll('.ach-share[data-card]').forEach((b) => b.addEventListener('click', () => {
    shareAchievementCard(g, b.dataset.card);
    g.audio.play('uiClick');
  }));
  g.audio.play('uiClick');
}

export function hideAchievementsPanel(hud) {
  const el = document.getElementById('ach-overlay');
  if (el) el.style.display = 'none';
  hud.achPanelOpen = false;
}
export function achPanelOpen(hud) { return !!hud.achPanelOpen; }

// ---------- sharing ----------
function achievementText(a, g) {
  return `⚔️ Aetherfall — "${a.name}" ${a.icon}\n${a.desc}\nAs a Lv ${g.player?.level || 1} adventurer with ${g.stats?.kills || 0} foes slain and ${ACHIEVEMENTS.filter((x) => g.achState?.unlocked[x.id]).length} deeds earned. Can you out-quest me?`;
}

async function shareAchievement(g, id) {
  const a = ACH_BY_ID[id];
  if (!a) return;
  const text = achievementText(a, g);
  try {
    if (navigator.share) {
      await navigator.share({ title: `Aetherfall — ${a.name}`, text });
      g.hud.announce('Shared with your friends!', '#7de08a');
      return;
    }
  } catch (e) { /* user cancelled or unsupported — fall through to clipboard */ }
  try {
    await navigator.clipboard.writeText(text);
    g.hud.announce('Copied to clipboard — paste it anywhere!', '#7de08a');
  } catch {
    g.hud.announce(text, '#eed9a4');
  }
}

// Share a rendered picture card of an achievement (canvas → file/share).
export async function shareAchievementCard(g, id) {
  const a = ACH_BY_ID[id];
  if (!a) return;
  try {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 450;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 900, 450);
    grad.addColorStop(0, '#131627'); grad.addColorStop(1, '#1c1430');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 900, 450);
    ctx.strokeStyle = '#8a6fc8'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, 872, 422);
    ctx.font = '80px serif'; ctx.textAlign = 'center';
    ctx.fillText(a.icon, 450, 150);
    ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(a.name, 450, 230);
    ctx.fillStyle = '#cbbfe8'; ctx.font = '26px Georgia, serif';
    ctx.fillText(a.desc, 450, 280);
    ctx.fillStyle = '#8a7f9f'; ctx.font = '20px Georgia, serif';
    const cls = g.player?.def?.name || 'adventurer';
    ctx.fillText(`Aetherfall · ${cls} · Level ${g.player?.level || 1} · ${g.stats?.kills || 0} foes slain`, 450, 340);
    ctx.fillStyle = '#6a5f80'; ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText('The realm is dying. The flame remembers.', 450, 395);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    const file = new File([blob], `aetherfall-${id}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `Aetherfall — ${a.name}`, text: achievementText(a, g) });
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `aetherfall-${id}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    g.hud.announce('Share card downloaded!', '#7de08a');
  } catch {
    shareAchievement(g, id);
  }
}