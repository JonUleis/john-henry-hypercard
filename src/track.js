// Follows the press that started with `e` until it lifts, or until a touch
// screen cancels it; other fingers are left alone
export default function track(e, { move, end }) {
  const mine = handler => event => {
    if (event.pointerId === e.pointerId) handler(event);
  };
  const follow = move && mine(move);
  const stop = mine(event => {
    if (follow) window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    if (end) end(event.type === "pointerup");
  });
  if (follow) window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}
