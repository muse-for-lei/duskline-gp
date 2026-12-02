// Keyboard (arrows / WASD) and on-screen touch buttons. The buttons are drawn
// by render.js; this file only tracks which controls are held, and reports
// single-press actions (start, restart, pause, mute) to main.js.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    // Touch buttons: filled in by render.js each frame (canvas coordinates).
    this.buttons = []; // {id, x, y, w, h}
    this.pressed = new Set(); // one-shot actions consumed by main.js
    this._keys = new Set();
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this._keys.add(e.key.toLowerCase());
      this._syncKeys();
      if (e.key === 'Enter' || e.key === ' ') this.pressed.add('start');
      if (e.key.toLowerCase() === 'r') this.pressed.add('restart');
      if (e.key.toLowerCase() === 'p' || e.key === 'Escape') this.pressed.add('pause');
      if (e.key.toLowerCase() === 'm') this.pressed.add('mute');
    });
    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.key.toLowerCase());
      this._syncKeys();
    });
    const setPointer = (e, on) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      for (const b of this.buttons) {
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          if (b.id === 'gas') this.up = on;
          if (b.id === 'brake') this.down = on;
          if (b.id === 'left') this.left = on;
          if (b.id === 'right') this.right = on;
          if (b.id === 'start' && on) this.pressed.add('start');
          if (b.id === 'again' && on) this.pressed.add('restart');
          return true;
        }
      }
      return false;
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!setPointer(e, true)) this.pressed.add('start');
    });
    this.canvas.addEventListener('pointerup', (e) => setPointer(e, false));
    this.canvas.addEventListener('pointercancel', (e) => setPointer(e, false));
    this.canvas.addEventListener('pointerleave', () => {
      this.up = this._keys.has('arrowup') || this._keys.has('w');
      this.down = this._keys.has('arrowdown') || this._keys.has('s');
      this.left = this._keys.has('arrowleft') || this._keys.has('a');
      this.right = this._keys.has('arrowright') || this._keys.has('d');
    });
  }

  _syncKeys() {
    const k = this._keys;
    this.up = k.has('arrowup') || k.has('w');
    this.down = k.has('arrowdown') || k.has('s');
    this.left = k.has('arrowleft') || k.has('a');
    this.right = k.has('arrowright') || k.has('d');
  }

  // Steering -1..1, throttle 0/1, brake 0/1.
  get steer() {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  take(action) {
    if (this.pressed.has(action)) {
      this.pressed.delete(action);
      return true;
    }
    return false;
  }

  clearPresses() {
    this.pressed.clear();
  }
}
