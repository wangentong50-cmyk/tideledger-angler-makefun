// Canvas scene renderer: sky, hills, water, dock, angler, line, bobber and fish.
// Pure drawing — game logic lives in main.js, which passes a `view` snapshot each frame.
import { TIMES, WEATHERS, locById } from './data.js';

const TIME_TINT = [
  { sky: ['#f7a072', '#ffe3b3'], dark: 0.08, sunY: 0.52, sun: '#ffb703' }, // Dawn
  { sky: null, dark: 0, sunY: 0.3, sun: '#ffe66d' },                        // Morning
  { sky: null, dark: 0, sunY: 0.14, sun: '#fff3b0' },                       // Midday
  { sky: null, dark: 0.04, sunY: 0.34, sun: '#ffd166' },                    // Afternoon
  { sky: ['#7b5ea7', '#f2a65a'], dark: 0.22, sunY: 0.55, sun: '#ff8c42' },  // Dusk
  { sky: ['#0d1b3e', '#27406e'], dark: 0.42, sunY: 0.2, sun: '#e8f1ff' },    // Night
];

function lerp(a, b, t) { return a + (b - a) * t; }
function mixHex(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r1, g1, b1] = p(c1); const [r2, g2, b2] = p(c2);
  return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
}

export function drawFishShape(ctx, x, y, size, color, dir = 1, wiggle = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(wiggle);
  ctx.fillStyle = color;
  ctx.beginPath(); // body
  ctx.moveTo(-size, 0);
  ctx.quadraticCurveTo(-size * 0.2, -size * 0.52, size * 0.75, -size * 0.12);
  ctx.quadraticCurveTo(size, 0, size * 0.75, size * 0.12);
  ctx.quadraticCurveTo(-size * 0.2, size * 0.52, -size, 0);
  ctx.fill();
  ctx.beginPath(); // tail
  ctx.moveTo(-size * 0.9, 0); ctx.lineTo(-size * 1.45, -size * 0.5); ctx.lineTo(-size * 1.3, 0);
  ctx.lineTo(-size * 1.45, size * 0.5); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.55; // dorsal fin + belly sheen
  ctx.beginPath(); ctx.moveTo(-size * 0.2, -size * 0.42); ctx.lineTo(size * 0.25, -size * 0.72); ctx.lineTo(size * 0.45, -size * 0.3); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(size * 0.1, size * 0.16, size * 0.55, size * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = '#10222b';
  ctx.beginPath(); ctx.arc(size * 0.58, -size * 0.1, Math.max(1.6, size * 0.07), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function hillPath(ctx, w, baseY, amp, seed, t) {
  ctx.beginPath(); ctx.moveTo(0, baseY);
  for (let x = 0; x <= w; x += 24) {
    const y = baseY - amp * (0.55 + 0.45 * Math.sin(x * 0.004 + seed) * Math.cos(x * 0.0016 + seed * 2));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, baseY + 4); ctx.closePath(); ctx.fill();
  void t;
}

function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.05, y - s * 0.25, s * 0.1, s * 0.25);
  for (let i = 0; i < 3; i++) {
    const ww = s * (0.62 - i * 0.15); const yy = y - s * (0.2 + i * 0.3);
    ctx.beginPath(); ctx.moveTo(x - ww / 2, yy); ctx.lineTo(x + ww / 2, yy); ctx.lineTo(x, yy - s * 0.42); ctx.closePath(); ctx.fill();
  }
}

export function drawScene(ctx, w, h, view) {
  const { state, game, t, particles, shadows } = view;
  const loc = locById(state.locationId);
  const tint = TIME_TINT[state.timeIdx];
  const weather = WEATHERS[state.weatherIdx].id;
  const waterY = h * 0.62;
  const night = state.timeIdx === 5 || state.locationId === 'abyss';

  // sky
  const skyTop = tint.sky ? tint.sky[0] : loc.sky[0];
  const skyBot = tint.sky ? tint.sky[1] : loc.sky[1];
  const sky = ctx.createLinearGradient(0, 0, 0, waterY);
  sky.addColorStop(0, skyTop); sky.addColorStop(1, skyBot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, waterY + 2);

  // stars
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3) % w); const sy = ((i * 97.7) % (waterY * 0.75));
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.globalAlpha = tw * 0.8; ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // sun / moon + glow
  const sunX = w * (0.16 + state.timeIdx * 0.14); const sunY = h * tint.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, night ? 'rgba(190,220,255,.5)' : 'rgba(255,220,130,.65)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = tint.sun; ctx.beginPath(); ctx.arc(sunX, sunY, night ? 21 : 30, 0, Math.PI * 2); ctx.fill();
  if (night) { ctx.fillStyle = skyTop; ctx.beginPath(); ctx.arc(sunX + 11, sunY - 6, 18, 0, Math.PI * 2); ctx.fill(); }

  // clouds
  ctx.fillStyle = night ? 'rgba(40,58,96,.8)' : 'rgba(255,255,255,.82)';
  const cloudN = weather === 'clear' ? 4 : 8;
  for (let i = 0; i < cloudN; i++) {
    const cx = ((i * 263 + t * (6 + i * 2)) % (w + 260)) - 130;
    const cy = 34 + (i % 4) * 34; const s = 26 + (i % 3) * 13;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.7, s * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - s * 0.8, cy + 5, s, s * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.85, cy + 6, s * 1.05, s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // distant birds by day
  if (!night && weather !== 'storm') {
    ctx.strokeStyle = 'rgba(20,45,60,.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 317 + t * 17) % (w + 120)) - 60;
      const by = 58 + (i % 3) * 30 + Math.sin(t * 1.3 + i * 2) * 6;
      const flap = Math.sin(t * 7 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap); ctx.stroke();
    }
  }

  // hills + treeline
  ctx.fillStyle = mixHex(loc.hill, '#0d1b3e', tint.dark);
  hillPath(ctx, w, waterY, h * 0.3, 1.7, t);
  ctx.fillStyle = mixHex(loc.hill2, '#0a1526', tint.dark + 0.08);
  hillPath(ctx, w, waterY, h * 0.18, 4.2, t);
  for (let i = 0; i < 16; i++) {
    const tx = (i * 97 + 40) % w; const ty = waterY - 6 - ((i * 37) % 26);
    pine(ctx, tx, ty, 34 + (i % 4) * 12, mixHex(loc.hill2, '#06101e', tint.dark + 0.25));
  }
  // reeds at the far shore
  ctx.strokeStyle = mixHex(loc.hill, '#0a1526', tint.dark); ctx.lineWidth = 2.5;
  for (let i = 0; i < 42; i++) {
    const rx = (i * 61 + 18) % w; const sway = Math.sin(t * 1.6 + i) * 3;
    ctx.beginPath(); ctx.moveTo(rx, waterY + 3); ctx.quadraticCurveTo(rx + sway, waterY - 14, rx + sway * 1.6, waterY - 24 - (i % 5) * 4); ctx.stroke();
  }

  // water
  const water = ctx.createLinearGradient(0, waterY, 0, h);
  water.addColorStop(0, mixHex(loc.water[0], '#0d1b3e', tint.dark * 0.7));
  water.addColorStop(1, mixHex(loc.water[1], '#04101e', tint.dark * 0.5));
  ctx.fillStyle = water; ctx.fillRect(0, waterY, w, h - waterY);
  // sun glitter path
  ctx.fillStyle = night ? 'rgba(170,210,255,.35)' : 'rgba(255,230,160,.4)';
  for (let i = 0; i < 34; i++) {
    const gy = waterY + 8 + i * ((h - waterY - 14) / 34);
    const spread = 14 + i * 3.2;
    const gx = sunX + Math.sin(t * 2.2 + i * 1.7) * spread * 0.5 + ((i * 53) % 40) - 20;
    ctx.globalAlpha = 0.16 + 0.3 * Math.abs(Math.sin(t * 1.8 + i * 2.3));
    ctx.fillRect(gx - spread / 2, gy, spread, 2.4);
  }
  ctx.globalAlpha = 1;
  // wave strokes
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2;
  const waveAmp = weather === 'storm' ? 5 : weather === 'rain' ? 3 : 1.8;
  for (let r = 0; r < 6; r++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 18) {
      const y = waterY + 16 + r * ((h - waterY) / 6.4) + Math.sin(x * 0.02 + t * (1.6 + r * 0.22) + r * 2) * waveAmp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.5 - r * 0.06; ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // wandering fish shadows
  for (const s of shadows) {
    ctx.save(); ctx.globalAlpha = 0.34;
    drawFishShape(ctx, s.x * w, waterY + 34 + s.depth * (h - waterY - 70), s.size, '#06222e', s.dir, Math.sin(t * 5 + s.phase) * 0.1);
    ctx.restore();
  }
  // glowing abyss fish
  if (state.locationId === 'abyss') {
    for (let i = 0; i < 7; i++) {
      const gx = ((i * 211 + Math.sin(t * 0.5 + i * 2) * 40) % w);
      const gy = waterY + 50 + (i % 4) * 42 + Math.sin(t * 1.3 + i) * 7;
      const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, 26);
      g.addColorStop(0, 'rgba(125,249,255,.85)'); g.addColorStop(1, 'rgba(125,249,255,0)');
      ctx.fillStyle = g; ctx.fillRect(gx - 28, gy - 28, 56, 56);
    }
  }

  // dock
  const dockY = waterY + 26;
  ctx.fillStyle = '#5d4037';
  for (let i = 0; i < 7; i++) ctx.fillRect(18 + i * 34, dockY, 30, 9);
  ctx.fillStyle = '#4e342e';
  ctx.fillRect(34, dockY + 8, 10, 52); ctx.fillRect(196, dockY + 8, 10, 58); ctx.fillRect(112, dockY + 8, 10, 48);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(18, dockY + 7, 238, 3);
  // tackle box + lantern
  ctx.fillStyle = '#c0392b'; ctx.fillRect(52, dockY - 17, 34, 17);
  ctx.fillStyle = '#922b21'; ctx.fillRect(52, dockY - 21, 34, 6);
  ctx.fillStyle = '#f7dc6f'; ctx.fillRect(64, dockY - 15, 10, 5);
  const lampGlow = ctx.createRadialGradient(232, dockY - 26, 2, 232, dockY - 26, night ? 74 : 30);
  lampGlow.addColorStop(0, 'rgba(255,205,90,.75)'); lampGlow.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = lampGlow; ctx.fillRect(150, dockY - 104, 164, 164);
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(232, dockY); ctx.lineTo(232, dockY - 38); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(232, dockY - 44, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 2; ctx.strokeRect(223, dockY - 55, 18, 22);

  // angler
  const ax = 148; const ay = dockY;
  const mode = game.mode;
  const rodAngle = mode === 'power' ? -2.25 + Math.sin(t * 9) * 0.05
    : mode === 'cast' ? -0.7
    : mode === 'reel' ? -1.05 + Math.sin(t * 7) * 0.06
    : mode === 'bite' ? -1.35 : -0.92 + Math.sin(t * 1.4) * 0.03;
  const handX = ax + 20; const handY = ay - 58;
  const rodLen = 168;
  const tipX = handX + Math.cos(rodAngle) * rodLen;
  const tipY = handY + Math.sin(rodAngle) * rodLen;
  // legs / boots / coat / head / hat
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 34); ctx.lineTo(ax - 9, ay - 2); ctx.moveTo(ax, ay - 34); ctx.lineTo(ax + 13, ay - 2); ctx.stroke();
  ctx.fillStyle = '#263238'; ctx.fillRect(ax - 17, ay - 6, 15, 6); ctx.fillRect(ax + 7, ay - 6, 15, 6);
  ctx.fillStyle = '#e67e22';
  ctx.beginPath(); ctx.moveTo(ax - 15, ay - 36); ctx.quadraticCurveTo(ax - 17, ay - 74, ax - 4, ay - 80);
  ctx.lineTo(ax + 13, ay - 78); ctx.quadraticCurveTo(ax + 18, ay - 52, ax + 14, ay - 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4a259'; ctx.fillRect(ax - 15, ay - 44, 30, 6);
  ctx.fillStyle = '#f2c29b'; ctx.beginPath(); ctx.arc(ax + 3, ay - 92, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath(); ctx.ellipse(ax + 3, ay - 101, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(ax - 9, ay - 114, 24, 13);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(ax - 9, ay - 104, 24, 4);
  // arms to rod grip
  ctx.strokeStyle = '#d35400'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 72); ctx.quadraticCurveTo(ax + 20, ay - 66, handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 4, ay - 70); ctx.quadraticCurveTo(ax + 16, ay - 58, handX - 4, handY + 9); ctx.stroke();
  // rod (bends under load)
  const bend = mode === 'reel' ? game.tension * 0.55 : mode === 'bite' ? 18 : 4;
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(handX - 14, handY + 12);
  ctx.quadraticCurveTo((handX + tipX) / 2, (handY + tipY) / 2 + bend * 0.4, tipX, tipY + bend * 0.35);
  ctx.stroke();
  ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(handX + 2, handY + 13, 8, 0, Math.PI * 2); ctx.stroke();

  const realTipX = tipX; const realTipY = tipY + bend * 0.35;
  // line + bobber / hooked fish
  const target = game.lineTarget(w, h, waterY);
  if (target) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(realTipX, realTipY);
    const sag = mode === 'reel' ? 2 : 26;
    ctx.quadraticCurveTo((realTipX + target.x) / 2, Math.max(realTipY, target.y) + sag, target.x, target.y);
    ctx.stroke();
    if (target.bobber) {
      const dip = game.bobberDip || 0;
      ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(target.x, target.y + dip, 7, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(target.x, target.y + dip, 7, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const rr = 12 + ((t * 22 + i * 13) % 36);
        ctx.globalAlpha = 0.55 - rr / 90;
        ctx.beginPath(); ctx.ellipse(target.x, target.y + 4, rr, rr * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (mode === 'bite') {
        ctx.fillStyle = '#ff4757'; ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('!', target.x, target.y - 30 + Math.sin(t * 18) * 4);
      }
    }
    if (target.fish) {
      drawFishShape(ctx, target.x, target.y, target.fishSize, target.fish.color, -1, Math.sin(t * 11) * 0.28);
    }
  }

  // particles (splashes, sparkles)
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // weather overlays
  if (weather === 'rain' || weather === 'storm') {
    ctx.strokeStyle = 'rgba(190,225,255,.55)'; ctx.lineWidth = 1.6;
    const n = weather === 'storm' ? 130 : 80;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const rx = ((i * 149 + t * 420) % (w + 80)) - 40;
      const ry = ((i * 211 + t * 640) % h);
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 17);
    }
    ctx.stroke();
    if (weather === 'storm' && Math.sin(t * 0.7) > 0.985) { ctx.fillStyle = 'rgba(255,255,230,.35)'; ctx.fillRect(0, 0, w, h); }
  }
  if (weather === 'fog') {
    for (let i = 0; i < 5; i++) {
      const fy = waterY - 70 + i * 44 + Math.sin(t * 0.4 + i * 2) * 8;
      const grad = ctx.createLinearGradient(0, fy - 26, 0, fy + 26);
      grad.addColorStop(0, 'rgba(230,240,245,0)'); grad.addColorStop(0.5, 'rgba(230,240,245,.34)'); grad.addColorStop(1, 'rgba(230,240,245,0)');
      ctx.fillStyle = grad; ctx.fillRect(0, fy - 26, w, 52);
    }
  }
  if (state.seasonIdx === 3) { // winter snow
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 167 + t * 26) % w); const sy = ((i * 113 + t * 52) % h);
      ctx.beginPath(); ctx.arc(sx, sy, 2.1, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (night) { // fireflies / plankton sparkle
    for (let i = 0; i < 22; i++) {
      const fx = ((i * 197 + Math.sin(t * 0.8 + i * 3) * 46) % w);
      const fy = waterY - 30 - ((i * 59) % 130) + Math.sin(t * 1.7 + i) * 9;
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 2 + i * 1.3));
      ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  void TIMES;
}
