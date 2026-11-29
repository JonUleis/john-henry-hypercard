// The stylesheet sizes the card to the room it has; this rounds that down so
// each Mac pixel (0.1em) covers whole device pixels. Blink and WebKit lay out
// in 1/64 px, so only halves and quarters of a pixel land exactly, and only
// where borders keep their width: Firefox rounds them to whole pixels.
export default function fit(card) {
  card.style.fontSize = "";
  const wanted = parseFloat(getComputedStyle(card).fontSize) / 10;
  const ratio = window.devicePixelRatio;
  const steps =
    Number.isInteger(Math.log2(ratio)) && exactBorder(card, 1 + 1 / ratio)
      ? ratio
      : 1;
  const scale = Math.max(1, Math.floor(wanted * steps + 1e-6) / steps);
  card.style.fontSize = `${scale * 10}px`;
}

function exactBorder(card, width) {
  const probe = document.createElement("div");
  probe.style.borderTop = `${width}px solid`;
  card.append(probe);
  const drawn = parseFloat(getComputedStyle(probe).borderTopWidth);
  probe.remove();
  return drawn === width;
}
