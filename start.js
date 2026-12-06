// Loads data (from Supabase when configured) before the web server starts.
try { process.loadEnvFile && process.loadEnvFile(); } catch {}
const store = require('./lib/store');
Promise.all([store.init(), require('./lib/files').init()]).then(() => require('./server')).catch((e) => { console.error(e.message); process.exit(1); });
