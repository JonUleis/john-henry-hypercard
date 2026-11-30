import { update } from "./songs";

// A shared song's path: the seven base58 characters the worker names it by
export const SHARED = /^[1-9A-HJ-NP-Za-km-z]{7}$/;

// One of the stack's songs by name: "O, Do Not Forsake Me" is
// o-do-not-forsake-me
export const slug = name =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function send(url, method, body) {
  const response = await fetch(url, { method, body: JSON.stringify(body) });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, ...json };
}

// Shares a song of yours, or brings the shared copy up to date so its link
// stays the same, and gives the link's path. A copy the worker no longer
// has is shared afresh. A second press while the first is on its way waits
// for it rather than sharing another copy.
const pending = new WeakMap();

export function share(song) {
  if (!pending.has(song)) {
    pending.set(song, store(song).finally(() => pending.delete(song)));
  }
  return pending.get(song);
}

async function store(song) {
  const { name, script, shared } = song;
  if (shared) {
    const changed = await send(`/api/songs/${shared.id}`, "PUT", {
      name,
      script,
      key: shared.key
    });
    if (changed.ok) return shared.id;
    if (changed.status !== 403) throw new Error(changed.error);
  }
  const made = await send("/api/songs", "POST", { name, script });
  if (!made.ok) throw new Error(made.error);
  update(song, { shared: { id: made.id, key: made.key } });
  return made.id;
}

// A song of yours, deleted, takes its shared copy with it; offline, the
// copy stays
export function unshare({ shared }) {
  if (!shared) return;
  fetch(`/api/songs/${shared.id}`, {
    method: "DELETE",
    body: JSON.stringify({ key: shared.key })
  }).catch(() => {});
}

// Someone's shared song, read only, as the stack's own are
export async function open(id) {
  const response = await fetch(`/api/songs/${id}`);
  if (!response.ok) throw new Error(response.statusText);
  const { name, script } = await response.json();
  return { name, script, shared: { id } };
}

export function download({ name, script }) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([script], { type: "text/plain" }));
  a.download = `${name.replace(/[/\\:*?"<>|]/g, "-")}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href));
}
