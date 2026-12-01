// Positions on the card are in Mac pixels, a tenth of the card's em
export function at(x, y) {
  return { left: `${x / 10}em`, top: `${y / 10}em` };
}

// A rectangle in Mac pixels, as art.json gives one
export function box({ x, y, width, height }) {
  return { ...at(x, y), width: `${width / 10}em`, height: `${height / 10}em` };
}

// One Mac pixel, in CSS pixels
export function unit(el) {
  return parseFloat(getComputedStyle(el).fontSize) / 10;
}

// Where the bounds cross, the low one wins
export function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}
