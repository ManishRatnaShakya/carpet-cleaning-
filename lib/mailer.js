// Email notifications. Sends through SMTP when configured; every message is also logged for the admin panel.
const nodemailer = require('nodemailer');
const store = require('./store');

const configured = Boolean(process.env.SMTP_HOST);
const transport = configured ? nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
}) : null;

// Gmail and most providers only send "from" the signed-in mailbox, so default to that.
function fromAddress(s) {
  if (process.env.MAIL_FROM) return process.env.MAIL_FROM;
  const box = /@/.test(process.env.SMTP_USER || '') ? process.env.SMTP_USER : s.email;
  return `"${String(s.businessName || '').replace(/"/g, '')}" <${box}>`;
}

// Log in to the SMTP server without sending anything; used at startup and by the admin test button.
async function check() {
  if (!configured) return { ok: false, error: 'Email is not set up (no SMTP_HOST).' };
  try { await transport.verify(); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
}

async function send(to, subject, text, bookingId) {
  const db = store.db();
  const entry = { id: store.newId(), at: new Date().toISOString(), to, subject, text, bookingId: bookingId || '', sent: false, pending: configured && Boolean(to), error: configured ? '' : 'Email is not set up on this server, so this was not sent.' };
  db.notifications.unshift(entry);
  db.notifications = db.notifications.slice(0, 200);
  store.save();
  if (!configured || !to) return entry;
  try {
    const s = db.settings;
    await transport.sendMail({ from: fromAddress(s), replyTo: s.email && !/example\.com/.test(s.email) ? s.email : undefined, to, subject, text });
    entry.sent = true;
  } catch (e) {
    entry.error = 'Sending failed: ' + e.message;
    console.error('Email failed:', e.message);
  }
  entry.pending = false;
  store.save();
  return entry;
}

module.exports = { send, check, configured };
