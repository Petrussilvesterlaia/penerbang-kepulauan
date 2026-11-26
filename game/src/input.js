// Penerbang Kepulauan — input.js
// Satu tempat untuk semua masukan: keyboard (terbang + jeda) dan klik mouse
// (tombol-tombol menu). Main.js hanya bertanya ke objek ini; tidak ada
// addEventListener tersebar di berkas lain.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.clickQueue = [];
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onClick = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      this.clickQueue.push({ x, y });
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('click', this._onClick);
  }

  // --- status tombol yang ditahan ---
  get throttleUp() { return this.keys.has('KeyW'); }
  get throttleDown() { return this.keys.has('KeyS'); }
  get pitchUp() { return this.keys.has('ArrowUp'); }
  get pitchDown() { return this.keys.has('ArrowDown'); }
  get turnLeft() { return this.keys.has('ArrowLeft'); }
  get turnRight() { return this.keys.has('ArrowRight'); }

  // Dipanggil sekali per frame oleh main.js untuk tombol sekali-tekan.
  consumePressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  get dropPressed() { return this.consumePressed('Space'); }
  get pausePressed() {
    return this.consumePressed('KeyP') || this.consumePressed('Escape');
  }
  get restartPressed() { return this.consumePressed('KeyR'); }
  get mutePressed() { return this.consumePressed('KeyM'); }

  // Klik mouse yang terjadi sejak frame lalu; main.js mengosongkannya tiap frame.
  takeClicks() {
    const out = this.clickQueue;
    this.clickQueue = [];
    return out;
  }

  // Dipanggil di akhir frame supaya tombol sekali-tekan tidak bocor ke frame berikut.
  endFrame() {
    this.pressed.clear();
  }
}
