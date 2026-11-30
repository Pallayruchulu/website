// Delivery promise based on the daily fresh batch. Shared by the browser (window.PRSlot) and the server (require).
// Default rules (all editable in Dashboard -> Settings):
//   fresh batch ready 16:00, deliveries run until 21:30
//   ordered 16:00–21:00            -> within 1 hour
//   ordered 21:00–midnight         -> tomorrow morning before 07:30
//   ordered midnight–05:00         -> this morning before 07:30
//   ordered 05:00–16:00            -> today after 16:00 (fresh batch)
(function (root) {
  const IST_OFFSET = 5.5 * 3600 * 1000;
  const DEFAULTS = { batchReadyAt: '16:00', sameDayUntil: '21:00', deliverTill: '21:30', nightCutoff: '05:00', morningDeliveryBy: '07:30' };

  const toMin = (hhmm, fallback) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    if (!m) return fallback === undefined ? 0 : toMin(fallback);
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const fmt = (mins) => {
    const h = Math.floor(mins / 60) % 24, m = mins % 60;
    return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
  };
  const read = (settings) => {
    const s = { ...DEFAULTS, ...(settings || {}) };
    return {
      batch: toMin(s.batchReadyAt, DEFAULTS.batchReadyAt),
      until: toMin(s.sameDayUntil, DEFAULTS.sameDayUntil),
      till: toMin(s.deliverTill, DEFAULTS.deliverTill),
      night: toMin(s.nightCutoff, DEFAULTS.nightCutoff),
      morning: toMin(s.morningDeliveryBy, DEFAULTS.morningDeliveryBy)
    };
  };

  function deliverySlot(nowMs, settings) {
    const t = read(settings);
    const d = new Date(nowMs + IST_OFFSET);
    const now = d.getUTCHours() * 60 + d.getUTCMinutes();
    if (now >= t.batch && now < t.until) return { code: 'within-1h', text: 'Today, within 1 hour' };
    if (now >= t.until) return { code: 'next-morning', text: `Tomorrow morning before ${fmt(t.morning)}` };
    if (now < t.night) return { code: 'this-morning', text: `This morning before ${fmt(t.morning)}` };
    return { code: 'today-evening', text: `Today after ${fmt(t.batch)} (fresh batch)` };
  }

  // Human-readable rules for the ribbon
  function rulesSummary(settings) {
    const t = read(settings);
    return { batch: fmt(t.batch), sameDay: `${fmt(t.batch)}–${fmt(t.until)}`, until: fmt(t.until), till: fmt(t.till), morning: fmt(t.morning) };
  }

  const api = { deliverySlot, rulesSummary, DEFAULTS, isTime: (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PRSlot = api;
})(typeof window !== 'undefined' ? window : globalThis);
