import { reactive } from "vue";

// Songs of your own, kept in this browser. A browser that refuses storage
// just doesn't keep them.
const KEY = "john-henry-songs";

const isSong = s =>
  s &&
  Number.isFinite(s.id) &&
  typeof s.name === "string" &&
  typeof s.script === "string";

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list.filter(isSong) : [];
  } catch {
    return [];
  }
}

const songs = reactive({ list: load() });

// What HyperCard let a field or button hold, held to here for a script
export const MAX_SCRIPT = 30000;

// Another tab's save is taken in, keeping this tab's songs the same objects so
// the one open in the editor stays open
window.addEventListener("storage", e => {
  if (e.key !== KEY) return;
  songs.list = load().map(song => {
    const kept = songs.list.find(s => s.id === song.id);
    return kept ? Object.assign(kept, song) : song;
  });
});
let persisted = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(songs.list));
  } catch {
    return;
  }
  // Asks Safari not to clear it after a week away
  if (!persisted && navigator.storage && navigator.storage.persist) {
    navigator.storage.persist();
    persisted = true;
  }
}

export default songs;

export function owns(song) {
  return songs.list.includes(song);
}

// Whether another of your songs has the name, as the Finder compared names,
// ignoring case
export function taken(name, except) {
  const lower = name.toLowerCase();
  return songs.list.some(s => s !== except && s.name.toLowerCase() === lower);
}

// Named as the Finder names a copy: "Spy copy", then "Spy copy 2", within a
// Mac name's 31 characters
export function add(name, script) {
  const named = n => {
    const tail = n > 1 ? ` ${n}` : "";
    return name.slice(0, 31 - tail.length) + tail;
  };
  let n = 1;
  while (taken(named(n))) n++;
  const id = Math.max(0, ...songs.list.map(s => s.id)) + 1;
  const song = { id, name: named(n), script };
  songs.list.push(song);
  save();
  return song;
}

export function update(song, change) {
  Object.assign(song, change);
  save();
}

export function remove(song) {
  songs.list = songs.list.filter(s => s !== song);
  save();
}

// The song of yours the editor last showed, for the next visit to open on;
// any other song leaves that to the stack's default
const LAST = "john-henry-last-song";

export function remember(song) {
  try {
    if (owns(song)) localStorage.setItem(LAST, JSON.stringify({ id: song.id }));
    else localStorage.removeItem(LAST);
  } catch {
    return;
  }
}

export function recall() {
  try {
    const { id } = JSON.parse(localStorage.getItem(LAST)) || {};
    return songs.list.find(s => s.id === id);
  } catch {
    return undefined;
  }
}
