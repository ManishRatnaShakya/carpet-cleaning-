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

async function send(to, subject, text, bookingId) {
  const db = store.db();
  const entry = { id: store.newId(), at: new Date().toISOString(), to, subject, text, bookingId: bookingId || '', sent: false, pending: configured && Boolean(to), error: configured ? '' : 'Email is not set up on this server, so this was not sent.' };
  db.notifications.unshift(entry);
  db.notifications = db.notifications.slice(0, 200);
  store.save();
  if (!configured || !to) return entry;
  try {
    const s = db.settings;
    await transport.sendMail({ from: process.env.MAIL_FROM || `"${s.businessName.replace(/"/g, '')}" <${s.email}>`, to, subject, text });
    entry.sent = true;
  } catch (e) {
    entry.error = 'Sending failed: ' + e.message;
    console.error('Email failed:', e.message);
  }
  entry.pending = false;
  store.save();
  return entry;
}

module.exports = { send, configured };
