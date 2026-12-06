const path = require('path');
const fs = require('fs');
// Local settings: a .env file beside this one, if present. Hosts like Render set these in their dashboard instead.
if (process.loadEnvFile && fs.existsSync(path.join(__dirname, '.env'))) process.loadEnvFile(path.join(__dirname, '.env'));
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieSession = require('cookie-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const store = require('./lib/store');
const seo = require('./lib/seo');
const collections = require('./lib/collections');
const google = require('./lib/google');
const files = require('./lib/files');
const mailer = require('./lib/mailer');

const app = express();
const PORT = process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === 'production';
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

// ---------- first-run admin account ----------
(function ensureAdmin() {
  const db = store.db();
  if (db.admin) {
    if (!db.admin.sv) db.admin.sv = 1;
    if (!db.admin.googleEmails) db.admin.googleEmails = (process.env.ADMIN_GOOGLE_EMAILS || db.admin.email).split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (!db.admin.log) db.admin.log = [];
    return store.save();
  }
  const email = process.env.ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  db.admin = { email, hash: bcrypt.hashSync(password, 12), sv: 1, log: [], googleEmails: (process.env.ADMIN_GOOGLE_EMAILS || email).split(',').map((e) => e.trim().toLowerCase()).filter(Boolean) };
  store.save();
  console.log('\n  Admin account created');
  console.log('  Email:    ' + email);
  console.log('  Password: ' + (process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : password));
  console.log('  Sign in at /admin and change it under Account.\n');
})();

// ---------- middleware ----------
app.use((req, res, next) => { res.locals.nonce = crypto.randomBytes(16).toString('base64'); next(); });
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", (req, res) => `'nonce-${res.locals.nonce}'`, 'https://www.googletagmanager.com'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://www.google-analytics.com', 'https://www.googletagmanager.com'],
      connectSrc: ["'self'", 'https://*.google-analytics.com', 'https://*.googletagmanager.com'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
// one URL per page: /services/ -> /services (keeps the query string)
app.use((req, res, next) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path.length > 1 && req.path.endsWith('/') && !req.path.startsWith('/admin')) {
    const q = req.originalUrl.slice(req.path.length);
    return res.redirect(301, req.path.replace(/\/+$/, '') + q);
  }
  next();
});
app.use('/fonts', express.static(path.join(__dirname, 'public', 'fonts'), { maxAge: '365d', immutable: true }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d' }));
if (files.enabled) app.get('/uploads/:name', async (req, res, next) => { // images live in Supabase Storage
  try {
    res.set('Cache-Control', 'public, max-age=2592000').set('X-Content-Type-Options', 'nosniff');
    if (!(await files.send('uploads', req.params.name, res))) { res.removeHeader('Cache-Control'); next(); }
  } catch (e) { next(e); }
});
app.use(express.static(path.join(__dirname, 'public'), { maxAge: PROD ? '7d' : 0 }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(cookieSession({ name: PROD ? '__Host-sess' : 'sess', keys: [store.secret()], maxAge: 1000 * 60 * 60 * 12, sameSite: 'lax', httpOnly: true, secure: PROD }));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, Date.now().toString(36) + crypto.randomBytes(4).toString('hex') + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: 6 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|avif)$/.test(file.mimetype) && /\.(jpe?g|png|webp|avif)$/i.test(file.originalname))
});

// tiny in-memory rate limiter
const hits = new Map();
function limit(key, max, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > max;
}
setInterval(() => hits.clear(), 1000 * 60 * 60).unref();

// ---------- helpers ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (v) => String(v || '').toLowerCase().trim().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const baseUrl = (req) => (store.db().settings.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const telHref = (p) => 'tel:' + String(p || '').replace(/[^0-9+]/g, '');
const today = () => new Date().toISOString().slice(0, 10);
// add the business name to a search title only while it still fits in Google's ~60 characters
const withBrand = (title, s) => ((title + ' | ' + s.businessName).length <= 62 ? title + ' | ' + s.businessName : title);
const clip = (v, n) => String(v || '').trim().slice(0, n);

function render(req, res, view, data = {}) {
  const db = store.db();
  const base = baseUrl(req);
  const meta = data.meta || {};
  meta.canonical = base + (meta.path || req.path);
  meta.title = meta.title || db.settings.seoTitle;
  meta.description = meta.description || db.settings.seoDescription;
  meta.schema = meta.schema || [];
  res.render(view, {
    s: db.settings, base, meta, telHref, lines: seo.lines, path: req.path,
    navServices: store.live('services'), navAreas: store.live('areas'),
    year: new Date().getFullYear(), ...data
  });
  track(req, res);
}

function track(req, res) {
  if (res.statusCode >= 400 || req.path === '/thank-you' || req.path.indexOf('/booking/') === 0) return;
  if (/bot|crawl|spider|slurp|preview|monitor|headless/i.test(req.get('user-agent') || '')) return;
  const db = store.db();
  const d = today();
  db.views[d] = db.views[d] || {};
  db.views[d][req.path] = (db.views[d][req.path] || 0) + 1;
  const days = Object.keys(db.views).sort();
  while (days.length > 120) delete db.views[days.shift()];
  store.save();
}

// ---------- public pages ----------
app.get('/', (req, res) => {
  const db = store.db(), s = db.settings, base = baseUrl(req);
  const services = store.live('services'), areas = store.live('areas'), faqs = store.live('faqs');
  render(req, res, 'home', {
    services, areas, faqs,
    work: store.live('portfolio').slice(0, 3),
    reviews: store.live('testimonials'),
    clients: store.live('clients'),
    meta: { title: s.seoTitle, schema: [seo.website(s, base), seo.business(s, base, areas, services), faqs.length && seo.faq(faqs)].filter(Boolean) }
  });
});

app.get('/services', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'services', {
    services: store.live('services'),
    meta: { title: withBrand(`Carpet Cleaning Services ${s.suburb}`, s), description: `Steam and dry carpet cleaning, end of lease, stain removal, rugs, upholstery and tile cleaning across ${s.suburb}. Fixed quotes from ${s.businessName}.`, schema: [seo.crumbs(base, [['Home', '/'], ['Services', '/services']])] }
  });
});

app.get('/services/:slug', (req, res, next) => {
  const s = store.db().settings, base = baseUrl(req);
  const x = store.live('services').find((v) => v.slug === req.params.slug);
  if (!x) return next();
  render(req, res, 'service', {
    x, others: store.live('services').filter((v) => v.id !== x.id), areas: store.live('areas'),
    work: store.live('portfolio').filter((p) => p.service === x.name).slice(0, 2),
    meta: { title: withBrand(x.metaTitle || `${x.name} ${s.suburb}`, s), description: x.metaDescription || x.short, schema: [seo.service(s, base, x), seo.crumbs(base, [['Home', '/'], ['Services', '/services'], [x.name, '/services/' + x.slug]])] }
  });
});

app.get('/areas', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'areas', {
    areas: store.live('areas'),
    meta: { title: withBrand(`Suburbs We Clean Across ${s.suburb}`, s), description: `${s.businessName} cleans carpets across the ${s.suburb} metro area. Find your suburb and get a fixed quote.`, schema: [seo.crumbs(base, [['Home', '/'], ['Service areas', '/areas']])] }
  });
});

app.get('/carpet-cleaning-:slug', (req, res, next) => {
  const s = store.db().settings, base = baseUrl(req);
  const a = store.live('areas').find((v) => v.slug === req.params.slug);
  if (!a) return next();
  const services = store.live('services');
  render(req, res, 'area', {
    a, services, faqs: store.live('faqs').slice(0, 4),
    work: store.live('portfolio').filter((p) => p.suburb === a.name).slice(0, 2),
    nearby: store.live('areas').filter((v) => v.id !== a.id).slice(0, 8),
    meta: { title: withBrand(`Carpet Cleaning ${a.name} ${a.postcode || ''}`.replace(/\s+/g, ' ').trim(), s), description: `Carpet steam cleaning, end of lease and stain removal in ${a.name}${a.postcode ? ' ' + a.postcode : ''}. Fixed quotes and a re-clean guarantee from ${s.businessName}.`, schema: [seo.service(s, base, services[0] || { name: 'Carpet cleaning', short: '' }, a.name), seo.crumbs(base, [['Home', '/'], ['Service areas', '/areas'], [a.name, '/carpet-cleaning-' + a.slug]])] }
  });
});

app.get('/our-work', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'work', {
    work: store.live('portfolio'),
    meta: { title: withBrand(`Before and After Carpet Cleaning ${s.suburb}`, s), description: `Before and after results from carpet, rug and upholstery cleaning jobs across ${s.suburb}.`, schema: [seo.crumbs(base, [['Home', '/'], ['Our work', '/our-work']])] }
  });
});

app.get('/clients', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'clients', {
    clients: store.live('clients'), reviews: store.live('testimonials'),
    meta: { title: `Our Clients | ${s.businessName}`, description: `The homes, property managers and businesses ${s.businessName} cleans for across ${s.suburb}.`, schema: [seo.crumbs(base, [['Home', '/'], ['Clients', '/clients']])] }
  });
});

app.get('/about', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'about', {
    services: store.live('services'), areas: store.live('areas'),
    meta: { title: `About ${s.businessName} | ${s.suburb} Carpet Cleaners`, description: clip(s.aboutIntro, 155), schema: [seo.crumbs(base, [['Home', '/'], ['About', '/about']])] }
  });
});

app.get('/contact', (req, res) => {
  const s = store.db().settings, base = baseUrl(req);
  render(req, res, 'contact', {
    services: store.live('services'), form: { service: clip(req.query.service, 80), suburb: clip(req.query.suburb, 60) }, errors: {},
    meta: { title: `Get a Carpet Cleaning Quote | ${s.businessName}`, description: `Call ${s.phone} or send your details for a fixed carpet cleaning quote in ${s.suburb}. We reply the same business day.`, schema: [seo.crumbs(base, [['Home', '/'], ['Contact', '/contact']])] }
  });
});

app.post('/contact', (req, res) => {
  const db = store.db(), s = db.settings;
  const b = req.body || {};
  const form = { name: clip(b.name, 80), phone: clip(b.phone, 30), email: clip(b.email, 120), suburb: clip(b.suburb, 60), service: clip(b.service, 80), message: clip(b.message, 2000) };
  if (b.website) return res.redirect('/thank-you'); // honeypot: bots fill this hidden field
  const errors = {};
  if (form.name.length < 2) errors.name = 'Enter your name.';
  if (form.phone.replace(/\D/g, '').length < 8) errors.phone = 'Enter a phone number we can call you on.';
  if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errors.email = 'Check the email address.';
  if (!Object.keys(errors).length && limit('lead:' + req.ip, 5, 1000 * 60 * 10)) errors.name = 'Too many requests from this connection. Call us instead on ' + s.phone + '.';
  if (Object.keys(errors).length) {
    res.status(422);
    return render(req, res, 'contact', { services: store.live('services'), form, errors, meta: { title: `Get a Carpet Cleaning Quote | ${s.businessName}`, path: '/contact' } });
  }
  const lead = { id: store.newId(), ...form, status: 'new', notes: '', source: clip(b.source, 120) || '/contact', createdAt: new Date().toISOString() };
  db.leads.unshift(lead);
  store.save();
  mailer.send(s.email, `New quote request: ${form.name}${form.suburb ? ', ' + form.suburb : ''}`,
    `${form.name} asked for a quote${form.service ? ' for ' + form.service : ''}${form.suburb ? ' in ' + form.suburb : ''}.\n\nPhone: ${form.phone}\nEmail: ${form.email || '(none)'}\n\n${form.message}\n\nOpen your leads: ${baseUrl(req)}/admin/leads`);
  res.redirect('/thank-you');
});

app.get('/thank-you', (req, res) => render(req, res, 'thanks', { meta: { title: 'Request received', robots: 'noindex' } }));

app.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.svg'));

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /booking/\nDisallow: /thank-you\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const base = baseUrl(req);
  const urls = ['/', '/book', '/services', '/areas', '/our-work', '/clients', '/about', '/contact',
    ...store.live('services').map((x) => '/services/' + x.slug),
    ...store.live('areas').map((a) => '/carpet-cleaning-' + a.slug)];
  res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${esc(base + u)}</loc></url>`).join('\n') + '\n</urlset>\n');
});

// ---------- admin ----------
const admin = express.Router();
admin.use((req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.set('Cache-Control', 'no-store');
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(16).toString('hex');
  res.locals.csrf = req.session.csrf;
  res.locals.s = store.db().settings;
  res.locals.collections = collections;
  res.locals.path = req.originalUrl.split('?')[0];
  res.locals.flash = req.session.flash || null;
  res.locals.newLeads = store.db().leads.filter((l) => l.status === 'new').length;
  res.locals.openBookings = store.db().bookings.filter((b) => b.status === 'requested' || b.status === 'countered').length;
  req.session.flash = null;
  next();
});
admin.post('*', (req, res, next) => {
  upload.any()(req, res, async (err) => {
    if (err) { req.session.flash = { bad: true, text: 'Upload failed: ' + (err.code === 'LIMIT_FILE_SIZE' ? 'images must be under 6 MB.' : err.message) }; return res.redirect('back'); }
    if (!req.body || req.body._csrf !== req.session.csrf) {
      (req.files || []).forEach((x) => fs.unlink(x.path, () => {}));
      return res.status(403).send('This form expired. Go back, refresh the page and try again.');
    }
    try {
      for (const x of req.files || []) await files.put('uploads', x.filename, x.path, x.mimetype);
      next();
    } catch (e) {
      (req.files || []).forEach((x) => fs.unlink(x.path, () => {}));
      req.session.flash = { bad: true, text: 'Upload failed: could not save the image. Try again.' };
      res.redirect('back');
    }
  });
});

// Password sign-in can be switched off once Google sign-in works: ADMIN_PASSWORD_LOGIN=off
const PW_LOGIN = !(process.env.ADMIN_PASSWORD_LOGIN === 'off' && google.enabled);
const SESSION_HOURS = 12;
const callbackUrl = (req) => baseUrl(req) + '/admin/auth/google/callback';
function record(req, how, who, ok) {
  const a = store.db().admin;
  a.log.unshift({ at: new Date().toISOString(), how, who: clip(who, 120), ok, ip: req.ip });
  a.log = a.log.slice(0, 25);
  store.save();
}
function signIn(req, how, who) {
  const pendingFlash = null;
  req.session = { admin: true, v: store.db().admin.sv, how, who, at: Date.now(), csrf: crypto.randomBytes(16).toString('hex'), flash: pendingFlash };
  record(req, how, who, true);
}
const loginPage = (req, res, status, error, email) => res.status(status).render('admin/login', { error, email: email || '', googleOn: google.enabled, pwOn: PW_LOGIN });

admin.get('/login', (req, res) => {
  if (req.session.admin) return res.redirect('/admin');
  const error = req.session.loginError || null;
  req.session.loginError = null;
  loginPage(req, res, 200, error);
});
admin.post('/login', (req, res) => {
  if (!PW_LOGIN) return loginPage(req, res, 403, 'Password sign-in is switched off. Use Google.');
  const a = store.db().admin;
  const email = clip(req.body.email, 120).toLowerCase();
  if (limit('login:' + req.ip, 8, 1000 * 60 * 15) || limit('login-all', 40, 1000 * 60 * 15)) return loginPage(req, res, 429, 'Too many attempts. Wait 15 minutes and try again.', email);
  const passOk = bcrypt.compareSync(String(req.body.password || ''), a.hash); // always runs, so timing does not reveal whether the email matched
  if (passOk && email === a.email.toLowerCase()) { signIn(req, 'password', a.email); return res.redirect('/admin'); }
  record(req, 'password', email, false);
  loginPage(req, res, 401, 'That email and password do not match.', email);
});

admin.get('/auth/google', (req, res) => {
  if (!google.enabled) { req.session.loginError = 'Google sign-in is not set up on this server yet.'; return res.redirect('/admin/login'); }
  if (limit('g:' + req.ip, 20, 1000 * 60 * 15)) { req.session.loginError = 'Too many attempts. Wait 15 minutes and try again.'; return res.redirect('/admin/login'); }
  const { url, pending } = google.begin(callbackUrl(req));
  req.session.g = pending;
  res.redirect(url);
});
admin.get('/auth/google/callback', async (req, res) => {
  const pending = req.session.g;
  req.session.g = null; // one use only
  try {
    if (req.query.error) throw new Error('Google sign-in was cancelled.');
    const email = await google.finish({ code: String(req.query.code || ''), state: String(req.query.state || ''), pending, redirectUri: callbackUrl(req), allowed: store.db().admin.googleEmails });
    signIn(req, 'google', email);
    res.redirect('/admin');
  } catch (e) {
    record(req, 'google', '', false);
    req.session.loginError = e.message;
    res.redirect('/admin/login');
  }
});

admin.post('/logout', (req, res) => { req.session = null; res.redirect('/admin/login'); });
admin.post('/logout-everywhere', (req, res) => {
  if (!req.session.admin) return res.redirect('/admin/login');
  store.db().admin.sv += 1; // every existing session cookie stops working
  store.save();
  req.session = null;
  res.redirect('/admin/login');
});
admin.use((req, res, next) => {
  const a = store.db().admin, se = req.session;
  if (se.admin && se.v === a.sv && Date.now() - (se.at || 0) < SESSION_HOURS * 3600 * 1000) return next();
  req.session = null;
  res.redirect('/admin/login');
});

function checklist() {
  const db = store.db(), s = db.settings, out = [];
  const add = (done, text, href) => out.push({ done, text, href });
  add(s.businessName !== 'FreshWeave Carpet Care', 'Set your business name', '/admin/settings');
  add(!/5550/.test(s.phone) && !/example\.com/.test(s.email), 'Replace the placeholder phone number and email', '/admin/settings');
  add(mailer.configured, 'Set up email sending so customers get their quotes and confirmations (see the README)', '/admin/notifications');
  add(!!s.siteUrl, 'Enter your live website address so canonical links and the sitemap use it', '/admin/settings');
  add(!!s.street, 'Add your street address, matching your Google Business Profile exactly', '/admin/settings');
  add(!!s.googleProfileUrl, 'Link your Google Business Profile', '/admin/settings');
  add(!db.portfolio.some((p) => p.sample === 'yes' && p.published !== 'no'), 'Replace sample jobs with your own before and after photos', '/admin/c/portfolio');
  add(db.testimonials.length > 0, 'Add real customer reviews', '/admin/c/testimonials');
  add(db.clients.length > 0, 'Add your clients', '/admin/c/clients');
  add(!!s.gaId, 'Add a Google Analytics 4 measurement ID', '/admin/settings');
  add(db.areas.every((a) => (a.localNotes || '').length > 80), 'Give every suburb page its own local notes (thin suburb pages do not rank)', '/admin/c/areas');
  return out;
}

admin.get('/', (req, res) => {
  const db = store.db();
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    days.push({ d, leads: db.leads.filter((l) => l.createdAt.slice(0, 10) === d).length, views: Object.values(db.views[d] || {}).reduce((a, b) => a + b, 0) });
  }
  const pages = {};
  days.forEach(({ d }) => Object.entries(db.views[d] || {}).forEach(([p, n]) => { pages[p] = (pages[p] || 0) + n; }));
  const byStatus = {}; const byService = {};
  db.leads.forEach((l) => { byStatus[l.status] = (byStatus[l.status] || 0) + 1; const k = l.service || 'Not specified'; byService[k] = (byService[k] || 0) + 1; });
  const views30 = days.reduce((a, b) => a + b.views, 0), leads30 = days.reduce((a, b) => a + b.leads, 0);
  const closed = (byStatus.won || 0) + (byStatus.lost || 0);
  res.render('admin/dashboard', {
    days, views30, leads30, byStatus,
    rate: views30 ? ((leads30 / views30) * 100).toFixed(1) + '%' : 'No visits yet',
    winRate: closed ? Math.round(((byStatus.won || 0) / closed) * 100) + '%' : 'No closed quotes yet',
    topPages: Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 7),
    topServices: Object.entries(byService).sort((a, b) => b[1] - a[1]).slice(0, 6),
    recent: db.leads.slice(0, 6), checklist: checklist(),
    counts: Object.fromEntries(Object.keys(collections).filter((k) => k[0] !== '_').map((k) => [k, db[k].length]))
  });
});

const STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];
admin.get('/leads', (req, res) => {
  const f = STATUSES.includes(req.query.status) ? req.query.status : '';
  const all = store.db().leads;
  res.render('admin/leads', { leads: f ? all.filter((l) => l.status === f) : all, filter: f, STATUSES, total: all.length });
});
admin.get('/leads.csv', (req, res) => {
  const cols = ['createdAt', 'name', 'phone', 'email', 'suburb', 'service', 'status', 'message', 'notes'];
  const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  res.attachment('leads-' + today() + '.csv').send([cols.join(','), ...store.db().leads.map((l) => cols.map((c) => cell(l[c])).join(','))].join('\n'));
});
admin.post('/leads/:id', (req, res) => {
  const l = store.db().leads.find((v) => v.id === req.params.id);
  if (l) {
    if (STATUSES.includes(req.body.status)) l.status = req.body.status;
    l.notes = clip(req.body.notes, 2000);
    store.save();
    req.session.flash = { text: 'Lead saved.' };
  }
  res.redirect('back');
});
admin.post('/leads/:id/delete', (req, res) => {
  const db = store.db();
  db.leads = db.leads.filter((v) => v.id !== req.params.id);
  store.save();
  req.session.flash = { text: 'Lead deleted.' };
  res.redirect('/admin/leads');
});

// generic content collections
admin.param('col', (req, res, next, col) => (collections[col] && col[0] !== '_' ? next() : res.status(404).render('admin/missing')));
admin.get('/c/:col', (req, res) => {
  const c = collections[req.params.col];
  const items = [...store.db()[req.params.col]].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  res.render('admin/list', { c, col: req.params.col, items });
});
admin.get('/c/:col/new', (req, res) => {
  const c = collections[req.params.col];
  res.render('admin/form', { c, col: req.params.col, item: { published: 'yes', order: store.db()[req.params.col].length + 1 }, isNew: true, options: optionSets() });
});
admin.get('/c/:col/:id', (req, res) => {
  const c = collections[req.params.col];
  const item = store.db()[req.params.col].find((v) => v.id === req.params.id);
  if (!item) return res.status(404).render('admin/missing');
  res.render('admin/form', { c, col: req.params.col, item, isNew: false, options: optionSets() });
});
function optionSets() {
  return { services: store.db().services.map((x) => x.name), areas: store.db().areas.map((x) => x.name) };
}
function applyFields(c, item, req) {
  for (const f of c.fields) {
    if (f.type === 'image') {
      const file = (req.files || []).find((x) => x.fieldname === f.name);
      if (file) item[f.name] = '/uploads/' + file.filename;
      else if (req.body[f.name + '_remove']) item[f.name] = '';
      else item[f.name] = item[f.name] || '';
    } else if (f.type === 'checkbox') item[f.name] = req.body[f.name] ? 'yes' : 'no';
    else if (f.type === 'slug') item[f.name] = slugify(req.body[f.name] || req.body[c.titleField]);
    else if (f.type === 'number') item[f.name] = req.body[f.name] === '' ? '' : Number(req.body[f.name]) || 0;
    else item[f.name] = clip(req.body[f.name], f.type === 'textarea' ? 6000 : 300);
  }
  item.order = Number(req.body.order) || 0;
  item.published = req.body.published ? 'yes' : 'no';
  if ('sample' in item) item.sample = req.body.sample ? 'yes' : 'no';
}
admin.post('/c/:col/new', (req, res) => {
  const c = collections[req.params.col], db = store.db();
  const item = { id: store.newId() };
  applyFields(c, item, req);
  if (!item[c.titleField]) { req.session.flash = { bad: true, text: c.fields[0].label + ' is required.' }; return res.redirect('back'); }
  if (item.slug) while (db[req.params.col].some((v) => v.slug === item.slug)) item.slug += '-2';
  db[req.params.col].push(item);
  store.save();
  req.session.flash = { text: `${c.singular} added.` };
  res.redirect('/admin/c/' + req.params.col);
});
admin.post('/c/:col/:id', (req, res) => {
  const c = collections[req.params.col], db = store.db();
  const item = db[req.params.col].find((v) => v.id === req.params.id);
  if (!item) return res.status(404).render('admin/missing');
  applyFields(c, item, req);
  if (item.slug) while (db[req.params.col].some((v) => v.slug === item.slug && v.id !== item.id)) item.slug += '-2';
  store.save();
  req.session.flash = { text: `${c.singular} saved.` };
  res.redirect('/admin/c/' + req.params.col);
});
admin.post('/c/:col/:id/delete', (req, res) => {
  const db = store.db();
  db[req.params.col] = db[req.params.col].filter((v) => v.id !== req.params.id);
  store.save();
  req.session.flash = { text: `${collections[req.params.col].singular} deleted.` };
  res.redirect('/admin/c/' + req.params.col);
});

admin.get('/settings', (req, res) => res.render('admin/settings', { groups: collections._settings }));
admin.post('/settings', (req, res) => {
  const s = store.db().settings;
  for (const g of collections._settings) for (const f of g.fields) {
    if (f.type === 'checkbox') s[f.name] = req.body[f.name] ? 'yes' : 'no';
    else s[f.name] = clip(req.body[f.name], f.type === 'textarea' ? 4000 : 300);
  }
  s.siteUrl = s.siteUrl.replace(/\/+$/, '');
  if (s.siteUrl && !/^https?:\/\//.test(s.siteUrl)) s.siteUrl = 'https://' + s.siteUrl;
  if (s.gaId && !/^G-[A-Z0-9]+$/.test(s.gaId)) { s.gaId = ''; req.session.flash = { bad: true, text: 'Settings saved, but the Analytics ID was not valid. It should look like G-XXXXXXXXXX.' }; }
  else req.session.flash = { text: 'Settings saved.' };
  store.save();
  res.redirect('/admin/settings');
});

admin.get('/account', (req, res) => {
  const a = store.db().admin;
  res.render('admin/account', { email: a.email, googleEmails: a.googleEmails.join('\n'), googleOn: google.enabled, pwOn: PW_LOGIN, log: a.log, me: req.session, callback: callbackUrl(req) });
});
admin.post('/account', (req, res) => {
  const a = store.db().admin;
  const { current = '', password = '', email = '' } = req.body;
  const emails = String(req.body.googleEmails || '').split(/[\s,]+/).map((e) => e.trim().toLowerCase()).filter(Boolean).slice(0, 10);
  const valid = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  const say = (text) => { req.session.flash = { bad: true, text }; return res.redirect('/admin/account'); };
  if (limit('acct:' + req.ip, 10, 1000 * 60 * 15)) return say('Too many attempts. Wait 15 minutes and try again.');
  if (PW_LOGIN && !bcrypt.compareSync(String(current), a.hash)) return say('Current password is not correct.');
  if (password && password.length < 12) return say('New password must be at least 12 characters.');
  if (!valid(email)) return say('Enter a valid sign-in email.');
  if (!emails.every(valid)) return say('One of the Google addresses is not a valid email.');
  if (!PW_LOGIN && !emails.length) return say('Keep at least one Google account, or nobody can sign in.');
  a.email = clip(email, 120);
  a.googleEmails = emails;
  if (password) {
    a.hash = bcrypt.hashSync(String(password), 12);
    a.sv += 1; // signs out every other device
    req.session.v = a.sv;
  }
  store.save();
  req.session.flash = { text: password ? 'Account saved. Other devices have been signed out.' : 'Account saved.' };
  res.redirect('/admin/account');
});
const bookings = require('./lib/bookings')({ app, admin, render, baseUrl, clip, limit });
app.use('/admin', admin);

// ---------- 404 / errors ----------
app.use((req, res) => {
  res.status(404);
  render(req, res, '404', { meta: { title: 'Page not found', robots: 'noindex' } });
});
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Something went wrong on our side. Please try again.');
});

app.listen(PORT, () => console.log(`Site running on http://localhost:${PORT}`));
