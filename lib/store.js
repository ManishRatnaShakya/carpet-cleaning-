// Small JSON file database. Good for one server instance with a persistent disk.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

let db;
if (fs.existsSync(FILE)) {
  db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const base = seed();
  for (const k of Object.keys(base)) if (db[k] === undefined) db[k] = base[k];
  db.settings = { ...base.settings, ...db.settings };
} else {
  db = seed();
}

// ---------- optional Supabase persistence ----------
// Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to keep the data in Supabase (table app_state, see supabase/schema.sql).
// Without them the local JSON file is used exactly as before.
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const useSupabase = !!(SB_URL && SB_KEY);
const sbHeaders = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
const ROW = 'main';
let loaded = false; // true once init() has read the live row; never push before that, or stale local data would overwrite it

async function sbPush() {
  const r = await fetch(`${SB_URL}/rest/v1/app_state?on_conflict=id`, {
    method: 'POST',
    headers: { ...sbHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: ROW, data: db, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error(`Supabase save failed (${r.status}): ${await r.text()}`);
}

// Call once before the server starts. Loads from Supabase, or uploads the current local data the first time.
async function init() {
  if (!useSupabase) return;
  const r = await fetch(`${SB_URL}/rest/v1/app_state?id=eq.${ROW}&select=data`, { headers: sbHeaders });
  if (!r.ok) throw new Error(`Supabase load failed (${r.status}): ${await r.text()}`);
  const rows = await r.json();
  if (rows.length && rows[0].data) {
    const base = seed();
    const remote = rows[0].data;
    for (const k of Object.keys(base)) if (remote[k] === undefined) remote[k] = base[k];
    remote.settings = { ...base.settings, ...remote.settings };
    db = remote;
    loaded = true;
    console.log('  Data loaded from Supabase');
  } else {
    loaded = true;
    await sbPush();
    console.log('  Supabase was empty: uploaded current data');
  }
}

let timer = null;
let writing = Promise.resolve();
function writeNow() {
  timer = null;
  if (useSupabase) {
    if (!loaded) { console.error('Supabase is configured but its data was never loaded (start with "npm start"), so nothing was saved.'); return writing; }
    writing = writing.then(sbPush).catch((e) => console.error(e.message));
    return writing;
  }
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, FILE);
}
function save() {
  if (!timer) timer = setTimeout(writeNow, 150);
}
async function flush() {
  if (timer) { clearTimeout(timer); await writeNow(); }
  await writing;
}
process.on('SIGTERM', () => flush().finally(() => process.exit(0)));
process.on('SIGINT', () => flush().finally(() => process.exit(0)));

function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const f = path.join(DATA_DIR, 'session-secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}

const newId = () => crypto.randomBytes(6).toString('hex');
const live = (name) => db[name].filter((x) => x.published !== 'no').sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

module.exports = { init, db: () => db, save, flush, secret, newId, live, DATA_DIR };
