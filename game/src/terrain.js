// Penerbang Kepulauan — terrain.js
// Dunia dan cara menggambarnya: langit golden hour, laut, pulau-pulau,
// landasan, ring emas, peti pasokan, dan awan. Semua proyeksi memakai satu
// kamera chase-view (di belakang-atas pesawat) supaya gambar konsisten.
//
// Proyeksi: untuk titik dunia (x, z, y) relatif terhadap pesawat, hitung jarak
// ke depan (fwd) dan jarak menyamping (lat) terhadap arah hadap pesawat, lalu
//   layarX = tengahX + lat / fwd * focal
//   layarY = horizonY + (altPesawat - y) / fwd * focal
// Titik di belakang pesawat (fwd kecil) tidak digambar.

import { WORLD, ISLANDS, RUNWAY, RINGS, VILLAGE, PALETTE } from './config.js';

// PRNG deterministik (mulberry32): tata letak pohon dan kilau laut sama di tiap run.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Terrain {
  constructor() {
    // Pohon per pulau (posisi relatif di dalam pulau, 0..1) — dibuat sekali, tetap.
    const rng = seededRandom(20261127);
    this.trees = new Map();
    for (const isl of ISLANDS) {
      const list = [];
      const n = 9 + Math.floor(rng() * 8);
      for (let i = 0; i < n; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = 0.35 + rng() * 0.55;
        list.push({ dx: Math.cos(ang) * dist, dz: Math.sin(ang) * dist, s: 0.7 + rng() * 0.9 });
      }
      this.trees.set(isl.id, list);
    }
    // Awan: posisi dunia tetap, melayang pelan.
    this.clouds = [];
    for (let i = 0; i < 14; i++) {
      this.clouds.push({
        x: (rng() - 0.5) * 7000,
        z: (rng() - 0.5) * 7000,
        y: 320 + rng() * 160,
        s: 90 + rng() * 170,
      });
    }
    // Kilau matahari di laut: titik-titik tetap di dunia.
    this.glints = [];
    for (let i = 0; i < 90; i++) {
      this.glints.push({
        x: (rng() - 0.5) * 6000,
        z: (rng() - 0.5) * 6000,
        s: 1 + rng() * 2.4,
        ph: rng() * Math.PI * 2,
      });
    }
  }

  // Proyeksi satu titik dunia ke layar. Kembalikan null bila di belakang kamera.
  project(x, z, y, plane) {
    const dx = x - plane.x;
    const dz = z - plane.z;
    const fx = Math.cos(plane.heading);
    const fz = Math.sin(plane.heading);
    const fwd = dx * fx + dz * fz;
    if (fwd < 24) return null;
    const lat = -dx * fz + dz * fx;
    const sx = WORLD.width / 2 + (lat / fwd) * WORLD.focal;
    const sy = WORLD.horizonY + ((plane.alt - y) / fwd) * WORLD.focal;
    const scale = WORLD.focal / fwd;
    return { x: sx, y: sy, scale, fwd, lat };
  }

  // Proyeksi seperti project(), tetapi titik di belakang kamera dijepit ke
  // jarak pandang minimum sehingga bentuk panjang (landasan) tetap tergambar
  // sebagian saat pesawat sudah melewati ujungnya.
  projectClamped(x, z, y, plane) {
    const dx = x - plane.x;
    const dz = z - plane.z;
    const fx = Math.cos(plane.heading);
    const fz = Math.sin(plane.heading);
    let fwd = dx * fx + dz * fz;
    if (fwd < 24) fwd = 24;
    const lat = -dx * fz + dz * fx;
    const sx = WORLD.width / 2 + (lat / fwd) * WORLD.focal;
    const sy = WORLD.horizonY + ((plane.alt - y) / fwd) * WORLD.focal;
    const scale = WORLD.focal / fwd;
    return { x: sx, y: sy, scale, fwd, lat };
  }

  // Jarak mendatar pesawat ke sebuah titik dunia.
  static flatDistance(plane, x, z) {
    return Math.hypot(x - plane.x, z - plane.z);
  }

  // Ketinggian daratan di bawah titik (x, z): 0 di laut, hillH di puncak bukit.
  // Bukit berpusat di (island + hillDx, hillDz), bukan di tengah pulau,
  // supaya koridor landasan Pulau Merdeka bebas bukit.
  groundHeightAt(x, z) {
    let h = 0;
    for (const isl of ISLANDS) {
      const hx = isl.x + (isl.hillDx || 0);
      const hz = isl.z + (isl.hillDz || 0);
      const d = Math.hypot(x - hx, z - hz);
      const hillR = isl.radius * 0.55;
      if (d < hillR) {
        const t = 1 - d / hillR;
        h = Math.max(h, isl.hillH * t * t);
      }
    }
    return h;
  }

  // Pulau mana yang menaungi titik ini (null bila di laut).
  islandAt(x, z) {
    for (const isl of ISLANDS) {
      if (Math.hypot(x - isl.x, z - isl.z) < isl.radius) return isl;
    }
    return null;
  }

  drawSky(ctx, time) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.horizonY + 40);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.width, WORLD.horizonY + 40);
    // Matahari rendah di barat (kiri layar) dengan lingkaran cahaya.
    const sunX = WORLD.width * 0.20;
    const sunY = WORLD.horizonY - 58;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 179, 71, 0.45)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSea(ctx, plane, time) {
    const g = ctx.createLinearGradient(0, WORLD.horizonY, 0, WORLD.height);
    g.addColorStop(0, PALETTE.seaShallow);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, WORLD.horizonY, WORLD.width, WORLD.height - WORLD.horizonY);
    // Kilau matahari: titik-titik yang berkedip pelan di jalur matahari.
    ctx.fillStyle = PALETTE.seaGlitter;
    for (const gl of this.glints) {
      const p = this.project(gl.x, gl.z, 0, plane);
      if (!p || p.y < WORLD.horizonY + 6 || p.y > WORLD.height) continue;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.9 + gl.ph));
      ctx.globalAlpha = tw * 0.75;
      ctx.fillRect(p.x, p.y, gl.s * p.scale * 0.5 + 1, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  drawClouds(ctx, plane, time) {
    ctx.fillStyle = 'rgba(255, 226, 196, 0.85)';
    for (const c of this.clouds) {
      const driftX = c.x + Math.sin(time * 0.05 + c.y) * 12;
      const p = this.project(driftX, c.z, c.y, plane);
      if (!p) continue;
      const s = c.s * p.scale * 0.55;
      if (s < 4) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, s, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x - s * 0.45, p.y + s * 0.08, s * 0.6, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x + s * 0.45, p.y + s * 0.08, s * 0.6, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Satu pulau: pantai pasir, rumput, bukit, dan pohon.
  drawIsland(ctx, isl, plane) {
    const p = this.project(isl.x, isl.z, 0, plane);
    if (!p) return;
    const rx = isl.radius * p.scale;
    if (rx < 3 || p.x + rx < -50 || p.x - rx > WORLD.width + 50) return;
    const ry = Math.max(3, rx * 0.30);
    // Pantai.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rumput.
    ctx.fillStyle = PALETTE.grass;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - ry * 0.08, rx * 0.88, ry * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bukit: gundukan yang puncaknya naik sesuai hillH (pusat bukit bisa
    // bergeser dari tengah pulau; lihat hillDx/hillDz di config).
    if (isl.hillH > 0) {
      const hx = isl.x + (isl.hillDx || 0);
      const hz = isl.z + (isl.hillDz || 0);
      const top = this.project(hx, hz, isl.hillH, plane);
      const base = this.project(hx, hz, 0, plane);
      if (top && base) {
        const baseY = base.y - ry * 0.08;
        const hillW = rx * 0.55;
        ctx.fillStyle = PALETTE.hill;
        ctx.beginPath();
        ctx.moveTo(base.x - hillW, baseY);
        ctx.quadraticCurveTo(base.x - hillW * 0.4, top.y + (baseY - top.y) * 0.25, base.x, top.y);
        ctx.quadraticCurveTo(base.x + hillW * 0.4, top.y + (baseY - top.y) * 0.25, base.x + hillW, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.hillTop;
        ctx.beginPath();
        ctx.ellipse(base.x, top.y + (baseY - top.y) * 0.12, hillW * 0.22, ry * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Pohon: titik hijau gelap + batang kecil, hanya bila cukup dekat.
    if (rx > 26) {
      const trees = this.trees.get(isl.id) || [];
      for (const t of trees) {
        const tx = isl.x + t.dx * isl.radius * 0.8;
        const tz = isl.z + t.dz * isl.radius * 0.8;
        const tp = this.project(tx, tz, 0, plane);
        if (!tp) continue;
        const s = Math.max(1.5, 5 * tp.scale * t.s);
        ctx.fillStyle = PALETTE.grassDark;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y - s * 0.7, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Nama pulau bila cukup dekat, tapi tidak saat pulau memenuhi layar.
    if (rx > 90 && rx < 500 && p.fwd < 2600) {
      ctx.fillStyle = 'rgba(253, 246, 227, 0.9)';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isl.name, p.x, p.y - ry - 8);
    }
  }

  drawRunway(ctx, plane) {
    const a = this.projectClamped(RUNWAY.x0, RUNWAY.z0, 2, plane);
    const b = this.projectClamped(RUNWAY.x1, RUNWAY.z1, 2, plane);
    const w = RUNWAY.width;
    const half = w / 2;
    const corners = [
      this.projectClamped(RUNWAY.x0, RUNWAY.z0 - half, 2, plane),
      this.projectClamped(RUNWAY.x1, RUNWAY.z1 - half, 2, plane),
      this.projectClamped(RUNWAY.x1, RUNWAY.z1 + half, 2, plane),
      this.projectClamped(RUNWAY.x0, RUNWAY.z0 + half, 2, plane),
    ];
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fill();
    // Garis tengah putus-putus. Skala garis memakai ujung jauh supaya tidak
    // membengkak saat pesawat tepat di atas ujung dekat landasan.
    const s = Math.min(a.scale, b.scale);
    ctx.strokeStyle = PALETTE.runwayLine;
    ctx.lineWidth = Math.max(1, 2.4 * s);
    ctx.setLineDash([14 * s, 12 * s]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Garis tepi + palang ambang di kedua ujung, supaya terbaca sebagai landasan.
    ctx.strokeStyle = 'rgba(245, 240, 220, 0.85)';
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    ctx.lineTo(corners[1].x, corners[1].y);
    ctx.moveTo(corners[3].x, corners[3].y);
    ctx.lineTo(corners[2].x, corners[2].y);
    ctx.stroke();
    // Label landasan bila dekat, tapi tidak saat pesawat tepat di atasnya.
    if (a.fwd > 300 && a.fwd < 1800) {
      ctx.fillStyle = 'rgba(253, 246, 227, 0.95)';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LANDASAN MERDEKA', (a.x + b.x) / 2, Math.min(a.y, b.y) - 14);
    }
  }

  drawVillageTarget(ctx, plane) {
    const p = this.project(VILLAGE.x, VILLAGE.z, 0, plane);
    if (!p || p.fwd > 3200) return;
    const r = VILLAGE.targetRadius * p.scale;
    if (r < 2) return;
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.95)';
    ctx.lineWidth = Math.max(2, 3 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 201, 60, 0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (r > 14) {
      ctx.fillStyle = 'rgba(253, 246, 227, 0.95)';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DESA KELAPA', p.x, p.y - r * 0.3 - 10);
    }
  }

  // Satu ring emas: lingkaran menghadap kamera, tegak lurus arah terbang.
  drawRing(ctx, ring, plane, state) {
    const p = this.project(ring.x, ring.z, ring.y, plane);
    if (!p || p.fwd > 4000) return;
    const r = ring.r * p.scale;
    if (r < 2.5) return;
    const passed = state === 'done';
    const next = state === 'next';
    const color = passed ? PALETTE.ringDone : next ? PALETTE.ringNext : PALETTE.ringGold;
    // Ring yang sudah dilewati memudar dan hilang saat sangat dekat:
    // pesawat sudah melewatinya, jangan halangi pandangan.
    const alpha = passed ? 0.15 : 1;
    if (passed && p.fwd < 120) return;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.strokeStyle = color;
    if (next) {
      ctx.shadowColor = PALETTE.ringNext;
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Panah penunjuk kecil di atas ring berikutnya.
    if (next && r > 12) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 26);
      ctx.lineTo(p.x - 9, p.y - r - 10);
      ctx.lineTo(p.x + 9, p.y - r - 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Peti yang sedang jatuh: kotak kayu kecil dengan parasut.
  drawCrate(ctx, crate, plane) {
    const p = this.project(crate.x, crate.z, crate.y, plane);
    if (!p) return;
    const s = Math.max(2, 7 * p.scale);
    // Parasut.
    ctx.fillStyle = 'rgba(247, 234, 209, 0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.6, s * 1.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 84, 40, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 1.5, p.y - s * 1.6);
    ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + s * 1.5, p.y - s * 1.6);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    // Kotak.
    ctx.fillStyle = '#a4713b';
    ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
    ctx.strokeStyle = '#6e4a22';
    ctx.strokeRect(p.x - s, p.y - s, s * 2, s * 2);
  }

  // Peti yang sudah mendarat: kotak kecil di tanah.
  drawLandedCrate(ctx, crate, plane) {
    const p = this.project(crate.x, crate.z, 1, plane);
    if (!p) return;
    const s = Math.max(2, 8 * p.scale);
    ctx.fillStyle = '#a4713b';
    ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
    ctx.strokeStyle = '#6e4a22';
    ctx.strokeRect(p.x - s, p.y - s, s * 2, s * 2);
  }

  // Menggambar seluruh dunia dalam urutan jauh-ke-dekat.
  drawWorld(ctx, plane, time, missionView) {
    this.drawSky(ctx, time);
    this.drawSea(ctx, plane, time);
    this.drawClouds(ctx, plane, time);
    const far = ISLANDS.map((isl) => ({
      isl,
      fwd: (isl.x - plane.x) * Math.cos(plane.heading) + (isl.z - plane.z) * Math.sin(plane.heading),
    }))
      .filter((e) => e.fwd > -800)
      .sort((a, b) => b.fwd - a.fwd);
    for (const e of far) this.drawIsland(ctx, e.isl, plane);
    this.drawRunway(ctx, plane);
    this.drawVillageTarget(ctx, plane);
    if (missionView) missionView.drawOverlays(ctx, plane, this);
  }
}
