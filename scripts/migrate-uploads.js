// One-off: copy existing local images and booking photos into Supabase Storage.
// Usage: node scripts/migrate-uploads.js   (needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env)
const fs = require('fs');
const path = require('path');
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch {}
const files = require('../lib/files');
const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };

(async () => {
  if (!files.enabled) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
  await files.init();
  const db = require('../lib/store').db();
  const jobs = [
    ['uploads', process.env.UPLOAD_DIR || path.join(__dirname, '..', 'public', 'uploads')],
    ['booking-photos', path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'booking-photos')],
  ];
  const photoType = new Map(db.bookings.flatMap((b) => b.photos.map((p) => [p.file, p.type])));
  for (const [bucket, dir] of jobs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      if (!fs.statSync(full).isFile() || f.startsWith('.')) continue;
      const type = bucket === 'uploads' ? types[path.extname(f).toLowerCase()] : photoType.get(f);
      // put() deletes the local copy after a successful upload, so copy to a temp name first to keep the originals.
      const tmp = full + '.migrating';
      fs.copyFileSync(full, tmp);
      await files.put(bucket, f, tmp, type);
      console.log('uploaded', bucket + '/' + f);
    }
  }
  console.log('Done. Local files are untouched; delete them once you have checked the site.');
})().catch((e) => { console.error(e.message); process.exit(1); });
