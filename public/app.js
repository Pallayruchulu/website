// Home page: opening animation, shop details, reviews, tips, order tracking. Ordering lives on /order.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN');

  let settings = { deliveryCharge: 20, freeDeliveryAbove: 300, deliveryRadiusKm: 5, phone: '+91 79935 08884', rating: 5, reviews: 42 };

  // ---------- Intro ----------
  const intro = $('#intro');
  let seen = false;
  try { seen = sessionStorage.getItem('pr_intro') === '1'; } catch { /* ignore */ }
  const endIntro = () => {
    if (intro.classList.contains('done')) return;
    intro.classList.add('done');
    try { sessionStorage.setItem('pr_intro', '1'); } catch { /* ignore */ }
    setTimeout(() => intro.classList.add('gone'), 900);
  };
  if (new URLSearchParams(location.search).get('intro') === '0') seen = true; // ?intro=0 skips the animation
  if (seen) intro.classList.add('gone');
  else {
    document.body.classList.add('lock');
    const t = setTimeout(() => { endIntro(); document.body.classList.remove('lock'); }, 3400);
    $('.intro-skip').addEventListener('click', () => { clearTimeout(t); endIntro(); document.body.classList.remove('lock'); });
  }

  // ---------- basket count on "Order now" (if they started an order earlier) ----------
  try {
    const cart = JSON.parse(localStorage.getItem('pr_cart') || '{}');
    const n = Object.values(cart).reduce((a, b) => a + b, 0);
    if (n) { const b = $('#cartCount'); b.textContent = n; b.hidden = false; }
  } catch { /* ignore */ }

  // ---------- Shop details ----------
  async function load() {
    try {
      const r = await fetch('/api/settings');
      if (r.ok) settings = { ...settings, ...(await r.json()) };
    } catch { /* keep defaults */ }
    applySettings();
  }

  function applySettings() {
    $('#ratingVal').textContent = Number(settings.rating || 5).toFixed(1);
    $('#reviewCount').textContent = settings.reviews || 0;
    // Google reviews: owner's own "write a review" link (Settings) or the Google listing as fallback
    const listing = 'https://www.google.com/search?q=' + encodeURIComponent('Pallay Ruchulu Nizampet Hyderabad reviews');
    $$('.js-reviews').forEach((a) => (a.href = settings.reviewUrl || listing));
    // A Google reviews link ends in "lrd=<id>,1" (shows reviews); ",3" opens the "write a review" box directly
    const writeUrl = (settings.reviewUrl || '').replace(/(lrd=[^,&]+,)\d/, (m, p) => p + '3') || listing;
    $$('.js-write-review').forEach((a) => (a.href = writeUrl));
    $('#addr').textContent = settings.address || '';
    $('#hours').textContent = settings.hours || '';
    $('#callBtn').href = 'tel:' + (settings.phone || '').replace(/\s/g, '');
    $('#ribbonDelivery').textContent = `Free delivery above ${rupee(settings.freeDeliveryAbove)}`;
    $('#ribbonRules').textContent = `🛵 Home delivery within ${settings.deliveryRadiusKm || 5} km of Nizampet`;
    // open-now indicator (IST, 6am-8pm)
    const h = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000).getHours();
    const el = $('#openNow');
    const open = h >= 6 && h < 20;
    el.className = 'open-now ' + (open ? 'open' : 'closed');
    el.textContent = open ? 'Open now · closes 8 PM' : 'Closed now · opens 6 AM';
  }

  // ---------- Tips ----------
  const tips = [
    "💡 Tip: Don't over-stir the batter — idlis stay soft and fluffy.",
    '💡 Tip: Add salt just before making dosas, not before storing.',
    '💡 Tip: Keep the batter refrigerated and use within 4–5 days.',
    '💡 Tip: For crispy dosas, the tawa must be really hot.',
    '💡 Tip: Millet dosa tastes best with peanut chutney!'
  ];
  let ti = 0;
  const tipEl = $('#tip');
  tipEl.textContent = tips[0];
  setInterval(() => { tipEl.style.opacity = 0; setTimeout(() => { ti = (ti + 1) % tips.length; tipEl.textContent = tips[ti]; tipEl.style.opacity = 1; }, 400); }, 6000);

  // ---------- Track ----------
  const STATUSES = [['new', '📝', 'Received'], ['preparing', '🥣', 'Packing'], ['out', '🛵', 'On the way'], ['delivered', '✅', 'Delivered']];
  $('#trackForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const id = String(f.get('id')).trim().toUpperCase();
    const out = $('#trackResult');
    out.hidden = false;
    out.innerHTML = '<p class="muted">Checking…</p>';
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(id)}?phone=${encodeURIComponent(f.get('phone'))}`);
      const o = await r.json();
      if (!r.ok) throw new Error(o.error || 'Order not found');
      if (o.status === 'cancelled') { out.innerHTML = `<p><b>${esc(o.id)}</b> was cancelled. Please call us if this is unexpected.</p>`; return; }
      const steps = o.mode === 'pickup' ? STATUSES.map((s) => (s[0] === 'out' ? ['out', '🏪', 'Ready for pickup'] : s[0] === 'delivered' ? ['delivered', '✅', 'Picked up'] : s)) : STATUSES;
      const idx = steps.findIndex((s) => s[0] === o.status);
      out.innerHTML = `<p><b>${esc(o.id)}</b> · ${o.items.map((l) => `${esc(l.name)} × ${l.qty}`).join(', ')} · <b>${rupee(o.total)}</b></p>
        <div class="progress"><div class="bar" style="width:0"></div>${steps.map((s, i) => `<div class="st ${i <= idx ? 'on' : ''}"><i>${s[1]}</i>${s[2]}</div>`).join('')}</div>`;
      requestAnimationFrame(() => ($('.progress .bar', out).style.width = (88 * idx) / (steps.length - 1) + '%'));
    } catch (ex) {
      out.innerHTML = `<p class="form-error">${esc(ex.message)}</p>`;
    }
  });

  $('#yr').textContent = new Date().getFullYear();
  load();
})();
