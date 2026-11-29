// Centering leaves half pixels that blur bitmap text. Whole CSS pixels, as Safari
// snaps text to them; offsets, as transforms round apart across browsers. The
// opposite insets move a centered dialog as well.
export default function snap(el) {
  Object.assign(el.style, { top: "", right: "", bottom: "", left: "" });
  const { x, y } = el.getBoundingClientRect();
  const ratio = window.devicePixelRatio;
  const step = Number.isInteger(ratio) ? 1 : 1 / ratio;
  const nudge = v => Math.round(v / step) * step - v;
  const dx = nudge(x);
  const dy = nudge(y);
  Object.assign(el.style, {
    top: `${dy}px`,
    bottom: `${-dy}px`,
    left: `${dx}px`,
    right: `${-dx}px`
  });
}
