// Online booking: request with photos -> quote with time slots -> accept or counter -> confirmed date.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const fileStore = require('./files');
const store = require('./store');
const mailer = require('./mailer');

const PHOTO_DIR = path.join(store.DATA_DIR, 'booking-photos'); // not web-accessible; served only with the booking link or to the admin
fs.mkdirSync(PHOTO_DIR, { recursive: true });
const JOB_HOURS = 2;
function sendPhoto(res, p, next) {
  res.type(p.type).set('X-Content-Type-Options', 'nosniff');
  if (!fileStore.enabled) return res.sendFile(path.join(PHOTO_DIR, p.file), (e) => e && next());
  fileStore.send('booking-photos', p.file, res).then((ok) => { if (!ok) next(); }).catch(() => next());
}
const OPEN = ['requested', 'countered']; // statuses waiting on the business
const LABEL = { requested: 'Waiting for our quote', quoted: 'Quote sent', countered: 'Change requested', confirmed: 'Confirmed', completed: 'Completed', declined: 'Declined', cancelled: 'Cancelled' };

const photoUpload = multer({
  storage: multer.diskStorage({ destination: PHOTO_DIR, filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex')) }),
  limits: { fileSize: 8 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype))
}).array('photos', 6);

// Trust the file's first bytes, not the name or the browser's claim.
function imageType(file) {
  let b;
  try { const fd = fs.openSync(file, 'r'); b = Buffer.alloc(12); fs.readSync(fd, b, 0, 12, 0); fs.closeSync(fd); } catch (e) { return null; }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

// Slots are stored as local Perth time, "2026-11-20T09:00". Perth has no daylight saving (UTC+8 all year).
const SLOT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const slotDate = (v) => new Date(v + ':00Z');
const slotUtcMs = (v) => slotDate(v).getTime() - 8 * 3600 * 1000;
const fmtSlot = (v) => (SLOT.test(v || '') ? slotDate(v).toLocaleString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }) : '');
const isFuture = (v) => SLOT.test(v || '') && slotUtcMs(v) > Date.now();
const money = (n) => '$' + Number(n).toLocaleString('en-AU', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const icsStamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

module.exports = function ({ app, admin, render, baseUrl, clip, limit }) {
  const db = () => store.db();
  const link = (b) => b.base + '/booking/' + b.token;
  const taken = (slot, exceptId) => db().bookings.some((x) => x.status === 'confirmed' && x.slot === slot && x.id !== exceptId);
  const say = (b, from, text, extra) => b.thread.push({ from, text, at: new Date().toISOString(), ...extra });

  function notifyCustomer(b, subject, body) {
    const s = db().settings;
    return mailer.send(b.email, `${subject} | ${s.businessName}`, `Hi ${b.name},\n\n${body}\n\nView your booking: ${link(b)}\n\nQuestions? Call ${s.phone}.\n${s.businessName}`, b.id);
  }
  function notifyBusiness(b, subject, body) {
    const s = db().settings;
    return mailer.send(s.email, subject, `${body}\n\nOpen it: ${b.base}/admin/bookings/${b.id}`, b.id);
  }

  // ---------- public ----------
  const bookMeta = (s) => ({ title: `Book Carpet Cleaning Online | ${s.businessName}`, description: `Book carpet cleaning in ${s.suburb} online. Upload photos, get a fixed quote and pick your day and time.`, path: '/book' });
  app.get('/book', (req, res) => {
    render(req, res, 'book', { form: { service: clip(req.query.service, 80), suburb: clip(req.query.suburb, 60) }, errors: {}, meta: bookMeta(db().settings) });
  });

  app.post('/book', (req, res, next) => {
    photoUpload(req, res, async (err) => {
     try {
      // when the upload itself failed, multer has already discarded the files
      const s = db().settings, f = req.body || {}, files = err ? [] : (req.files || []);
      if (err) (req.files || []).forEach((x) => fs.unlink(x.path, () => {}));
      const drop = () => files.forEach((x) => fs.unlink(x.path, () => {}));
      const form = { name: clip(f.name, 80), phone: clip(f.phone, 30), email: clip(f.email, 120).toLowerCase(), address: clip(f.address, 160), suburb: clip(f.suburb, 60), service: clip(f.service, 80), details: clip(f.details, 2000), preferred: clip(f.preferred, 200) };
      if (f.website) { drop(); return res.redirect('/'); } // honeypot
      const errors = {};
      if (err) errors.photos = err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be under 8 MB.' : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? 'Upload up to 6 photos.' : 'Those photos could not be uploaded. Try again.';
      if (form.name.length < 2) errors.name = 'Enter your name.';
      if (form.phone.replace(/\D/g, '').length < 8) errors.phone = 'Enter a phone number we can call you on.';
      if (!form.email) errors.email = 'Enter your email. We send your quote and booking updates there.';
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errors.email = 'Check the email address. We send your quote and booking updates there.';
      if (form.suburb.length < 2) errors.suburb = 'Enter your suburb.';
      if (!form.service) errors.service = 'Choose what needs cleaning.';
      const photos = [];
      for (const x of files) {
        const type = imageType(x.path);
        if (type) photos.push({ file: x.filename, type }); else { fs.unlink(x.path, () => {}); errors.photos = 'Photos must be JPEG, PNG or WebP images.'; }
      }
      // count only otherwise-valid requests, so a customer fixing typos is never locked out
      if (!Object.keys(errors).length && limit('book:' + req.ip, 4, 1000 * 60 * 30)) errors.name = 'Too many requests from this connection. Call us on ' + s.phone + '.';
      if (Object.keys(errors).length) {
        photos.forEach((p) => fs.unlink(path.join(PHOTO_DIR, p.file), () => {}));
        res.status(422);
        return render(req, res, 'book', { form, errors, meta: bookMeta(s) });
      }
      try { for (const p of photos) await fileStore.put('booking-photos', p.file, path.join(PHOTO_DIR, p.file), p.type); }
      catch (e) {
        photos.forEach((p) => { fs.unlink(path.join(PHOTO_DIR, p.file), () => {}); fileStore.remove('booking-photos', p.file); });
        res.status(422);
        return render(req, res, 'book', { form, errors: { photos: 'Those photos could not be saved. Try again.' }, meta: bookMeta(s) });
      }
      const b = { id: store.newId(), token: crypto.randomBytes(24).toString('base64url'), base: baseUrl(req), ...form, photos, status: 'requested', quote: null, counter: null, slot: '', thread: [], reminded: false, createdAt: new Date().toISOString() };
      say(b, 'customer', form.details || 'Booking requested.');
      db().bookings.unshift(b);
      store.save();
      notifyCustomer(b, 'We have your booking request', `Thanks for your request for ${b.service.toLowerCase()} in ${b.suburb}. We will look at your details${photos.length ? ' and photos' : ''} and send a fixed quote with available times, usually the same business day.`);
      notifyBusiness(b, `New booking request: ${b.name}, ${b.suburb}`, `${b.name} (${b.phone}) asked for ${b.service} in ${b.suburb}. ${photos.length} photo(s).\n\n${b.details}`);
      res.redirect('/booking/' + b.token);
     } catch (e) { next(e); }
    });
  });

  app.param('btoken', (req, res, next, token) => {
    const b = /^[\w-]{20,60}$/.test(token) && db().bookings.find((x) => x.token === token);
    if (!b) return next('route');
    req.booking = b;
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  const showBooking = (req, res, error) => {
    const b = req.booking, s = db().settings;
    const slots = b.quote ? b.quote.slots.filter((v) => isFuture(v) && !taken(v, b.id)) : [];
    const gcal = b.slot ? 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `${s.businessName}: ${b.service}`, dates: icsStamp(slotUtcMs(b.slot)) + '/' + icsStamp(slotUtcMs(b.slot) + JOB_HOURS * 3600e3), details: `Booking with ${s.businessName}. ${s.phone}`, location: [b.address, b.suburb].filter(Boolean).join(', ') }) : '';
    if (error) res.status(422);
    render(req, res, 'booking', { b, slots, fmtSlot, money, LABEL, error: error || null, gcal, meta: { title: 'Your booking | ' + s.businessName, robots: 'noindex, nofollow', path: '/booking' } });
  };
  app.get('/booking/:btoken', (req, res) => showBooking(req, res));

  app.get('/booking/:btoken/photo/:n', (req, res, next) => {
    const p = req.booking.photos[Number(req.params.n)];
    if (!p) return next();
    sendPhoto(res, p, next);
  });

  app.post('/booking/:btoken/accept', (req, res) => {
    const b = req.booking, slot = String(req.body.slot || '');
    if (b.status !== 'quoted') return showBooking(req, res, 'This quote is no longer open. Check the status below.');
    if (!b.quote.slots.includes(slot) || !isFuture(slot)) return showBooking(req, res, 'Choose one of the available times.');
    if (taken(slot, b.id)) return showBooking(req, res, 'That time has just been taken. Choose another.');
    b.status = 'confirmed'; b.slot = slot; b.price = b.quote.price; b.reminded = false;
    say(b, 'customer', `Accepted ${money(b.price)} and booked ${fmtSlot(slot)}.`);
    store.save();
    notifyCustomer(b, 'Booking confirmed', `Your ${b.service.toLowerCase()} is booked for ${fmtSlot(slot)} at ${money(b.price)}. You can add it to your calendar from your booking page.`);
    notifyBusiness(b, `Booking confirmed: ${b.name}, ${fmtSlot(slot)}`, `${b.name} accepted ${money(b.price)} for ${b.service} in ${b.suburb}.`);
    res.redirect('/booking/' + b.token);
  });

  app.post('/booking/:btoken/counter', (req, res) => {
    const b = req.booking, price = Number(req.body.price), message = clip(req.body.message, 1000);
    if (b.status !== 'quoted') return showBooking(req, res, 'This quote is no longer open. Check the status below.');
    if (limit('counter:' + b.id, 6, 1000 * 60 * 60 * 24)) return showBooking(req, res, 'You have asked for several changes today. Call us and we will sort it out by phone.');
    const hasPrice = req.body.price !== '' && Number.isFinite(price) && price > 0 && price < 100000;
    if (!hasPrice && message.length < 3) return showBooking(req, res, 'Enter the price you would like, or tell us what to change.');
    b.status = 'countered'; b.counter = { price: hasPrice ? Math.round(price * 100) / 100 : null, message, at: new Date().toISOString() };
    say(b, 'customer', message || 'Asked for a different price.', hasPrice ? { price: b.counter.price } : {});
    store.save();
    notifyCustomer(b, 'We have your request for a change', 'We will reply with an updated quote shortly.');
    notifyBusiness(b, `Change requested: ${b.name}`, `${b.name} asked for a change to the ${money(b.quote.price)} quote.${hasPrice ? ' Their price: ' + money(b.counter.price) + '.' : ''}\n\n${message}`);
    res.redirect('/booking/' + b.token);
  });

  app.post('/booking/:btoken/cancel', (req, res) => {
    const b = req.booking;
    if (!['requested', 'quoted', 'countered', 'confirmed'].includes(b.status)) return showBooking(req, res, 'This booking is already closed.');
    b.status = 'cancelled'; b.slot = '';
    say(b, 'customer', 'Cancelled the booking.');
    store.save();
    notifyCustomer(b, 'Booking cancelled', 'Your booking has been cancelled. Book again any time on our website.');
    notifyBusiness(b, `Booking cancelled by customer: ${b.name}`, `${b.name} cancelled their ${b.service} booking in ${b.suburb}.`);
    res.redirect('/booking/' + b.token);
  });

  app.get('/booking/:btoken/calendar.ics', (req, res, next) => {
    const b = req.booking, s = db().settings;
    if (b.status !== 'confirmed' || !b.slot) return next();
    const e = (v) => String(v || '').replace(/[\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
    const start = slotUtcMs(b.slot);
    res.set('Content-Type', 'text/calendar; charset=utf-8').attachment('carpet-cleaning-booking.ics').send([
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + e(s.businessName) + '//Bookings//EN', 'BEGIN:VEVENT',
      'UID:' + b.id + '@booking', 'DTSTAMP:' + icsStamp(Date.now()), 'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(start + JOB_HOURS * 3600e3),
      'SUMMARY:' + e(`${s.businessName}: ${b.service}`), 'LOCATION:' + e([b.address, b.suburb].filter(Boolean).join(', ')),
      'DESCRIPTION:' + e(`Booking with ${s.businessName}. Phone ${s.phone}.`), 'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n'));
  });

  // ---------- admin ----------
  // Month calendar, Monday first: confirmed and completed jobs, plus times offered in quotes that are still open.
  function monthGrid(ym, today, all) {
    const [y, m] = ym.split('-').map(Number);
    const iso = (d) => d.toISOString().slice(0, 10);
    const shift = (n) => iso(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
    const byDay = {};
    const add = (slot, b, kind) => (byDay[slot.slice(0, 10)] ||= []).push({
      slot, kind, id: b.id, name: b.name, service: b.service, suburb: b.suburb,
      time: slotDate(slot).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(':00', '').replace(/\s/g, '')
    });
    for (const b of all) {
      if ((b.status === 'confirmed' || b.status === 'completed') && SLOT.test(b.slot || '')) add(b.slot, b, b.status);
      if (b.status === 'quoted' && b.quote) b.quote.slots.filter((v) => isFuture(v) && !taken(v, b.id)).forEach((v) => add(v, b, 'offered'));
    }
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const days = [];
    for (let i = 0; i < Math.ceil((lead + count) / 7) * 7; i++) {
      const d = new Date(Date.UTC(y, m - 1, 1 - lead + i)), date = iso(d);
      days.push({
        date, n: d.getUTCDate(), inMonth: date.slice(0, 7) === ym, today: date === today, past: date < today,
        label: d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
        events: (byDay[date] || []).sort((a, b) => a.slot.localeCompare(b.slot))
      });
    }
    const jobs = all.filter((b) => (b.status === 'confirmed' || b.status === 'completed') && (b.slot || '').slice(0, 7) === ym);
    return {
      ym, days, prev: shift(-1), next: shift(1), isThisMonth: ym === today.slice(0, 7),
      title: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      jobs: jobs.length, value: jobs.reduce((t, b) => t + (Number(b.price) || 0), 0)
    };
  }

  admin.get('/bookings', (req, res) => {
    const all = db().bookings, f = LABEL[req.query.status] ? req.query.status : '';
    const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Perth date
    const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '') ? req.query.month : today.slice(0, 7);
    res.render('admin/bookings', { bookings: f ? all.filter((b) => b.status === f) : all, cal: monthGrid(ym, today, all), filter: f, LABEL, OPEN, fmtSlot, money, total: all.length });
  });
  admin.get('/notifications', (req, res) => res.render('admin/notifications', { items: db().notifications, mailOn: mailer.configured, to: db().settings.email }));
  admin.post('/notifications/test', async (req, res) => {
    const s = db().settings, login = await mailer.check();
    if (!login.ok) req.session.flash = { bad: true, text: 'Could not sign in to the email service: ' + login.error };
    else {
      const e = await mailer.send(s.email, 'Test email from your website', `This is a test from ${s.businessName}'s website. If you are reading it, booking emails are working.`);
      req.session.flash = e.sent ? { text: 'Test email sent to ' + s.email + '. Check that inbox (and its spam folder).' } : { bad: true, text: 'Signed in, but sending failed: ' + e.error };
    }
    res.redirect('/admin/notifications');
  });

  admin.param('bid', (req, res, next, id) => {
    req.booking = db().bookings.find((x) => x.id === id);
    return req.booking ? next() : res.status(404).render('admin/missing');
  });
  admin.get('/bookings/:bid', (req, res) => {
    const b = req.booking;
    res.render('admin/booking', { b, LABEL, fmtSlot, money, link: link(b), notes: db().notifications.filter((n) => n.bookingId === b.id).slice(0, 12), nowLocal: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16) });
  });
  admin.get('/bookings/:bid/photo/:n', (req, res) => {
    const p = req.booking.photos[Number(req.params.n)];
    if (!p) return res.status(404).end();
    sendPhoto(res, p, () => res.status(404).end());
  });
  const back = (req, res, text, bad) => { req.session.flash = { text, bad }; res.redirect('/admin/bookings/' + req.booking.id); };

  admin.post('/bookings/:bid/quote', (req, res) => {
    const b = req.booking, price = Number(req.body.price), note = clip(req.body.note, 1500);
    const slots = [...new Set([].concat(req.body.slot || []).map(String).filter((v) => SLOT.test(v)))].sort();
    if (!['requested', 'quoted', 'countered'].includes(b.status)) return back(req, res, 'This booking is closed, so a quote cannot be sent.', true);
    if (!(price > 0 && price < 100000)) return back(req, res, 'Enter the quote price.', true);
    if (!slots.length) return back(req, res, 'Offer at least one day and time.', true);
    if (slots.some((v) => !isFuture(v))) return back(req, res, 'Every offered time must be in the future.', true);
    const clash = slots.find((v) => taken(v, b.id));
    if (clash) return back(req, res, `${fmtSlot(clash)} is already booked by another customer.`, true);
    b.quote = { price: Math.round(price * 100) / 100, note, slots, sentAt: new Date().toISOString() };
    b.status = 'quoted'; b.counter = null;
    say(b, 'business', note || 'Quote sent.', { price: b.quote.price });
    store.save();
    notifyCustomer(b, 'Your quote is ready', `Your fixed quote for ${b.service.toLowerCase()} in ${b.suburb} is ${money(b.quote.price)}.${note ? '\n\n' + note : ''}\n\nAvailable times:\n${slots.map((v) => '- ' + fmtSlot(v)).join('\n')}\n\nOpen your booking to accept and choose a time, or to ask for a change.`);
    back(req, res, 'Quote sent to the customer.');
  });

  admin.post('/bookings/:bid/schedule', (req, res) => {
    const b = req.booking, slot = String(req.body.slot || ''), price = Number(req.body.price);
    if (['completed', 'declined', 'cancelled'].includes(b.status)) return back(req, res, 'This booking is closed.', true);
    if (!isFuture(slot)) return back(req, res, 'Choose a day and time in the future.', true);
    if (taken(slot, b.id)) return back(req, res, 'Another customer is already booked at that time.', true);
    if (!(price > 0) && !b.price && !b.quote) return back(req, res, 'Enter the agreed price.', true);
    b.price = price > 0 ? Math.round(price * 100) / 100 : (b.price || b.quote.price);
    b.status = 'confirmed'; b.slot = slot; b.reminded = false;
    say(b, 'business', `Set the booking for ${fmtSlot(slot)} at ${money(b.price)}.`);
    store.save();
    notifyCustomer(b, 'Booking confirmed', `Your ${b.service.toLowerCase()} is booked for ${fmtSlot(slot)} at ${money(b.price)}. You can add it to your calendar from your booking page.`);
    back(req, res, 'Date fixed and the customer notified.');
  });

  admin.post('/bookings/:bid/status', (req, res) => {
    const b = req.booking, to = req.body.to, reason = clip(req.body.reason, 500);
    const allowed = { declined: ['requested', 'quoted', 'countered'], cancelled: ['confirmed'], completed: ['confirmed'] };
    if (!allowed[to] || !allowed[to].includes(b.status)) return back(req, res, 'That change is not possible from the current status.', true);
    b.status = to; if (to !== 'completed') b.slot = '';
    say(b, 'business', { declined: 'Declined the request.', cancelled: 'Cancelled the booking.', completed: 'Marked the job completed.' }[to] + (reason ? ' ' + reason : ''));
    store.save();
    if (to === 'declined') notifyCustomer(b, 'About your booking request', `We are not able to take this job.${reason ? ' ' + reason : ''}`);
    if (to === 'cancelled') notifyCustomer(b, 'Booking cancelled', `We have had to cancel your booking.${reason ? ' ' + reason : ''} Please call us to rebook.`);
    if (to === 'completed') notifyCustomer(b, 'Thanks for booking with us', 'Your job is marked complete. If anything is not right, reply to this email or call us.');
    back(req, res, 'Booking updated.');
  });

  admin.post('/bookings/:bid/delete', (req, res) => {
    const b = req.booking;
    b.photos.forEach((p) => { fs.unlink(path.join(PHOTO_DIR, p.file), () => {}); fileStore.remove('booking-photos', p.file); });
    db().bookings = db().bookings.filter((x) => x.id !== b.id);
    store.save();
    req.session.flash = { text: 'Booking and its photos deleted.' };
    res.redirect('/admin/bookings');
  });

  // reminder the day before
  function remind() {
    for (const b of db().bookings) {
      if (b.status !== 'confirmed' || b.reminded || !b.slot) continue;
      const ms = slotUtcMs(b.slot) - Date.now();
      if (ms > 0 && ms < 24 * 3600e3) {
        b.reminded = true; store.save();
        notifyCustomer(b, 'Reminder: your carpet cleaning', `A reminder that we are booked to clean at ${[b.address, b.suburb].filter(Boolean).join(', ')} on ${fmtSlot(b.slot)}. Please clear small items off the carpet before we arrive.`);
      }
    }
  }
  if (mailer.configured) mailer.check().then((r) => console.log(r.ok ? '  Email: signed in to ' + process.env.SMTP_HOST : '  Email: could not sign in to ' + process.env.SMTP_HOST + ': ' + r.error));
  setInterval(remind, 15 * 60 * 1000).unref();
  remind();

  return { openCount: () => db().bookings.filter((b) => OPEN.includes(b.status)).length };
};
