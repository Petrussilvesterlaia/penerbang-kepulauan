// Penerbang Kepulauan — missions.js
// Aturan tiap misi: apa yang dihitung menang, kalah, dan skornya.
// - Ring Run: lewati 8 ring emas berurutan; tiap ring +100 dan bonus waktu.
// - Island Landing: sentuh landasan pelan, lurus, dan cukup lambat.
// - Supply Drop: jatuhkan 3 peti (SPASI) sedekat mungkin ke lingkaran desa.
// Modul ini juga memutuskan tabrakan (bukit / laut / tanah) dan bahan bakar
// habis, lalu melaporkan kejadiannya ke main.js lewat nilai kembalian step().

import { RINGS, VILLAGE, RUNWAY, SCORE, MISSIONS } from './config.js';
import { Terrain } from './terrain.js';

export class MissionManager {
  constructor(terrain) {
    this.terrain = terrain;
    this.mission = MISSIONS[0];
    this.reset();
  }

  reset() {
    this.ringIndex = 0;
    this.ringsPassed = 0;
    this.cratesLeft = VILLAGE.crates;
    this.cratesFalling = [];
    this.cratesLanded = [];
    this.dropScores = [];
    this.events = [];
    this.landingEvaluated = false;
  }

  setMission(id) {
    this.mission = MISSIONS.find((m) => m.id === id) || MISSIONS[0];
    this.reset();
  }

  // Posisi awal tiap misi: lepas landas dari Pulau Merdeka, kecuali Landing
  // yang mulai di udara pada pendekatan akhir.
  startPose() {
    if (this.mission.id === 'landing') {
      return { x: RUNWAY.x0 - 900, z: RUNWAY.z0 + 40, alt: 85, heading: 0, speed: 52, throttle: 0.45, onGround: false };
    }
    return { x: RUNWAY.x0 + 30, z: RUNWAY.z0, alt: 2, heading: 0, speed: 0, throttle: 0, onGround: true };
  }

  // Dipanggil tiap frame saat terbang. Kembalikan {event} bila terjadi sesuatu:
  // 'ring', 'landed', 'crash', 'outoffuel', 'won', atau null.
  step(game, dt) {
    const p = game.plane;
    this._ageEvents(dt);

    // --- Tabrakan dengan bukit ---
    const ground = this.terrain.groundHeightAt(p.x, p.z);
    if (!p.onGround && p.alt < ground + 2 && ground > 3) {
      return { event: 'crash', reason: `Pesawat menabrak bukit setinggi ${Math.round(ground)} m.` };
    }

    // --- Menyentuh tanah / air ---
    if (p.onGround && p.alt <= 0.5 && !this.landingEvaluated) {
      return this._handleTouchdown(game);
    }

    // --- Bahan bakar habis di udara: meluncur sampai menyentuh sesuatu ---
    if (p.fuel <= 0 && !p.onGround && p.alt < 1) {
      return { event: 'crash', reason: 'Bahan bakar habis — pesawat meluncur dan jatuh.' };
    }

    // --- Logika per misi ---
    if (this.mission.id === 'rings') {
      const ring = RINGS[this.ringIndex];
      if (ring) {
        const d = Math.hypot(p.x - ring.x, p.z - ring.z);
        const dy = Math.abs(p.alt - ring.y);
        if (d < ring.r * 1.15 && dy < ring.r * 1.15) {
          this.ringIndex++;
          this.ringsPassed++;
          const bonus = Math.max(0, Math.round((90 - game.elapsed) * SCORE.ringTimeBonusPerSecond / 10));
          const gained = SCORE.ring + bonus;
          game.score += gained;
          game.sound.ringChime();
          if (this.ringIndex >= RINGS.length) {
            return { event: 'won', reason: `Semua 8 ring dilewati dalam ${game.elapsed.toFixed(0)} detik!` };
          }
          game.showBanner(`RING ${this.ringsPassed}/8  +${gained}`, '#7ee787');
          return { event: 'ring' };
        }
      }
    }

    if (this.mission.id === 'drop') {
      for (const c of this.cratesFalling) {
        c.y -= c.vy * dt;
        c.vy += 9.8 * dt * 0.6;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        if (c.y <= 1) {
          c.y = 1;
          c.landed = true;
          this.cratesLanded.push(c);
          const d = Math.hypot(c.x - VILLAGE.x, c.z - VILLAGE.z);
          let gained = 0;
          let label = '';
          if (d <= VILLAGE.targetRadius * 0.5) { gained = SCORE.dropBullseye; label = 'TEPAT SASARAN!'; }
          else if (d <= VILLAGE.targetRadius) { gained = SCORE.dropNear; label = 'Mendarat di desa.'; }
          else if (d <= VILLAGE.targetRadius * 2) { gained = SCORE.dropFar; label = 'Mendarat di dekat desa.'; }
          else { gained = 0; label = 'Peti jatuh jauh dari desa.'; }
          game.score += gained;
          this.dropScores.push({ d: Math.round(d), gained });
          game.sound.scoreTick();
          game.showBanner(gained > 0 ? `${label} +${gained}` : label, gained > 0 ? '#7ee787' : '#ffcf5c');
          if (this.cratesLanded.length >= VILLAGE.crates) {
            const total = this.dropScores.reduce((a, s) => a + s.gained, 0);
            const best = Math.min(...this.dropScores.map((s) => s.d));
            return {
              event: 'won',
              reason: `Semua ${VILLAGE.crates} peti dijatuhkan. Jarak terdekat ${best} m dari tengah desa, bonus peti ${total} poin.`,
            };
          }
          return { event: 'drop-landed' };
        }
      }
    }
    return null;
  }

  // SPASI ditekan: jatuhkan satu peti dari pesawat (hanya misi Supply Drop).
  dropCrate(game) {
    if (this.mission.id !== 'drop') return false;
    if (this.cratesLeft <= 0) return false;
    const p = game.plane;
    if (p.onGround || p.alt < 25) {
      game.showBanner('Terbang lebih tinggi dulu untuk menjatuhkan peti.', '#ffcf5c');
      return false;
    }
    this.cratesLeft--;
    this.cratesFalling.push({
      x: p.x, z: p.z, y: p.alt - 4,
      vx: Math.cos(p.heading) * p.speed * 0.55,
      vz: Math.sin(p.heading) * p.speed * 0.55,
      vy: 0, landed: false,
    });
    game.sound.dropThunk();
    game.showBanner(`Peti dijatuhkan! Sisa ${this.cratesLeft}.`, '#fdf6e3');
    return true;
  }

  _handleTouchdown(game) {
    const p = game.plane;
    this.landingEvaluated = true;
    const rw = p.overRunway();
    const island = this.terrain.islandAt(p.x, p.z);
    const verticalSpeed = Math.abs(p.verticalSpeed);

    // Mendarat di luar landasan = jatuh (kecuali misi lain yang sekadar singgah:
    // tetap dihitung jatuh karena daratan bukan landasan).
    if (!rw.over) {
      const where = island ? `di daratan ${island.name}` : 'di laut';
      return { event: 'crash', reason: `Pesawat mendarat ${where}, bukan di landasan.` };
    }
    // Terlalu cepat turun = benturan keras.
    if (verticalSpeed > 9) {
      return { event: 'crash', reason: `Pendaratan terlalu keras (turun ${verticalSpeed.toFixed(1)} m/detik).` };
    }
    // Terlalu cepat melaju = keluar landasan.
    if (p.speed > 46) {
      return { event: 'crash', reason: `Terlalu cepat saat menyentuh landasan (${Math.round(p.speed * 3.6)} km/jam).` };
    }
    // Mendarat dengan selamat: isi bahan bakar, beri skor bila ini misinya.
    p.landed = true;
    if (p.fuel < 100) {
      p.fuel = 100;
      game.showBanner('Mendarat! Bahan bakar terisi penuh.', '#7ee787');
    }
    if (this.mission.id === 'landing') {
      const soft = verticalSpeed < 4 && p.speed < 34;
      const gained = SCORE.landing + (soft ? SCORE.landingSoftBonus : 0);
      game.score += gained;
      return {
        event: 'won',
        reason: soft
          ? `Pendaratan mulus di landasan Merdeka! Bonus pendaratan halus +${SCORE.landingSoftBonus}.`
          : 'Pendaratan berhasil di landasan Merdeka.',
      };
    }
    // Misi lain: boleh lanjut terbang lagi (lepas landas ulang).
    this.landingEvaluated = false;
    p.onGround = true;
    return { event: 'landed' };
  }

  _ageEvents(dt) {
    for (const e of this.events) e.age += dt;
    this.events = this.events.filter((e) => e.age < 30);
  }

  // Data untuk digambar terrain.js: ring berikutnya, peti jatuh, peti mendarat.
  drawOverlays(ctx, plane, terrain) {
    if (this.mission.id === 'rings') {
      RINGS.forEach((ring, i) => {
        const state = i < this.ringIndex ? 'done' : i === this.ringIndex ? 'next' : 'todo';
        terrain.drawRing(ctx, ring, plane, state);
      });
    }
    for (const c of this.cratesFalling) {
      if (!c.landed) terrain.drawCrate(ctx, c, plane);
    }
    for (const c of this.cratesLanded) terrain.drawLandedCrate(ctx, c, plane);
  }

  // Teks progres untuk HUD misi.
  progressText() {
    if (this.mission.id === 'rings') return `Ring ${this.ringsPassed}/8`;
    if (this.mission.id === 'landing') return 'Menuju landasan';
    if (this.mission.id === 'drop') return `Peti: ${this.cratesLeft} tersisa, ${this.cratesLanded.length} mendarat`;
    return '';
  }
}
