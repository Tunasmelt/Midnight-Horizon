// Where the touch buttons go and what the fingers press. Pure numbers, so every screen size can be tested.
export function layout() { return { boxes: {}, speed: { x: 0, y: 0, w: 0, h: 0 } }; }
export function pressed() { return []; }
export function touchChoice(saved) { return saved?.touch; }
