// Echtgeld-Käufe über Stripe Checkout (geheime Figuren, Sticker – auch als Geschenk an Freunde).
// Einrichtung in /etc/mogul.env:
//   STRIPE_SECRET_KEY=sk_live_…   (oder sk_test_… zum Ausprobieren)
//   STRIPE_WEBHOOK_SECRET=whsec_… (optional – nur nötig, wenn Stripe den Server direkt erreichen kann)
//   PUBLIC_URL=https://…          (optional – Adresse, zu der Stripe nach dem Bezahlen zurückschickt)
// Ohne STRIPE_SECRET_KEY zeigt der Shop „Bezahlung ist noch nicht eingerichtet“.
import crypto from 'node:crypto';
import { itemOf } from './public/js/progress.js';

const API = process.env.STRIPE_API_BASE || 'https://api.stripe.com/v1'; // nur für Tests umstellbar
const key = () => String(process.env.STRIPE_SECRET_KEY || '').trim();
export const payReady = () => /^(sk|rk)_(test|live)_/.test(key());
export const payMode = () => (key().includes('_test_') ? 'test' : 'live');

async function stripe(method, path, form) {
  const r = await fetch(API + path, {
    method,
    headers: { authorization: `Bearer ${key()}`, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j?.error?.message || `Stripe-Fehler ${r.status}`); e.status = 502; throw e; }
  return j;
}

// Adresse, zu der Stripe zurückleitet: PUBLIC_URL oder die Seite, von der die Anfrage kam
export function baseUrl(req) {
  const env = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^\s/]+$/.test(env)) return env;
  const o = String(req.headers.origin || '');
  if (/^https?:\/\/[^\s/]+$/.test(o)) return o;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  return `${proto === 'https' ? 'https' : 'http'}://${String(req.headers.host || 'localhost').replace(/[^\w.:-]/g, '')}`;
}

// Bezahlseite für eine geheime Figur anlegen. Name der Figur bleibt geheim (auch auf der Quittung).
export async function createCheckout(a, cat, id, base, to = null) {
  if (!payReady()) { const e = new Error('Die Bezahlung ist auf diesem Server noch nicht eingerichtet.'); e.status = 503; throw e; }
  const it = itemOf(cat, id);
  if (!it?.eur || !Number.isInteger(it.eur)) { const e = new Error('Diesen Artikel gibt es nicht.'); e.status = 400; throw e; }
  if (!to && a.owned.includes(`${cat}:${id}`)) { const e = new Error('Das gehört dir schon.'); e.status = 409; throw e; }
  if (to && to.owned.includes(`${cat}:${id}`)) { const e = new Error(`${to.name} hat das schon.`); e.status = 409; throw e; }
  const gift = to ? { 'metadata[to]': to.id, 'payment_intent_data[metadata][to]': to.id } : {};
  const nr = { xtree: 1, snowman: 2, santa: 3 }[id] || 1;
  const s = await stripe('POST', '/checkout/sessions', {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(it.eur),
    'line_items[0][price_data][product_data][name]': (to ? '🎁 Geschenk: ' : '') + (it.secret ? `Mogul – Geheime Figur Nr. ${nr}` : `Mogul – ${cat === 'sticker' ? 'Sticker' : 'Artikel'}: ${it.name}`),
    'line_items[0][price_data][product_data][description]': 'Digitaler Inhalt für dein Mogul-Konto. Wird sofort nach der Zahlung freigeschaltet.',
    client_reference_id: a.id,
    'metadata[acc]': a.id,
    'metadata[item]': `${cat}:${id}`,
    'payment_intent_data[metadata][acc]': a.id,
    'payment_intent_data[metadata][item]': `${cat}:${id}`,
    success_url: `${base}/?bezahlt={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?abgebrochen=1`,
    locale: 'de',
    ...gift,
  });
  return { url: s.url, id: s.id };
}

// Nach der Rückkehr von Stripe: Sitzung nachschlagen und prüfen, ob sie bezahlt ist
export async function lookupSession(sid) {
  if (!payReady()) { const e = new Error('Die Bezahlung ist auf diesem Server noch nicht eingerichtet.'); e.status = 503; throw e; }
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(String(sid))) { const e = new Error('Ungültige Zahlung.'); e.status = 400; throw e; }
  const s = await stripe('GET', '/checkout/sessions/' + encodeURIComponent(sid));
  return { paid: s.payment_status === 'paid' && s.status === 'complete', acc: s.metadata?.acc, to: s.metadata?.to || null, item: s.metadata?.item, id: s.id };
}

// Webhook von Stripe prüfen (Signatur „Stripe-Signature: t=…,v1=…“, höchstens 5 Minuten alt)
export function verifyWebhook(raw, header) {
  const secret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!secret) return null;
  const parts = Object.fromEntries(String(header || '').split(',').map((x) => x.split('=')).filter((x) => x.length === 2 && x[0] !== 'v1'));
  const sigs = String(header || '').split(',').filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300 || !sigs.length) return null;
  const want = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  const ok = sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
  if (!ok) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
