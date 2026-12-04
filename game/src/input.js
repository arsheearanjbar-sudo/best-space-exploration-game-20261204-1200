// Starfall Survey — input.js
// Keyboard and mouse state, kept in one place so the game loop never touches
// the DOM directly. Keys are tracked by their code, clicks by canvas pixels.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // The last mouse click, in canvas pixels, or null once consumed.
    click: null,
    mouse: { x: 0, y: 0 },
    // Set by the game when it wants the next click to mean "scan here".
    consumeClick() {
      const c = input.click;
      input.click = null;
      return c;
    },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.mouse.x = input.click.x;
    input.mouse.y = input.click.y;
  });

  return input;
}

export function keyDown(input, ...codes) {
  return codes.some((code) => input.keys.has(code));
}
