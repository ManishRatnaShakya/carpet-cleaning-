// File storage. Uses Supabase Storage when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set, otherwise the local disk.
//   bucket "uploads"          public images from the admin (served through /uploads/<name>)
//   bucket "booking-photos"   private customer photos (only served through booking links or the admin)
const fs = require('fs');
const { Readable } = require('stream');

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const enabled = !!(URL_ && KEY);
const auth = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const obj = (bucket, name) => `${URL_}/storage/v1/object/${bucket}/${encodeURIComponent(name)}`;

async function init() {
  if (!enabled) return;
  for (const [id, pub] of [['uploads', true], ['booking-photos', false]]) {
    const r = await fetch(`${URL_}/storage/v1/bucket`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: id, public: pub }) });
    if (!r.ok && r.status !== 409 && !/already exists/i.test(await r.text())) throw new Error(`Supabase Storage: could not create bucket "${id}" (${r.status})`);
  }
}

// Upload a local temp file, then delete it. No-op when Supabase is off (the file stays on disk).
async function put(bucket, name, localPath, contentType) {
  if (!enabled) return;
  const r = await fetch(obj(bucket, name), { method: 'POST', headers: { ...auth, 'Content-Type': contentType || 'application/octet-stream', 'x-upsert': 'true' }, body: await fs.promises.readFile(localPath) });
  if (!r.ok) throw new Error(`Supabase Storage upload failed (${r.status}): ${await r.text()}`);
  fs.unlink(localPath, () => {});
}

function remove(bucket, name) {
  if (!enabled) return Promise.resolve();
  return fetch(obj(bucket, name), { method: 'DELETE', headers: auth }).catch(() => {});
}

// Stream a stored file to an Express response. Returns false when the file is missing.
async function send(bucket, name, res) {
  const r = await fetch(obj(bucket, name), { headers: auth });
  if (!r.ok) return false;
  res.set('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
  const len = r.headers.get('content-length'); if (len) res.set('Content-Length', len);
  Readable.fromWeb(r.body).pipe(res);
  return true;
}

module.exports = { enabled, init, put, remove, send };
