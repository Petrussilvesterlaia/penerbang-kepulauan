// Penerbang Kepulauan — hud.js
// Semua yang tertulis di atas layar: panel instrumen (ketinggian, kecepatan,
// kompas, bahan bakar, throttle), skor dan misi, pesan, serta layar menu,
// jeda, menang, kalah, dan jatuh. Tombol-tombol dikembalikan sebagai kotak
// (rect) supaya main.js bisa menguji klik mouse terhadapnya.

import { WORLD, PALETTE, MISSIONS } from './config.js';

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 246, 227, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function button(ctx, x, y, w, h, label, sub, enabled = true) {
  ctx.fillStyle = enabled ? 'rgba(255, 201, 60, 0.92)' : 'rgba(120, 120, 120, 0.5)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = enabled ? '#241a05' : '#e8e8e8';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + (sub ? 30 : 34));
  if (sub) {
    ctx.font = '400 13px system-ui, sans-serif';
    ctx.fillText(sub, x + w / 2, y + 52);
  }
  return { x, y, w, h, label };
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

// --- HUD saat terbang -------------------------------------------------
export function drawHUD(ctx, game) {
  const p = game.plane;
  ctx.textAlign = 'left';

  // Panel instrumen kiri atas.
  panel(ctx, 14, 14, 268, 186);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('KETINGGIAN', 28, 38);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${Math.round(p.alt)} m`, 28, 66);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('KECEPATAN', 28, 94);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${p.speedKmh()} km/j`, 28, 122);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('ARAH', 28, 150);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${String(p.headingDegrees()).padStart(3, '0')}°`, 28, 178);

  // Kompas strip di bawah panel instrumen.
  drawCompass(ctx, 14, 208, 268, 34, p.headingDegrees());

  // Bahan bakar + throttle, kiri bawah.
  panel(ctx, 14, WORLD.height - 96, 268, 82);
  drawBar(ctx, 28, WORLD.height - 76, 240, 16, p.fuel / 100, 'BAHAN BAKAR', p.fuel < 25 ? PALETTE.hudRed : PALETTE.hudAmber);
  drawBar(ctx, 28, WORLD.height - 38, 240, 16, p.throttle, 'THROTTLE  (W / S)', '#7ec8e3');

  // Panel misi kanan atas.
  panel(ctx, WORLD.width - 282, 14, 268, 118);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(game.mission.name.toUpperCase(), WORLD.width - 268, 38);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '400 13px system-ui, sans-serif';
  wrapText(ctx, game.mission.goal, WORLD.width - 268, 58, 240, 17);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`SKOR  ${game.score}`, WORLD.width - 268, 116);

  // Timer + angin kanan bawah.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(WORLD.width - 282, WORLD.height - 62, 268, 48, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(game.elapsed), WORLD.width - 160, WORLD.height - 32);
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillText(`Angin ${game.windLabel}`, WORLD.width - 28, WORLD.height - 32);
  ctx.textAlign = 'left';

  // Pesan tengah (mis. "Ring 3/8!" atau peringatan).
  if (game.banner) {
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12, 18, 34, 0.55)';
    const w = ctx.measureText(game.banner).width + 44;
    ctx.beginPath();
    ctx.roundRect(WORLD.width / 2 - w / 2, 84, w, 52, 10);
    ctx.fill();
    ctx.fillStyle = game.bannerColor || PALETTE.hudText;
    ctx.fillText(game.banner, WORLD.width / 2, 119);
    ctx.textAlign = 'left';
  }

  // Peringatan bahan bakar rendah / kecepatan rendah.
  if (p.fuel < 20 && game.state === 'flying') {
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.fuel < 10 ? PALETTE.hudRed : PALETTE.hudAmber;
    ctx.fillText('⚠ BAHAN BAKAR RENDAH — MENDARAT UNTUK ISI ULANG', WORLD.width / 2, WORLD.height - 108);
    ctx.textAlign = 'left';
  }
  if (p.speed < 20 && !p.onGround && game.state === 'flying') {
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudRed;
    ctx.fillText('⚠ STALL! TAMBAH THROTTLE (W) DAN TURUNKAN HIDUNG', WORLD.width / 2, WORLD.height - 132);
    ctx.textAlign = 'left';
  }
}

function drawCompass(ctx, x, y, w, h, headingDeg) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.clip();
  const dirs = [[0, 'U'], [45, 'TL'], [90, 'T'], [135, 'TG'], [180, 'S'], [225, 'BD'], [270, 'B'], [315, 'BL']];
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [deg, label] of dirs) {
    let d = ((deg - headingDeg + 540) % 360) - 180;
    const px = x + w / 2 + (d / 180) * (w / 2 + 30);
    if (px < x - 10 || px > x + w + 10) continue;
    ctx.fillStyle = deg === 0 ? PALETTE.hudAmber : PALETTE.hudText;
    ctx.fillText(label, px, y + 22);
  }
  // Jarum tengah.
  ctx.fillStyle = PALETTE.hudRed;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2);
  ctx.lineTo(x + w / 2 - 6, y + 10);
  ctx.lineTo(x + w / 2 + 6, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawBar(ctx, x, y, w, h, frac, label, color) {
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(253, 246, 227, 0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(frac * 100)}%`, x + w, y - 6);
  ctx.textAlign = 'left';
}

export function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// --- Layar menu -------------------------------------------------------
export function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(10, 14, 30, 0.45)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = '700 54px system-ui, sans-serif';
  ctx.fillText('PENERBANG KEPULAUAN', WORLD.width / 2, 118);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillText('Pilot bush plane mengantar pasokan antar pulau Indonesia saat golden hour.', WORLD.width / 2, 152);
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(253, 246, 227, 0.85)';
  ctx.fillText('W/S throttle  •  Panah ↑↓ pitch  •  Panah ←→ belok  •  SPASI jatuhkan peti  •  P jeda  •  M bisu', WORLD.width / 2, 186);

  const buttons = [];
  const cardW = 330;
  const gap = 26;
  const totalW = MISSIONS.length * cardW + (MISSIONS.length - 1) * gap;
  let x = (WORLD.width - totalW) / 2;
  const y = 240;
  for (const m of MISSIONS) {
    panel(ctx, x, y, cardW, 190);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(m.name, x + cardW / 2, y + 44);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '400 15px system-ui, sans-serif';
    wrapTextCenter(ctx, m.short, x + cardW / 2, y + 74, cardW - 36, 20);
    buttons.push(button(ctx, x + 55, y + 128, cardW - 110, 44, 'TERBANG', null));
    buttons[buttons.length - 1].missionId = m.id;
    x += cardW + gap;
  }
  ctx.fillStyle = 'rgba(253, 246, 227, 0.75)';
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillText('Mendarat di landasan mengisi bahan bakar. Hati-hati bukit — tabrakan berarti jatuh.', WORLD.width / 2, 486);
  ctx.fillText('Klik TERBANG pada salah satu misi untuk mulai. Suara menyala setelah klik pertama.', WORLD.width / 2, 510);
  ctx.textAlign = 'left';
  return buttons;
}

function wrapTextCenter(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  const lines = [];
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  for (const l of lines) {
    ctx.fillText(l, cx, cy);
    cy += lineH;
  }
}

// --- Layar jeda / akhir ------------------------------------------------
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 30, 0.6)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('JEDA', WORLD.width / 2, 300);
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('Tekan P untuk lanjut, atau klik tombol di bawah.', WORLD.width / 2, 340);
  ctx.textAlign = 'left';
  return [
    button(ctx, WORLD.width / 2 - 230, 380, 210, 52, 'LANJUT', null),
    button(ctx, WORLD.width / 2 + 20, 380, 210, 52, 'MENU UTAMA', null),
  ];
}

export function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(10, 14, 30, 0.62)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  const win = game.state === 'won';
  ctx.fillStyle = win ? PALETTE.hudGreen : PALETTE.hudRed;
  ctx.font = '700 48px system-ui, sans-serif';
  ctx.fillText(game.endTitle, WORLD.width / 2, 240);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '400 20px system-ui, sans-serif';
  wrapTextCenter(ctx, game.endDetail, WORLD.width / 2, 286, 760, 26);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillText(`SKOR AKHIR  ${game.score}`, WORLD.width / 2, 392);
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(253, 246, 227, 0.85)';
  ctx.fillText(`Waktu: ${formatTime(game.elapsed)}   •   Misi: ${game.mission.name}`, WORLD.width / 2, 424);
  ctx.textAlign = 'left';
  return [
    button(ctx, WORLD.width / 2 - 230, 470, 210, 60, 'TERBANG LAGI', 'tombol R'),
    button(ctx, WORLD.width / 2 + 20, 470, 210, 60, 'MENU UTAMA', null),
  ];
}
