// Shared songs: POST /api/songs stores one and returns its link's id with a
// key; GET /api/songs/:id reads it; PUT /api/songs/:id with the key changes it,
// and DELETE with the key takes it down.
// Files come straight from the assets; every path without a dot runs here.

// Base58: no 0, O, I or l to misread in a link
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ID = /^[1-9A-HJ-NP-Za-km-z]{7}$/;
// A Mac name's 31 characters, and what HyperCard let a field or button hold
const MAX_NAME = 31;
const MAX_SCRIPT = 30000;
// Each character can take six bytes as a JSON escape
const MAX_BODY = 6 * (MAX_NAME + MAX_SCRIPT) + 1024;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers }
  });

function random(length, alphabet) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
}

async function hash(key) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key)
  );
  return Array.from(new Uint8Array(digest), b =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

// The song a request carries, or the reason it can't be stored
async function readSong(request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY) {
    return { error: "Too large", status: 413 };
  }
  const text = await request.text();
  if (text.length > MAX_BODY) return { error: "Too large", status: 413 };
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return { error: "Not JSON", status: 400 };
  }
  if (!body || typeof body !== "object") {
    return { error: "Not a song", status: 400 };
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const { script, key } = body;
  if (!name || name.length > MAX_NAME || typeof script !== "string") {
    return { error: "A song needs a name and a script", status: 400 };
  }
  if (script.length > MAX_SCRIPT) return { error: "Too long", status: 413 };
  return { name, script, key };
}

async function limited(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const { success } = await env.WRITES.limit({ key: ip });
  return !success;
}

async function create(request, env) {
  const song = await readSong(request);
  if (song.error) return json({ error: song.error }, song.status);
  if (await limited(request, env)) return json({ error: "Slow down" }, 429);
  const key = random(32, ALPHABET);
  const keyHash = await hash(key);
  // A clash among 58^7 ids is rare; a few tries settle it
  for (let tries = 0; tries < 5; tries++) {
    const id = random(7, ALPHABET);
    try {
      await env.DB.prepare(
        "INSERT INTO songs (id, name, script, key_hash) VALUES (?, ?, ?, ?)"
      )
        .bind(id, song.name, song.script, keyHash)
        .run();
      return json({ id, key }, 201);
    } catch (e) {
      if (!/UNIQUE/.test(String(e))) throw e;
    }
  }
  return json({ error: "Try again" }, 503);
}

async function read(env, id) {
  const song = await env.DB.prepare(
    "SELECT id, name, script, updated FROM songs WHERE id = ?"
  )
    .bind(id)
    .first();
  if (!song) return json({ error: "No such song" }, 404);
  // Its author can change it at any time
  return json(song, 200, { "cache-control": "no-cache" });
}

async function change(request, env, id) {
  const song = await readSong(request);
  if (song.error) return json({ error: song.error }, song.status);
  if (await limited(request, env)) return json({ error: "Slow down" }, 429);
  if (typeof song.key !== "string") return json({ error: "No key" }, 403);
  const { meta } = await env.DB.prepare(
    "UPDATE songs SET name = ?, script = ?, updated = datetime('now') WHERE id = ? AND key_hash = ?"
  )
    .bind(song.name, song.script, id, await hash(song.key))
    .run();
  if (!meta.changes) return json({ error: "Not yours to change" }, 403);
  return json({ id });
}

async function remove(request, env, id) {
  let key;
  try {
    ({ key } = JSON.parse(await request.text()));
  } catch {
    return json({ error: "Not JSON" }, 400);
  }
  if (typeof key !== "string") return json({ error: "No key" }, 403);
  const { meta } = await env.DB.prepare(
    "DELETE FROM songs WHERE id = ? AND key_hash = ?"
  )
    .bind(id, await hash(key))
    .run();
  if (!meta.changes) return json({ error: "Not yours to delete" }, 403);
  return new Response(null, { status: 204 });
}

// A song's link unfurls with its name, so a post shows what was shared
async function songPage(url, env, id) {
  const [page, song] = await Promise.all([
    env.ASSETS.fetch(new URL("/", url)),
    // Without the database the page still opens, and says what went wrong
    env.DB.prepare("SELECT name FROM songs WHERE id = ?")
      .bind(id)
      .first()
      .catch(() => null)
  ]);
  if (!song) return page;
  const title = `“${song.name}” - John Henry HyperCard Sampler`;
  const description =
    "A custom song written in the HyperCard Script Editor using TMBG samples.";
  const set = value => ({ element: e => e.setAttribute("content", value) });
  const response = new HTMLRewriter()
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:url"]', set(`${url.origin}/${id}`))
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:description"]', set(description))
    .transform(page);
  // Its author can rename it at any time
  response.headers.set("cache-control", "no-cache");
  return response;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const link = pathname.slice(1);
    if (ID.test(link)) return songPage(url, env, link);
    const match = pathname.match(/^\/api\/songs(?:\/([^/]+))?$/);
    if (!match) {
      return pathname.startsWith("/api/")
        ? json({ error: "Not found" }, 404)
        : env.ASSETS.fetch(request);
    }
    const [, id] = match;
    if (id !== undefined && !ID.test(id)) {
      return json({ error: "No such song" }, 404);
    }
    if (request.method === "GET" && id) return read(env, id);
    if (request.method === "POST" && !id) return create(request, env);
    if (request.method === "PUT" && id) return change(request, env, id);
    if (request.method === "DELETE" && id) return remove(request, env, id);
    return json({ error: "Not allowed" }, 405, {
      allow: id ? "GET, PUT, DELETE" : "POST"
    });
  }
};
