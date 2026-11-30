// Ordering page: #menu -> #basket -> #details -> #done (browser Back works between steps)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };
  const session = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };

  // Hand-drawn product illustrations
  const ART = {
    'idly-batter': '<svg viewBox="0 0 80 60"><ellipse cx="22" cy="40" rx="17" ry="9" fill="#fff" stroke="#e6dcc4" stroke-width="2"/><path d="M5 40 q17 -22 34 0" fill="#fffdf6" stroke="#e6dcc4" stroke-width="2"/><ellipse cx="54" cy="38" rx="19" ry="10" fill="#fff" stroke="#e6dcc4" stroke-width="2"/><path d="M35 38 q19 -24 38 0" fill="#fffdf6" stroke="#e6dcc4" stroke-width="2"/><circle cx="50" cy="29" r="1.4" fill="#e6dcc4"/><circle cx="58" cy="31" r="1.2" fill="#e6dcc4"/><circle cx="20" cy="33" r="1.2" fill="#e6dcc4"/><path d="M48 14 q-4 -5 0 -10 M56 16 q-4 -5 0 -10" stroke="#cdbf9e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    'dosa-batter': '<svg viewBox="0 0 80 60"><path d="M6 44 L70 16 q6 6 2 14 L10 52 q-6 -2 -4 -8z" fill="#e3a447" stroke="#b5732a" stroke-width="2"/><path d="M14 46 L64 24" stroke="#f3d28a" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="46" r="9" fill="#fff" stroke="#e6dcc4" stroke-width="2"/><circle cx="66" cy="46" r="5" fill="#e9f0dc"/></svg>',
    'millet-dosa': '<svg viewBox="0 0 80 60"><circle cx="34" cy="34" r="22" fill="#b98a4a" stroke="#8a5f2a" stroke-width="2"/><g fill="#8a5f2a"><circle cx="26" cy="28" r="1.6"/><circle cx="38" cy="24" r="1.4"/><circle cx="42" cy="38" r="1.6"/><circle cx="28" cy="40" r="1.3"/><circle cx="34" cy="32" r="1.2"/></g><path d="M64 52 V18" stroke="#9c7a2a" stroke-width="2"/><g fill="#d9b44a"><ellipse cx="60" cy="22" rx="3" ry="5"/><ellipse cx="68" cy="26" rx="3" ry="5"/><ellipse cx="60" cy="32" rx="3" ry="5"/><ellipse cx="68" cy="36" rx="3" ry="5"/></g></svg>',
    chapati: '<svg viewBox="0 0 80 60"><ellipse cx="40" cy="40" rx="30" ry="12" fill="#e8c88f" stroke="#b98a4a" stroke-width="2"/><ellipse cx="40" cy="33" rx="30" ry="12" fill="#f1d7a4" stroke="#b98a4a" stroke-width="2"/><g fill="#c48f45"><circle cx="30" cy="31" r="2.2"/><circle cx="46" cy="29" r="1.8"/><circle cx="52" cy="36" r="2"/><circle cx="36" cy="37" r="1.5"/></g></svg>',
    poori: '<svg viewBox="0 0 80 60"><ellipse cx="28" cy="38" rx="20" ry="13" fill="#e9a94a" stroke="#b5732a" stroke-width="2"/><path d="M12 34 q16 -14 32 0" fill="#f4c46e"/><ellipse cx="54" cy="32" rx="19" ry="13" fill="#eeb455" stroke="#b5732a" stroke-width="2"/><path d="M39 28 q15 -13 30 0" fill="#f7cf80"/></svg>'
  };
  const art = (p) => (p.image ? `<img src="${esc(p.image)}" alt="">` : ART[p.id] || `<span class="o-emoji">${esc(p.emoji || '🥣')}</span>`);

  let products = [];
  let loaded = false;
  let settings = { deliveryCharge: 20, freeDeliveryAbove: 300, deliveryRadiusKm: 5, shopLat: 17.5167, shopLng: 78.386, address: '' };
  let cart = store.get('pr_cart', {}); // id -> qty
  let mode = store.get('pr_mode', 'delivery');
  let loc = null; // customer's GPS pin { lat, lng, km }
  let view = 'menu';

  // ---------- toast ----------
  let toastT;
  function toast(msg, bad) {
    const el = $('#toast'); el.textContent = msg; el.classList.toggle('bad', !!bad); el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- data ----------
  async function load() {
    try {
      const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error('bad response'); return r.json(); });
      const [p, s] = await Promise.all([get('/api/products'), get('/api/settings')]);
      if (!Array.isArray(p)) throw new Error('bad products');
      products = p; settings = { ...settings, ...s };
    } catch {
      $('#menuList').innerHTML = '<div class="o-loading">Could not load the menu. Please check your internet and refresh.</div>';
      return;
    }
    loaded = true;
    for (const id of Object.keys(cart)) if (!products.find((x) => x.id === id && x.available)) delete cart[id];
    store.set('pr_cart', cart);
    const r = settings.deliveryRadiusKm || 5;
    $('#headInfo').textContent = `🛵 Delivery within ${r} km of Nizampet · 💵 Cash on delivery`;
    $('#locStatus').textContent = `We deliver within ${r} km of Nizampet.`;
    $('#pickupAddr').textContent = settings.address ? `🏪 Pick up from: ${settings.address}` : '';
    route();
  }

  // ---------- money ----------
  const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
  function bill() {
    const items = Object.entries(cart).reduce((s, [id, q]) => { const p = products.find((x) => x.id === id); return s + (p ? p.price * q : 0); }, 0);
    const delivery = mode === 'delivery' && items > 0 && items < settings.freeDeliveryAbove ? settings.deliveryCharge : 0;
    return { items, delivery, total: items + delivery };
  }
  function billHtml() {
    const b = bill();
    const gap = settings.freeDeliveryAbove - b.items;
    return `<h2>Bill details</h2>
      <div class="o-bill"><span>Item total</span><b>${rupee(b.items)}</b></div>
      <div class="o-bill"><span>Delivery fee</span><b>${mode === 'pickup' ? '—' : b.delivery ? rupee(b.delivery) : '<em class="free">FREE</em>'}</b></div>
      ${mode === 'delivery' && gap > 0 ? `<p class="o-hint">Add ${rupee(gap)} more for free delivery</p>` : ''}
      <div class="o-bill o-topay"><span>To pay</span><b>${rupee(b.total)}</b></div>`;
  }

  // ---------- cart actions ----------
  function changeQty(id, d) {
    const p = products.find((x) => x.id === id); if (!p) return;
    const q = Math.max(0, Math.min(50, (cart[id] || 0) + d));
    if (q) cart[id] = q; else delete cart[id];
    store.set('pr_cart', cart);
    if (d > 0 && q === 1) toast(`${p.name} added`);
    render();
  }
  document.addEventListener('click', (e) => {
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
    if (inc) { e.preventDefault(); changeQty(inc.dataset.inc, 1); }
    if (dec) { e.preventDefault(); changeQty(dec.dataset.dec, -1); }
  });
  const stepper = (id, q) => `<div class="o-step"><button type="button" data-dec="${esc(id)}" aria-label="Remove one">−</button><span>${q}</span><button type="button" data-inc="${esc(id)}" aria-label="Add one">+</button></div>`;

  // ---------- renderers ----------
  function renderMenu() {
    if (!loaded) return;
    const list = $('#menuList');
    if (!products.length) { list.innerHTML = '<div class="o-loading">No products available right now.</div>'; return; }
    list.innerHTML = products.map((p) => {
      const q = cart[p.id] || 0;
      const control = !p.available ? '<span class="o-soldout">Sold out</span>'
        : q ? stepper(p.id, q) : `<button type="button" class="o-add" data-inc="${esc(p.id)}">ADD</button>`;
      return `<article class="o-item ${p.available ? '' : 'sold'}">
        <div class="o-info">
          ${p.tag ? `<span class="o-tag">${esc(p.tag)}</span>` : ''}
          <h3>${esc(p.name)}</h3>
          <div class="o-price">${rupee(p.price)} <span>· ${esc(p.unit)}</span></div>
          <p>${esc(p.desc)}</p>
          ${p.fewLeft ? `<span class="o-few">Only ${p.fewLeft} left</span>` : ''}
        </div>
        <div class="o-media"><div class="o-thumb">${art(p)}</div>${control}</div>
      </article>`;
    }).join('');
  }

  function lineHtml(id) {
    const p = products.find((x) => x.id === id); if (!p) return '';
    return `<div class="o-line"><div class="o-line-art">${art(p)}</div>
      <div class="o-line-info"><b>${esc(p.name)}</b><small>${esc(p.unit)}</small></div>
      ${stepper(id, cart[id])}<b class="o-line-total">${rupee(p.price * cart[id])}</b></div>`;
  }

  function renderSide() {
    const ids = Object.keys(cart);
    $('#sideBody').innerHTML = ids.length
      ? `${ids.map(lineHtml).join('')}<div class="o-sidebill">${billHtml()}</div><a href="#details" class="btn btn-primary full">Checkout →</a>`
      : '<div class="o-empty"><div>🧺</div><p>Your basket is empty.<br>Add some fresh batter!</p></div>';
  }

  function renderBasket() {
    $('#basketLines').innerHTML = Object.keys(cart).map(lineHtml).join('');
    $('#basketBill').innerHTML = billHtml();
  }

  function renderDetails() {
    $$('#checkout input[name=mode]').forEach((r) => (r.checked = r.value === mode));
    $('#deliveryFields').hidden = mode !== 'delivery';
    $('#pickupInfo').hidden = mode !== 'pickup';
    $('#detailsBill').innerHTML = billHtml();
    $('#placeOrder').textContent = `Place order · ${rupee(bill().total)}`;
  }

  function renderDone() {
    const o = session.get('pr_last_order');
    if (!o) return;
    $('#doneId').textContent = o.id;
    $('#doneItems').innerHTML = `${o.items.map((l) => `<div class="o-bill"><span>${esc(l.name)} × ${l.qty}</span><b>${rupee(l.price * l.qty)}</b></div>`).join('')}
      ${o.delivery ? `<div class="o-bill"><span>Delivery fee</span><b>${rupee(o.delivery)}</b></div>` : ''}
      <div class="o-bill o-topay"><span>Total · Cash on delivery</span><b>${rupee(o.total)}</b></div>`;
  }

  function renderChrome() {
    const n = count();
    $('#cartCount').textContent = n;
    const bar = $('#basketBar');
    bar.hidden = !(view === 'menu' && n > 0);
    bar.innerHTML = `<span class="o-bar-l"><b>${n} item${n === 1 ? '' : 's'}</b> · ${rupee(bill().items)}</span><span class="o-bar-r">View basket →</span>`;
    // progress
    const steps = ['basket', 'details', 'done'];
    $('#progress').hidden = view === 'menu';
    $$('#progress li').forEach((li) => {
      const i = steps.indexOf(li.dataset.step), cur = steps.indexOf(view);
      li.classList.toggle('on', i === cur);
      li.classList.toggle('done', i < cur);
    });
    const back = $('#progBack');
    back.hidden = view === 'done';
    back.href = view === 'details' ? '#basket' : '#menu';
    back.querySelector('span').textContent = view === 'details' ? 'Basket' : 'Menu';
    $('#headCart').hidden = view !== 'menu';
  }

  function render() {
    renderMenu();
    if (window.matchMedia('(min-width: 960px)').matches) renderSide();
    if (view === 'basket') renderBasket();
    if (view === 'details') renderDetails();
    if (view === 'done') renderDone();
    renderChrome();
  }

  // ---------- routing ----------
  function route() {
    let v = (location.hash || '#menu').slice(1);
    if (!['menu', 'basket', 'details', 'done'].includes(v)) v = 'menu';
    if (loaded && (v === 'basket' || v === 'details') && !count()) { history.replaceState(null, '', location.href.split('#')[0] + '#menu'); v = 'menu'; }
    if (v === 'done' && !session.get('pr_last_order')) { history.replaceState(null, '', location.href.split('#')[0] + '#menu'); v = 'menu'; }
    view = v;
    $$('.o-view').forEach((s) => (s.hidden = s.id !== 'view-' + v));
    document.body.dataset.view = v;
    window.scrollTo({ top: 0 });
    render();
    if (v === 'details') { const n = $('#checkout [name=name]'); if (!n.value) setTimeout(() => n.focus(), 200); }
  }
  // Back/forward may fire popstate without hashchange in some browsers — handle both (route is idempotent)
  let lastRouted = null;
  const onNav = () => { if (location.hash !== lastRouted) { lastRouted = location.hash; route(); } };
  window.addEventListener('hashchange', onNav);
  window.addEventListener('popstate', onNav);
  window.matchMedia('(min-width: 960px)').addEventListener('change', render);

  // ---------- details form ----------
  const saved = store.get('pr_customer', {});
  for (const k of ['name', 'phone', 'address']) if (saved[k]) $(`#checkout [name=${k}]`).value = saved[k];

  $('#checkout').addEventListener('change', (e) => {
    if (e.target.name === 'mode') { mode = e.target.value; store.set('pr_mode', mode); render(); }
  });

  function distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  const radiusKm = () => Number(settings.deliveryRadiusKm) || 5;

  $('#locBtn').addEventListener('click', () => {
    const st = $('#locStatus');
    if (!navigator.geolocation) { st.className = 'loc-status bad'; st.textContent = 'Location is not available here — please type your full address with a landmark.'; return; }
    st.className = 'loc-status'; st.textContent = '📍 Getting your location…';
    navigator.geolocation.getCurrentPosition((pos) => {
      const km = distanceKm(pos.coords.latitude, pos.coords.longitude, Number(settings.shopLat), Number(settings.shopLng));
      loc = { lat: pos.coords.latitude, lng: pos.coords.longitude, km };
      if (km > radiusKm()) {
        st.className = 'loc-status bad';
        st.textContent = `Sorry, you are ${km.toFixed(1)} km away. We deliver within ${radiusKm()} km of Nizampet — please choose "Pick up at shop".`;
      } else {
        st.className = 'loc-status ok';
        st.textContent = `✓ Location added (${km.toFixed(1)} km from our shop)`;
        $('#locBtn').textContent = '📍 Update my location';
      }
    }, (e) => {
      loc = null;
      st.className = 'loc-status bad';
      st.textContent = e.code === 1 ? "Location not allowed — that's okay, just type your full address with a landmark." : 'Could not get your location — please type your full address with a landmark.';
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });

  $('#checkout').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    body.mode = mode;
    body.items = Object.entries(cart).map(([id, qty]) => ({ id, qty }));
    const err = $('#formError');
    err.textContent = '';
    const fail = (m, field) => { err.textContent = m; if (field) $(`#checkout [name=${field}]`).focus(); };
    if (!body.items.length) return fail('Your basket is empty');
    if ((body.name || '').trim().length < 2) return fail('Please enter your name', 'name');
    body.phone = (body.phone || '').replace(/[\s-]/g, '');
    if (!/^\+?\d{10,13}$/.test(body.phone)) return fail('Please enter a valid 10-digit phone number', 'phone');
    if (mode === 'delivery' && (body.address || '').trim().length < 8) return fail('Please enter your full delivery address', 'address');
    if (mode === 'delivery' && loc && loc.km > radiusKm()) return fail(`Sorry, we deliver within ${radiusKm()} km of Nizampet. Please choose "Pick up at shop".`);
    if (mode === 'delivery' && loc) { body.lat = loc.lat; body.lng = loc.lng; }
    const btn = $('#placeOrder');
    btn.disabled = true; btn.textContent = 'Placing order…';
    try {
      const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || 'Could not place order. Please try again.');
      store.set('pr_customer', { name: body.name, phone: body.phone, address: body.address });
      const items = body.items.map((i) => { const p = products.find((x) => x.id === i.id); return { name: p.name, qty: i.qty, price: p.price }; });
      session.set('pr_last_order', { id: data.id, total: data.total, delivery: data.delivery, items });
      cart = {}; store.set('pr_cart', cart);
      location.hash = '#done';
      load(); // refresh stock
    } catch (ex) {
      fail(ex.message);
      load();
    } finally {
      btn.disabled = false;
      if (view === 'details') btn.textContent = `Place order · ${rupee(bill().total)}`;
    }
  });

  route();
  load();
})();
