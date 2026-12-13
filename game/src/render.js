// Canvas rendering: terrain you can read at a glance, unit silhouettes that
// differ by class, and overlays that mark tiles without hiding the board.

import { COLS, ROWS, tileChar, key } from './board.js';

export const TILE = 72;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const PLAIN_A = '#2e4632';
const PLAIN_B = '#29402d';

function drawTerrain(ctx, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const ch = tileChar(x, y);
  ctx.fillStyle = (x + y) % 2 ? PLAIN_A : PLAIN_B;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === 'T') {
    ctx.fillStyle = '#1d3320';
    ctx.fillRect(px, py, TILE, TILE);
    for (const [ox, oy, s] of [[20, 26, 15], [46, 20, 18], [34, 46, 16], [54, 50, 12]]) {
      ctx.fillStyle = '#4a2f1d';
      ctx.fillRect(px + ox - 2, py + oy + s - 4, 4, 8);
      ctx.fillStyle = '#2f6b35';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s);
      ctx.lineTo(px + ox - s * 0.72, py + oy + s * 0.7);
      ctx.lineTo(px + ox + s * 0.72, py + oy + s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3d8a46';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s);
      ctx.lineTo(px + ox - s * 0.4, py + oy + s * 0.25);
      ctx.lineTo(px + ox + s * 0.4, py + oy + s * 0.25);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ch === '^') {
    ctx.fillStyle = '#5a5138';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#77694a';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 58);
    ctx.lineTo(px + 36, py + 14);
    ctx.lineTo(px + 64, py + 58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#97855e';
    ctx.beginPath();
    ctx.moveTo(px + 36, py + 14);
    ctx.lineTo(px + 48, py + 34);
    ctx.lineTo(px + 36, py + 40);
    ctx.lineTo(px + 25, py + 33);
    ctx.closePath();
    ctx.fill();
  } else if (ch === '~') {
    ctx.fillStyle = '#1c4a63';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(140,210,240,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20;
      const off = Math.sin(time / 600 + x + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 54 + off, wy + 5, px + 66 + off, wy);
      ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#565e70';
    ctx.fillRect(px + 8, py + 18, 56, 40);
    ctx.fillStyle = '#454c5c';
    ctx.fillRect(px + 8, py + 18, 56, 8);
    ctx.fillRect(px + 14, py + 34, 18, 10);
    ctx.fillRect(px + 40, py + 34, 18, 10);
    ctx.fillStyle = '#6b7488';
    ctx.fillRect(px + 12, py + 8, 10, 12);
    ctx.fillRect(px + 34, py + 4, 10, 16);
    ctx.fillRect(px + 54, py + 10, 9, 10);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// One silhouette per class, drawn around (cx, cy) at radius r.
function drawSilhouette(ctx, unit, cx, cy, r) {
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = unit.dark;
  ctx.lineWidth = 2.5;
  const cls = unit.cls;
  ctx.beginPath();
  if (cls === 'knight' || cls === 'captain') {
    // Shield
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
    ctx.quadraticCurveTo(cx + r * 0.85, cy + r * 0.85, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.85, cy + r * 0.85, cx - r * 0.85, cy + r * 0.25);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.55);
    ctx.closePath();
  } else if (cls === 'archer') {
    // Hooded triangle
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.9, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.9, cy + r * 0.85);
    ctx.closePath();
  } else if (cls === 'mage' || cls === 'hexer') {
    // Pointed hat over a robe
    ctx.moveTo(cx + r * 0.25, cy - r * 1.15);
    ctx.lineTo(cx + r * 0.95, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.9);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.9);
    ctx.lineTo(cx - r * 0.55, cy - r * 0.1);
    ctx.lineTo(cx - r * 0.95, cy - r * 0.1);
    ctx.closePath();
  } else if (cls === 'cleric') {
    // Rounded robe
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 0.4, cx + r * 0.75, cy + r * 0.9);
    ctx.lineTo(cx - r * 0.75, cy + r * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.4, cx, cy - r);
    ctx.closePath();
  } else if (cls === 'brute') {
    // Broad slab with horned shoulders
    ctx.moveTo(cx - r * 1.05, cy - r * 0.75);
    ctx.lineTo(cx - r * 0.55, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.45);
    ctx.lineTo(cx + r * 1.05, cy - r * 0.75);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.9);
    ctx.lineTo(cx - r * 0.85, cy + r * 0.9);
    ctx.closePath();
  } else {
    // Scout: slim diamond
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.7, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.7, cy);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Face + class mark
  ctx.fillStyle = '#1c1a14';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.28, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = `bold ${Math.round(r * 0.72)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + r * 0.42);

  if (cls === 'archer') {
    ctx.strokeStyle = '#e8d9a8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx + r * 0.75, cy, r * 0.62, -1.15, 1.15);
    ctx.stroke();
  }
  if (cls === 'cleric') {
    ctx.fillStyle = '#c94f4f';
    ctx.fillRect(cx - 2, cy + r * 0.12, 4, r * 0.5);
    ctx.fillRect(cx - r * 0.22, cy + r * 0.28, r * 0.44, 4);
  }
  if (cls === 'captain') {
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.95);
    ctx.lineTo(cx - r * 0.3, cy - r * 1.25);
    ctx.lineTo(cx, cy - r * 0.95);
    ctx.lineTo(cx + r * 0.3, cy - r * 1.25);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.95);
    ctx.closePath();
    ctx.fill();
  }
}

function drawUnit(ctx, unit, state, time) {
  const anim = state.animPos.get(unit.id);
  const gx = anim ? anim.x : unit.x;
  const gy = anim ? anim.y : unit.y;
  const shakeX = unit.shake > 0 ? Math.sin(time / 18) * 3 * unit.shake : 0;
  const cx = gx * TILE + TILE / 2 + shakeX;
  const cy = gy * TILE + TILE / 2 + 2;
  const r = unit.cls === 'brute' || unit.cls === 'captain' ? 24 : 21;

  // Team base ring: teal for Emberline, ember red for the Ash Company.
  ctx.beginPath();
  ctx.ellipse(cx, cy + r + 4, r + 4, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = unit.side === 'player' ? 'rgba(64,224,208,0.85)' : 'rgba(255,92,72,0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r + 4, r + 4, 8, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.stroke();

  const spent = unit.side === 'player' && unit.acted && state.phase === 'player';
  ctx.save();
  if (spent) ctx.globalAlpha = 0.45;
  if (unit.flash > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,240,200,${0.55 * unit.flash})`;
    ctx.fill();
  }
  drawSilhouette(ctx, unit, cx, cy, r);
  ctx.restore();

  // HP bar with numbers — readable without hovering.
  const bw = 46, bx = cx - bw / 2, by = cy - r - 17;
  ctx.fillStyle = 'rgba(10,10,10,0.72)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 10);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#69d66f' : frac > 0.25 ? '#e8b34b' : '#e85d4f';
  ctx.fillRect(bx, by, bw * frac, 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, by + 4.5);

  if (state.selected && state.selected.id === unit.id) {
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    const pulse = 3 + Math.sin(time / 220) * 1.5;
    ctx.strokeRect(unit.x * TILE + pulse, unit.y * TILE + pulse,
      TILE - pulse * 2, TILE - pulse * 2);
  }
  if (state.activeEnemy && state.activeEnemy.id === unit.id) {
    ctx.strokeStyle = '#ff5c48';
    ctx.lineWidth = 3;
    ctx.strokeRect(unit.x * TILE + 3, unit.y * TILE + 3, TILE - 6, TILE - 6);
  }
}

export function drawBoard(ctx, state, time) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrain(ctx, x, y, time);
  }

  // Attack-range overlay: a red frame + faint wash, board stays visible.
  for (const t of state.rangeOverlay) {
    ctx.fillStyle = 'rgba(255,70,50,0.16)';
    ctx.fillRect(t.x * TILE, t.y * TILE, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,90,70,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // Move overlay: teal wash with a centre dot; cost shown on far tiles.
  for (const node of state.moveOverlay.values()) {
    if (state.selected && node.x === state.selected.x && node.y === state.selected.y) continue;
    ctx.fillStyle = 'rgba(64,224,208,0.20)';
    ctx.fillRect(node.x * TILE, node.y * TILE, TILE, TILE);
    ctx.beginPath();
    ctx.arc(node.x * TILE + TILE / 2, node.y * TILE + TILE / 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(160,255,245,0.9)';
    ctx.fill();
  }
  // Path preview to the hovered tile.
  if (state.pathPreview.length > 1) {
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const px = p.x * TILE + TILE / 2, py = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Target markers on enemies the selected unit can strike right now.
  for (const u of state.targetable) {
    ctx.strokeStyle = '#ffcf3f';
    ctx.lineWidth = 3;
    const px = u.x * TILE, py = u.y * TILE;
    for (const [cx, cy, sx, sy] of [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1],
      [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 14, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * 14);
      ctx.stroke();
    }
  }
  // Keyboard cursor / hover tile.
  const focus = state.hover ?? state.cursor;
  if (focus) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(focus.x * TILE + 1, focus.y * TILE + 1, TILE - 2, TILE - 2);
  }

  const sorted = state.units.filter((u) => u.alive)
    .slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, unit, state, time);

  // Projectiles in flight.
  for (const p of state.projectiles) {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }

  // Floating combat text.
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = `bold ${f.size}px Georgia, serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  if (state.banner) {
    ctx.fillStyle = 'rgba(8,10,14,0.62)';
    ctx.fillRect(0, BOARD_H / 2 - 52, BOARD_W, 104);
    ctx.fillStyle = state.banner.color;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, BOARD_W / 2, BOARD_H / 2 - 14);
    ctx.fillStyle = '#f2e6c9';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(state.banner.sub, BOARD_W / 2, BOARD_H / 2 + 28);
  }
}

export { key };
