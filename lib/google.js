// Google sign-in for the admin panel: OAuth 2.0 authorization code flow with PKCE, state and nonce.
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const enabled = Boolean(CLIENT_ID && CLIENT_SECRET);
const b64 = (buf) => buf.toString('base64url');

function begin(redirectUri) {
  const state = b64(crypto.randomBytes(24));
  const nonce = b64(crypto.randomBytes(24));
  const verifier = b64(crypto.randomBytes(48));
  const challenge = b64(crypto.createHash('sha256').update(verifier).digest());
  const q = new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
    state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account'
  });
  return { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, pending: { state, nonce, verifier, t: Date.now() } };
}

function sameString(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Returns the verified, lower-cased email, or throws an Error whose message is safe to show.
async function finish({ code, state, pending, redirectUri, allowed, client }) {
  if (!pending || !sameString(state, pending.state) || Date.now() - pending.t > 10 * 60 * 1000) throw new Error('That sign-in link expired. Start again.');
  if (!code) throw new Error('Google did not return a sign-in code. Start again.');
  const c = client || new OAuth2Client(CLIENT_ID, CLIENT_SECRET, redirectUri);
  let payload;
  try {
    const { tokens } = await c.getToken({ code, codeVerifier: pending.verifier, redirect_uri: redirectUri });
    const ticket = await c.verifyIdToken({ idToken: tokens.id_token, audience: CLIENT_ID }); // checks signature, issuer, audience, expiry
    payload = ticket.getPayload();
  } catch (e) {
    console.error('Google sign-in failed:', e.message);
    throw new Error('Google could not confirm that sign-in. Try again.');
  }
  if (!payload || !sameString(payload.nonce, pending.nonce)) throw new Error('Google could not confirm that sign-in. Try again.');
  const email = String(payload.email || '').toLowerCase();
  if (payload.email_verified !== true || !email) throw new Error('That Google account has no verified email address.');
  if (!allowed.map((e) => e.toLowerCase()).includes(email)) throw new Error('That Google account is not allowed to manage this website.');
  return email;
}

module.exports = { enabled, begin, finish };
