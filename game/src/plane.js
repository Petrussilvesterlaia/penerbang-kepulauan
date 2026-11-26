// Penerbang Kepulauan — plane.js
// Pesawat dan fisikanya: throttle, pitch, belok, angin, bahan bakar,
// stall, dan tabrakan. Satu objek Plane menyimpan seluruh keadaan terbang;
// step() memajukannya satu frame, drawPlane() menggambarnya dari
// belakang-atas (chase view) di tengah-bawah layar.

import { WORLD, PLANE, WIND, RUNWAY } from './config.js';

export class PlaneState {
  constructor() {
    this.resetForTakeoff();
  }

  resetForTakeoff() {
    // Berdiri di ujung barat landasan, menghadap timur, siap lepas landas.
    this.x = RUNWAY.x0 + 30;
    this.z = RUNWAY.z0;
    this.alt = 2;
    this.heading = RUNWAY.heading;
    this.speed = 0;
    this.throttle = 0;
    this.pitch = 0;
    this.bank = 0;
    this.fuel = 100;
    this.damage = 0;
    this.verticalSpeed = 0;
    this.onGround = true;
    this.landed = false;
  }

  // Kecepatan target dari throttle (m/detik).
  targetSpeed() {
    return PLANE.minSpeed + (PLANE.maxSpeed - PLANE.minSpeed) * this.throttle;
  }

  // Satu langkah fisika arcade. input: {throttleUp, throttleDown, pitchUp,
  // pitchDown, turnLeft, turnRight}. dt dalam detik. wind: vektor angin saat ini.
  step(input, dt, wind, terrain) {
    // Throttle: W naik, S turun, 0..1.
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + dt * 0.7);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - dt * 0.7);

    // Pitch: panah atas menanjak, panah bawah menukik; kembali datar bila dilepas.
    let pitchTarget = 0;
    if (input.pitchUp) pitchTarget = PLANE.maxPitch;
    if (input.pitchDown) pitchTarget = -PLANE.maxPitch;
    this.pitch += (pitchTarget - this.pitch) * Math.min(1, PLANE.pitchResponse * dt);

    // Belok: laju belok naik bersama kecepatan; bank visual mengikuti.
    const turnInput = (input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0);
    const speedFactor = 0.45 + 0.55 * Math.min(1, this.speed / PLANE.maxSpeed);
    const turnRate = turnInput * PLANE.turnRate * speedFactor;
    this.heading += turnRate * dt;
    const bankTarget = turnInput * 0.55 * speedFactor;
    this.bank += (bankTarget - this.bank) * Math.min(1, 4 * dt);

    // Kecepatan mengejar target throttle; menanjak menguras, menukik menambah.
    // Mesin mati (bahan bakar habis) = tidak ada daya dorong: pesawat meluncur.
    const target = this.fuel <= 0 ? 0 : this.targetSpeed();
    this.speed += (target - this.speed) * Math.min(1, PLANE.speedResponse * dt);
    this.speed -= Math.sin(this.pitch) * 9.8 * dt * 0.55;
    this.speed = Math.max(0, this.speed);

    // Ketinggian: naik dari pitch + kecepatan; stall bila terlalu pelan.
    const prevAlt = this.alt;
    if (this.onGround) {
      if (this.speed > 28 && this.pitch > 0.05) {
        this.onGround = false;
      } else {
        this.alt = 2;
      }
    }
    if (!this.onGround) {
      this.alt += this.speed * Math.sin(this.pitch) * dt;
      if (this.speed < PLANE.stallSpeed) {
        this.alt -= PLANE.stallSink * dt * (1 - this.speed / PLANE.stallSpeed);
      }
      if (this.alt < 0) this.alt = 0;
    }
    this.verticalSpeed = (this.alt - prevAlt) / Math.max(dt, 0.0001);

    // Gerak mendatar: arah hadap + angin.
    const fx = Math.cos(this.heading);
    const fz = Math.sin(this.heading);
    this.x += (fx * this.speed + wind.x) * dt;
    this.z += (fz * this.speed + wind.z) * dt;

    // Bahan bakar menipis dengan throttle; habis = mesin mati (throttle 0).
    const drain = PLANE.fuelDrainIdle + (PLANE.fuelDrainFull - PLANE.fuelDrainIdle) * this.throttle;
    this.fuel = Math.max(0, this.fuel - drain * dt);
    if (this.fuel <= 0) this.throttle = 0;

    // Sentuh tanah: tentukan apakah ini mendarat atau jatuh (dipakai missions.js).
    if (!this.onGround && this.alt <= 0.5) {
      this.onGround = true;
      this.alt = 0;
    }
    return { groundHeight: terrain.groundHeightAt(this.x, this.z) };
  }

  // Apakah pesawat sedang di atas landasan (untuk pendaratan yang sah)?
  overRunway() {
    const rx = RUNWAY.x1 - RUNWAY.x0;
    const rz = RUNWAY.z1 - RUNWAY.z0;
    const len2 = rx * rx + rz * rz;
    const t = Math.max(0, Math.min(1, ((this.x - RUNWAY.x0) * rx + (this.z - RUNWAY.z0) * rz) / len2));
    const cx = RUNWAY.x0 + rx * t;
    const cz = RUNWAY.z0 + rz * t;
    const dist = Math.hypot(this.x - cx, this.z - cz);
    const along = t;
    return { over: dist < RUNWAY.width / 2 + 6, along, dist };
  }

  // Kecepatan dalam km/jam untuk HUD.
  speedKmh() { return Math.round(this.speed * 3.6); }
  // Arah dalam derajat kompas (0 = utara, 90 = timur).
  headingDegrees() {
    const deg = (Math.atan2(Math.sin(this.heading), Math.cos(this.heading)) * 180) / Math.PI;
    return Math.round((90 - deg + 360) % 360);
  }
}

// Menggambar pesawat prop kecil dari belakang-atas: badan, sayap, ekor,
// dan baling-baling yang berputar. cx, cy = posisi layar; bank = miring.
export function drawPlane(ctx, plane, time, propSpin) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height * 0.74;
  const scale = 1 + Math.max(0, Math.min(0.25, (plane.alt - 100) * 0.0004));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank);
  ctx.scale(scale, scale);
  const s = 1;

  // Bayangan di bawah pesawat saat dekat tanah (membantu menilai ketinggian).
  if (plane.alt < 120) {
    const sh = 1 - plane.alt / 120;
    ctx.save();
    ctx.globalAlpha = 0.22 * sh;
    ctx.fillStyle = '#06283a';
    ctx.beginPath();
    ctx.ellipse(0, 118 - plane.alt * 0.35, 66 * sh + 18, 12 * sh + 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Baling-baling: cakram tembus pandang di ujung depan (atas layar).
  ctx.save();
  ctx.globalAlpha = 0.30;
  ctx.fillStyle = '#dfe6ee';
  ctx.beginPath();
  ctx.ellipse(0, -72, 46, 10 + 6 * Math.abs(Math.sin(propSpin)), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#2c2f38';
  ctx.fillRect(-3, -84, 6, 26);

  // Sayap utama.
  ctx.fillStyle = '#c0392b';
  roundRect(ctx, -92 * s, -34, 184 * s, 26, 10);
  ctx.fill();
  ctx.fillStyle = '#f7ead1';
  roundRect(ctx, -92 * s, -30, 184 * s, 8, 4);
  ctx.fill();

  // Badan: meruncing ke depan (atas), melebar ke ekor (bawah).
  ctx.fillStyle = '#f7ead1';
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(20, -40, 17, 10);
  ctx.quadraticCurveTo(15, 52, 9, 66);
  ctx.lineTo(-9, 66);
  ctx.quadraticCurveTo(-15, 52, -17, 10);
  ctx.quadraticCurveTo(-20, -40, 0, -78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Garis merah di badan.
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-14, -8, 28, 7);

  // Kokpit: kaca gelap di tengah badan.
  ctx.fillStyle = '#22384a';
  ctx.beginPath();
  ctx.ellipse(0, -34, 10, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 225, 245, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-3, -40, 4, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Ekor horizontal + sirip vertikal.
  ctx.fillStyle = '#c0392b';
  roundRect(ctx, -44, 46, 88, 14, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.lineTo(9, 74);
  ctx.lineTo(-9, 74);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
