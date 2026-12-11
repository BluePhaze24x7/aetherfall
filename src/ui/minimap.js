// Round minimap (HUD corner) plus the expanded map overlay (M key).
// The game refreshes mapMarkers periodically; this module only draws.
import { KINGDOMS, KINGDOM_BY_ID, KINGDOM_SIZE, GRID_COLS, GRID_ROWS } from '../data/worldmap.js';
import { gameCellIdAt } from '../world/overworld.js';

const CANVAS = 176;
const MINIMAP_RANGE = 110;   // world units from player to minimap edge

const LEGEND = [
  ['▲', 'You'], ['●', ' enemy'], ['◆', ' elite'], ['▼', ' boss'],
  ['◇', ' guardian'], ['■', ' treasure'], ['✦', ' relic / chronicle'],
  ['🔵', ' waystone'], ['△', ' cave / dungeon'], ['〰', ' fishing water'],
  ['', ' village hub'],
];

export function initMinimap(hud) {
  hud.mapCanvas = hud.$('minimap');
  hud.mapCtx = hud.mapCanvas.getContext('2d');
  hud.mmLabel = hud.$('mm-label');
  hud.mapMarkers = [];
  hud.mapT = 0;
}

// World point → minimap pixel (clamped to the rim, markers get an edge tick).
function project(px, pz, playerX, playerZ, range, half) {
  let dx = (px - playerX) / range;
  let dz = (pz - playerZ) / range;
  const len = Math.hypot(dx, dz);
  const clamped = len > 1;
  if (clamped) { dx /= len; dz /= len; }
  return { x: half + dx * half, y: half + dz * half, clamped };
}

function drawShape(ctx, kind, x, y, clamped, r = 3.4) {
  ctx.save();
  ctx.beginPath();
  switch (kind) {
    case 'enemy': ctx.arc(x, y, r * 0.8, 0, 7); ctx.fillStyle = '#e07a3a'; break;
    case 'elite': ctx.arc(x, y, r * 0.95, 0, 7); ctx.fillStyle = '#d43a3a'; break;
    case 'boss':
      ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x + r * 1.3, y + r); ctx.lineTo(x - r * 1.3, y + r);
      ctx.closePath(); ctx.fillStyle = '#ff4a5a'; break;
    case 'guardian':
      ctx.moveTo(x, y - r * 1.4); ctx.lineTo(x + r * 1.2, y); ctx.lineTo(x, y + r * 1.4); ctx.lineTo(x - r * 1.2, y);
      ctx.closePath(); ctx.fillStyle = '#b39aff'; break;
    case 'chest':
      ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); ctx.fillStyle = '#ffd24a'; break;
    case 'relic':
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
      ctx.closePath(); ctx.fillStyle = '#fff2a8'; break;
    case 'npc': ctx.arc(x, y, r * 0.7, 0, 7); ctx.fillStyle = '#7de08a'; break;
    case 'waystone': ctx.arc(x, y, r * 0.85, 0, 7); ctx.fillStyle = '#7ad9ff'; break;
    case 'fish': ctx.arc(x, y, r * 0.9, 0, 7); ctx.fillStyle = '#4ab8e8'; break;
    case 'entrance':
      ctx.moveTo(x - r, y + r * 0.8); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8);
      ctx.closePath(); ctx.fillStyle = clamped ? '#9a8fae' : '#c9c2dd'; break;
    case 'keeper':
      if (clamped) {
        ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
      } else {
        ctx.font = '9px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd24a'; ctx.fillText('✦', x, y);
      }
      ctx.restore(); return;
    default: ctx.arc(x, y, r * 0.7, 0, 7); ctx.fillStyle = '#aaa';
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawMinimap(hud) {
  const ctx = hud.mapCtx;
  const g = hud.game;
  const p = g.player?.mesh?.position;
  if (!ctx || !p) return;
  const half = CANVAS / 2;
  ctx.clearRect(0, 0, CANVAS, CANVAS);

  // disc background tinted by biome theme
  const theme = g.world?.lighting;
  ctx.save();
  ctx.beginPath(); ctx.arc(half, half, half - 1, 0, 7); ctx.clip();
  ctx.fillStyle = 'rgba(10, 13, 24, 0.88)';
  ctx.fill();

  const kindColor = { guardian: '#b39aff', chest: '#ffd24a', relic: '#fff2a8', npc: '#7de08a', waystone: '#7ad9ff' };
  // nearby point-of-interest hints (large radius icons that stay visible)
  for (const m of hud.mapMarkers) {
    if (m.kind === 'keeper' && g.loreState?.chronicles) continue; // known chronicles: subtle
    const { x, y } = project(m.x, m.z, p.x, p.z, MINIMAP_RANGE, half);
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, 7);
    ctx.strokeStyle = kindColor[m.kind] || '#aaa';
    ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
  }
  // markers
  for (const m of hud.mapMarkers) {
    const { x, y, clamped } = project(m.x, m.z, p.x, p.z, MINIMAP_RANGE, half);
    drawShape(ctx, m.kind, x, y, clamped);
  }
  // player arrow (always center, facing +z screen-down)
  ctx.beginPath();
  ctx.moveTo(half, half - 6); ctx.lineTo(half + 4.5, half + 5); ctx.lineTo(half, half + 2.5); ctx.lineTo(half - 4.5, half + 5);
  ctx.closePath();
  ctx.fillStyle = '#ffe9a0'; ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();

  // rim
  ctx.beginPath(); ctx.arc(half, half, half - 1, 0, 7);
  ctx.strokeStyle = 'rgba(140, 120, 190, 0.55)'; ctx.lineWidth = 2; ctx.stroke();

  // label under the map
  const state = g.state;
  let label = '';
  if (state === 'overworld' && g.currentRegion) {
    const k = KINGDOM_BY_ID[g.currentRegion];
    label = k ? k.name : g.currentRegion;
  } else if (state === 'town') label = 'Hearthvale';
  else if (state === 'dungeon') label = `Depths ${g.areaDepth || 1}`;
  else if (state === 'region') label = 'Wilds';
  hud.mmLabel.textContent = label;
}

// ----- expanded map overlay (M) -----
export function toggleBigMap(hud) {
  let el = document.getElementById('bigmap-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'bigmap-overlay';
    el.className = 'bigmap-overlay';
    el.innerHTML = `<canvas id="bigmap" width="860" height="640"></canvas>
      <div class="bm-legend">${LEGEND.map(([icon, t]) => `<span>${icon} ${t}</span>`).join('')}</div>
      <div class="bm-hint">[T] or [Esc] close — scroll to zoom</div>`;
    document.getElementById('ui-root').appendChild(el);
    el.querySelector('canvas').addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();   // don't let the engine camera-zoom handler fire
      hud.bigmapZoom = Math.min(3.2, Math.max(0.5, (hud.bigmapZoom || 1) * (e.deltaY > 0 ? 0.85 : 1.18)));
      drawBigMap(hud);
    }, { passive: false });
    el.addEventListener('click', (e) => { if (e.target === el) hideBigMap(hud); });
  }
  if (hud.bigMapOpen) { hideBigMap(hud); return; }
  hud.bigMapOpen = true;
  el.style.display = 'flex';
  hud.bigmapZoom = hud.bigmapZoom || 1;
  hud.game.audio.play('uiClick');
  drawBigMap(hud);
}

export function hideBigMap(hud) {
  const el = document.getElementById('bigmap-overlay');
  if (el) el.style.display = 'none';
  hud.bigMapOpen = false;
}

export function bigMapOpen(hud) {
  return !!hud.bigMapOpen;
}

export function drawBigMap(hud) {
  const canvas = document.getElementById('bigmap');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const g = hud.game;
  const p = g.player?.mesh?.position;
  if (!p) return;
  const zoom = hud.bigmapZoom || 1;
  // px per world unit: the full continent (6 × 4 kingdoms) always fits
  const basePPu = Math.min(canvas.width / (GRID_COLS * KINGDOM_SIZE), canvas.height / (GRID_ROWS * KINGDOM_SIZE));
  const ppu = basePPu * zoom;
  const W = canvas.width, H = canvas.height;
  const px = p.x, pz = p.z;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(8, 10, 20, 0.96)';
  ctx.fillRect(0, 0, W, H);

  const toScreen = (x, z) => ({ x: W / 2 + (x - px) * ppu, y: H / 2 + (z - pz) * ppu });

  // kingdom grid — only those on (or near) screen
  const here = g.state === 'overworld' ? gameCellIdAt(px, pz) : null;
  const margin = W / ppu;
  for (const k of KINGDOMS) {
    const cx = (k.col - (GRID_COLS - 1) / 2) * KINGDOM_SIZE;
    const cz = (k.row - (GRID_ROWS - 1) / 2) * KINGDOM_SIZE;
    if (Math.abs(cx - px) > margin + KINGDOM_SIZE || Math.abs(cz - pz) > margin + KINGDOM_SIZE) continue;
    const c = toScreen(cx, cz);
    const s = KINGDOM_SIZE / 2 * ppu;
    ctx.fillStyle = k.id === here ? 'rgba(90, 80, 140, 0.32)' : 'rgba(40, 46, 74, 0.26)';
    ctx.strokeStyle = k.id === here ? 'rgba(179, 154, 255, 0.85)' : 'rgba(90, 100, 150, 0.4)';
    ctx.lineWidth = k.id === here ? 2 : 1;
    ctx.fillRect(c.x - s, c.y - s, s * 2, s * 2);
    ctx.strokeRect(c.x - s, c.y - s, s * 2, s * 2);
    // name clipped inside the cell
    ctx.save();
    ctx.beginPath(); ctx.rect(c.x - s, c.y - s, s * 2, s * 2); ctx.clip();
    ctx.fillStyle = k.id === here ? '#e8ddff' : '#9a92b8';
    const fs = Math.max(8, Math.min(13, s / 5));
    ctx.font = `${fs}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(k.name, c.x, c.y - s + fs + 4);
    ctx.restore();
  }

  // markers (world → screen), with kingdom names for POIs when zoomed in
  for (const m of hud.mapMarkers) {
    const c = toScreen(m.x, m.z);
    if (c.x < -12 || c.x > W + 12 || c.y < -12 || c.y > H + 12) continue;
    drawShape(ctx, m.kind, c.x, c.y, false, m.kind === 'boss' || m.kind === 'guardian' ? 6 : 4.2);
    const label = m.label || (m.kind === 'hub' ? null : KINGDOM_BY_ID[gameCellIdAt(m.x, m.z)]?.town?.name);
    if ((m.label || m.kind === 'hub' || m.kind === 'entrance') && zoom > 1.3 && label) {
      ctx.fillStyle = 'rgba(230, 224, 245, 0.85)';
      ctx.font = '10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, c.x, c.y - 9);
    }
  }

  // compass + player
  ctx.beginPath();
  ctx.moveTo(W / 2, H / 2 - 8); ctx.lineTo(W / 2 + 6, H / 2 + 7); ctx.lineTo(W / 2, H / 2 + 3.5); ctx.lineTo(W / 2 - 6, H / 2 + 7);
  ctx.closePath();
  ctx.fillStyle = '#ffe9a0'; ctx.fill();
  ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.fillStyle = '#b8aed0'; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N ↑', W / 2, 16);
}