// Penerbang Kepulauan — audio.js
// Semua suara disintesis dengan WebAudio di sesi ini: tidak ada berkas suara,
// tidak ada unduhan. Mesin = osilator gergaji + derau, dering = nada sinus,
// tabrakan = ledakan derau, fanfare = arpeggio. AudioContext dibuat hanya
// setelah gestur pertama pengguna (klik), sesuai aturan autoplay browser.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.muted = false;
    this.started = false;
  }

  // Dipanggil dari klik pertama / tombol menu. Aman dipanggil berulang kali.
  ensure() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.started = true;
      this._startEngineHum();
      this._startWind();
    } catch (e) {
      this.ctx = null;
    }
  }

  _startEngineHum() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.2;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
  }

  _startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(ctx.destination);
    src.start();
  }

  // Dipanggil tiap frame saat terbang: throttle 0..1, speed m/detik.
  update(throttle, speed, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const targetEngine = flying ? 0.045 + throttle * 0.075 : 0.0;
    const targetFreq = 52 + throttle * 68 + speed * 0.35;
    this.engineGain.gain.setTargetAtTime(targetEngine, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, t, 0.15);
    const targetWind = flying ? Math.min(0.09, speed * 0.0011) : 0.0;
    this.windGain.gain.setTargetAtTime(targetWind, t, 0.2);
  }

  // Nada pendek (frekuensi, durasi detik, tipe, volume).
  _tone(freq, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  ringChime() {
    this._tone(880, 0.35, 'sine', 0.22);
    this._tone(1318, 0.5, 'sine', 0.16, 0.08);
  }

  dropThunk() {
    this._tone(220, 0.18, 'triangle', 0.2);
  }

  scoreTick() {
    this._tone(660, 0.12, 'sine', 0.14);
  }

  crashSound() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 0.7;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
    this._tone(55, 0.8, 'sine', 0.4);
  }

  winFanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this._tone(f, 0.45, 'triangle', 0.2, i * 0.13));
  }

  clickSound() {
    this._tone(740, 0.07, 'sine', 0.12);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05, t, 0.05);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, t, 0.05);
    }
    return this.muted;
  }
}
