// Keyboard and mouse: WASD / arrows steer the cartographer cell to cell,
// clicking a corridor pathfinds there, and every HUD button is clickable.
// Held keys are tracked as a stack so the newest direction wins cleanly.

const KEY_DIRS = {
  ArrowUp: 'n', KeyW: 'n',
  ArrowRight: 'e', KeyD: 'e',
  ArrowDown: 's', KeyS: 's',
  ArrowLeft: 'w', KeyA: 'w',
};

export class InputRig {
  constructor(canvas, state, handlers) {
    this.state = state;
    this.handlers = handlers;
    this.held = [];
    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code]) {
        event.preventDefault();
        if (!this.held.includes(event.code)) this.held.push(event.code);
      } else if (event.code === 'KeyF') handlers.onFlareKey();
      else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPauseKey();
      else if (event.code === 'KeyR') handlers.onRestartKey();
      else if (event.code === 'KeyM') handlers.onMuteKey();
      else if (event.code === 'Enter' || event.code === 'Space') handlers.onConfirmKey();
    });
    window.addEventListener('keyup', (event) => {
      this.held = this.held.filter((code) => code !== event.code);
    });
    const toCanvas = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * 1280,
        y: ((event.clientY - rect.top) / rect.height) * 720,
      };
    };
    canvas.addEventListener('pointermove', (event) => {
      const pos = toCanvas(event);
      state.mouse.x = pos.x;
      state.mouse.y = pos.y;
      handlers.onHover(pos);
    });
    canvas.addEventListener('pointerdown', (event) => {
      const pos = toCanvas(event);
      state.mouse.x = pos.x;
      state.mouse.y = pos.y;
      handlers.onClick(pos);
    });
  }

  get direction() {
    const code = this.held[this.held.length - 1];
    return code ? KEY_DIRS[code] : null;
  }
}
