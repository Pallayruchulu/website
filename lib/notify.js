// Owner WhatsApp alerts: one combined "new orders" list (sent every 10 min by Supabase pg_cron),
// plus ready-to-send customer confirmation messages.
//
// Sending uses CallMeBot (free; can only message the owner's own WhatsApp number).
// Env: CALLMEBOT_APIKEY (from CallMeBot), OWNER_WHATSAPP (optional, defaults to Settings → WhatsApp number)
const U = require('./util');
const { sb, q, getSettings, mapOrder } = U;

const MAX_PER_MESSAGE = 6; // keep each WhatsApp message short; more orders -> a few messages, still one batch

const rupee = (n) => '₹' + Math.round(Number(n)).toLocaleString('en-IN');
const time = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const toWaNumber = (phone) => { const d = String(phone || '').replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };

// Message the shop sends to the customer (owner taps the link; or auto-send later via WhatsApp Business API)
function customerConfirmation(o) {
  const items = o.items.map((l) => `${l.name} × ${l.qty}`).join(', ');
  const when = o.customer.deliveryBy || 'soon';
  return [
    `Hi ${o.customer.name} 🙏`,
    `Your Pallay Ruchulu order *${o.id}* is received ✅`,
    `${items}`,
    `Total: *${rupee(o.total)}* (cash on delivery)`,
    o.mode === 'pickup' ? `Ready for pickup: ${when}` : `We will deliver: *${when}*`,
    'Thank you! — Pallay Ruchulu'
  ].join('\n');
}
const confirmLink = (o) => `https://wa.me/${toWaNumber(o.customer.phone)}?text=${encodeURIComponent(customerConfirmation(o))}`;

function orderBlock(o, n) {
  const c = o.customer;
  const lines = [
    `*${n}) ${o.id}* · ${time(o.createdAt)} · ${c.name}`,
    `📞 ${c.phone}`,
    `🧺 ${o.items.map((l) => `${l.name} ×${l.qty}`).join(', ')} · *${rupee(o.total)}* COD`
  ];
  if (o.mode === 'pickup') lines.push('🏪 Pickup at shop');
  else {
    lines.push(`📍 ${c.address || '(no address)'}`);
    lines.push(c.lat != null ? `🗺 https://maps.google.com/?q=${c.lat},${c.lng}${c.distanceKm != null ? ` (${c.distanceKm} km)` : ''}` : '🗺 No location pin — call customer for directions');
  }
  if (c.deliveryBy) lines.push(`🕓 ${c.deliveryBy}`);
  if (o.note) lines.push(`📝 ${o.note}`);
  lines.push(`✅ Confirm to customer: ${confirmLink(o)}`);
  return lines.join('\n');
}

function buildMessages(orders) {
  const msgs = [];
  for (let i = 0; i < orders.length; i += MAX_PER_MESSAGE) {
    const part = orders.slice(i, i + MAX_PER_MESSAGE);
    const head = i === 0
      ? `🛵 *Pallay Ruchulu — ${orders.length} new order${orders.length === 1 ? '' : 's'}*\n`
      : `🛵 *…continued (${i + 1}–${i + part.length} of ${orders.length})*\n`;
    msgs.push(head + '\n' + part.map((o, k) => orderBlock(o, i + k + 1)).join('\n\n'));
  }
  return msgs;
}

function ownerConfig(settings) {
  return { apikey: process.env.CALLMEBOT_APIKEY || '', phone: toWaNumber(process.env.OWNER_WHATSAPP || settings.whatsapp) };
}

async function sendOwnerWhatsApp(text, cfg) {
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cfg.phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(cfg.apikey)}`;
  const r = await fetch(url);
  const body = await r.text();
  if (!r.ok || /error|invalid|not\s+(found|valid)|apikey/i.test(body.slice(0, 400)) && !/queued|sent/i.test(body)) {
    throw new Error(`WhatsApp alert failed (HTTP ${r.status}): ${body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}`);
  }
}

// Sends all online orders not yet notified, then marks them. Returns { sent, pending, configured }.
async function sendDigest() {
  const settings = await getSettings();
  const cfg = ownerConfig(settings);
  let rows;
  try {
    rows = await q(sb().from('orders').select('*').eq('channel', 'online').is('notified_at', null).neq('status', 'cancelled').order('created_at').limit(60));
  } catch (e) {
    if (/notified_at/.test(e.message)) throw new U.UserError('Database update needed: run supabase/002_order_alerts.sql in Supabase SQL Editor', 503);
    throw e;
  }
  if (!rows.length) return { sent: 0, pending: 0, configured: !!cfg.apikey };
  if (!cfg.apikey) return { sent: 0, pending: rows.length, configured: false };
  const orders = rows.map(mapOrder);
  for (const text of buildMessages(orders)) await sendOwnerWhatsApp(text, cfg);
  await q(sb().from('orders').update({ notified_at: new Date().toISOString() }).in('id', orders.map((o) => o.id)));
  return { sent: orders.length, pending: 0, configured: true };
}

async function status() {
  const settings = await getSettings();
  const cfg = ownerConfig(settings);
  let pending = null;
  try { pending = await q(sb().from('orders').select('id', { count: 'exact', head: true }).eq('channel', 'online').is('notified_at', null).neq('status', 'cancelled')); } catch { pending = null; }
  return { configured: !!cfg.apikey, ownerNumber: cfg.phone ? '+' + cfg.phone : '', cronSecretSet: !!process.env.CRON_SECRET, pending, migrationNeeded: pending === null };
}

module.exports = { sendDigest, status, customerConfirmation, confirmLink, buildMessages };
