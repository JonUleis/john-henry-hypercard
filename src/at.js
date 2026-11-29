// Positions on the card are in Mac pixels, a tenth of the card's em
export default function at(x, y) {
  return { left: `${x / 10}em`, top: `${y / 10}em` };
}
