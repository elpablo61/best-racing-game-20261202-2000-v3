// Copper Canyon Grand Prix — input.js
// One job: keyboard + mouse state, shared by the menu and the race.

'use strict';

const Input = {
  keys: {},
  mouseX: 0, mouseY: 0, clicked: false, clickX: 0, clickY: 0,

  init(canvas) {
    window.addEventListener('keydown', (e) => {
      // Keep arrows/space from scrolling the page while racing.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.keys[e.key.toLowerCase()] = true;
      this.keys[e.key] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
      this.keys[e.key] = false;
    });
    window.addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (VIEW_W / r.width);
      this.mouseY = (e.clientY - r.top) * (VIEW_H / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clickX = (e.clientX - r.left) * (VIEW_W / r.width);
      this.clickY = (e.clientY - r.top) * (VIEW_H / r.height);
      this.clicked = true;
      AudioEngine.ensure();
    });
  },

  down(...names) { return names.some((n) => !!this.keys[n]); },

  // Driving control for this frame: arrows or WASD, space = handbrake,
  // shift = nitro, with a little help for keyboard-only players.
  driveControl() {
    return {
      throttle: this.down('arrowup', 'w') ? 1 : 0,
      brake: this.down('arrowdown', 's') ? 1 : 0,
      steer: (this.down('arrowleft', 'a') ? -1 : 0) + (this.down('arrowright', 'd') ? 1 : 0),
      handbrake: this.down(' '),
      nitro: this.down('shift'),
    };
  },

  // True once after a click; consumed by the menu code.
  takeClick() {
    if (!this.clicked) return null;
    this.clicked = false;
    return { x: this.clickX, y: this.clickY };
  },

  // True once after a key press; consumed by menu shortcuts.
  takeKey(name) {
    const k = name.toLowerCase();
    if (this.keys[k] || this.keys[name]) {
      this.keys[k] = false; this.keys[name] = false;
      return true;
    }
    return false;
  },
};
