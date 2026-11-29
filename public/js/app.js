/* ===== Daily Mart - Storefront SPA ===== */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const app = $('#app');

const state = {
  lang: localStorage.getItem('dm_lang') || 'bn',
  user: null,
  settings: {},
  categories: [],
  cart: JSON.parse(localStorage.getItem('dm_cart') || '[]'),
  coupon: null,
  wishlistIds: new Set(JSON.parse(localStorage.getItem('dm_wishlist') || '[]')),
  t: {}
};

// ---------- i18n ----------
async function loadLang() {
  try {
    state.t = await (await fetch('/api/i18n/' + state.lang)).json();
  } catch { state.t = {}; }
  document.documentElement.lang = state.lang === 'bn' ? 'bn' : 'en';
  $$('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (state.t[k]) el.textContent = state.t[k];
  });
  $('#search-input').placeholder = state.t.search_placeholder || 'Search...';
  const _lt = $('#lang-toggle'); if (_lt) _lt.querySelector('span').textContent = state.lang === 'bn' ? 'EN' : 'বাং';
}
function T(k, vars) {
  let s = state.t[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
}
const L = (bn, en) => state.lang === 'en' ? (en || bn) : (bn || en);
const money = n => (state.settings.currency || '৳') + ' ' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => d ? new Date(d.replace(' ', 'T')).toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// ---------- API ----------
async function api(url, opts = {}) {
  const r = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...opts,
    body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'error'), { status: r.status, data });
  return data;
}

// ---------- Toast ----------
function toast(msg, isErr) {
  const el = $('#toast');
  el.textContent = msg; el.className = 'toast' + (isErr ? ' err' : '');
  setTimeout(() => el.classList.add('hidden'), 2600);
  requestAnimationFrame(() => el.classList.remove('hidden'));
}

// ---------- Cart ----------
function saveCart() { localStorage.setItem('dm_cart', JSON.stringify(state.cart)); updateBadges(); }
function cartCount() { return state.cart.reduce((a, c) => a + c.qty, 0); }
function cartSubtotal() { return state.cart.reduce((a, c) => a + c.price * c.qty, 0); }
function updateBadges() {
  const c = cartCount(), w = state.wishlistIds.size;
  $('#cart-count').textContent = c; $('#cart-count').classList.toggle('hidden', !c);
  $('#wish-count').textContent = w; $('#wish-count').classList.toggle('hidden', !w);
}
function addToCart(productId, qty = 1, silent) {
  const existing = state.cart.find(c => c.id === productId);
  if (existing) existing.qty = Math.min(existing.qty + qty, 99);
  else {
    // fetch product info lazily — caller usually has it; store minimal
    state.cart.push({ id: productId, qty, name: '', price: 0, image: '', slug: '' });
  }
  saveCart();
  if (!silent) toast(T('product_added'));
  hydrateCartPrices();
}
async function hydrateCartPrices() {
  for (const item of state.cart) {
    if (!item.price) {
      try {
        const p = await api('/api/products/' + item.id + '?lang=' + state.lang);
        item.name = p.name; item.price = p.final_price || p.price; item.image = p.image; item.slug = p.slug;
      } catch { item.name = 'Product #' + item.id; }
    }
  }
  saveCart();
  renderCartDrawer();
}
function changeQty(id, delta) {
  const it = state.cart.find(c => c.id === id);
  if (!it) return;
  it.qty += delta;
  if (it.qty <= 0) state.cart = state.cart.filter(c => c.id !== id);
  saveCart(); renderCartDrawer(); renderCartPage && renderCartPage();
}
function removeFromCart(id) {
  state.cart = state.cart.filter(c => c.id !== id);
  state.coupon = null; saveCart(); renderCartDrawer(); renderCartPage && renderCartPage();
}
function renderCartDrawer() {
  const box = $('#cart-items'), foot = $('#cart-foot');
  if (!box) return;
  if (!state.cart.length) { box.innerHTML = `<div class="empty"><div class="big">🛒</div><p>${T('cart_empty')}</p></div>`; foot.innerHTML = ''; return; }
  box.innerHTML = state.cart.map(c => `
    <div class="ci">
      <img src="${esc(c.image || '/img/placeholder.svg')}" onerror="this.src='/img/placeholder.svg'">
      <div>
        <div class="nm"><a href="#/product/${c.slug || c.id}">${esc(c.name || 'Product')}</a></div>
        <div class="pr">${money(c.price)}</div>
        <div class="qty-mini" style="margin-top:6px">
          <button onclick="changeQty(${c.id},-1)">−</button><span>${c.qty}</span><button onclick="changeQty(${c.id},1)">+</button>
          <button class="rm" onclick="removeFromCart(${c.id})">${T('remove')}</button>
        </div>
      </div>
      <div class="pr">${money(c.price * c.qty)}</div>
    </div>`).join('');
  const sub = cartSubtotal();
  foot.innerHTML = `
    <div class="summary-row"><span>${T('subtotal')}</span><b>${money(sub)}</b></div>
    <a href="#/cart" class="btn primary btn-block" style="margin-top:10px">${T('cart')} — ${money(sub)}</a>
    <a href="#/checkout" class="btn buy btn-block" style="margin-top:8px">${T('checkout')}</a>`;
}

// ---------- Wishlist ----------
function toggleWishlist(id) {
  if (!state.user) { openAuth('login'); return toast(T('login_to_continue'), true); }
  const has = state.wishlistIds.has(id);
  api(has ? `/api/wishlist/${id}` : `/api/wishlist/${id}`, { method: has ? 'DELETE' : 'POST' })
    .then(() => {
      has ? state.wishlistIds.delete(id) : state.wishlistIds.add(id);
      localStorage.setItem('dm_wishlist', JSON.stringify([...state.wishlistIds]));
      updateBadges(); toast(has ? T('removed_from_wishlist') : T('added_to_wishlist'));
      if (location.hash.startsWith('#/product/')) route();
      if (location.hash === '#/wishlist') route();
    }).catch(e => toast(e.message, true));
}

// ---------- Product card ----------
function productCard(p) {
  const price = p.final_price ?? p.price;
  const was = p.sale_price && p.sale_price < p.price ? p.price : null;
  const badge = p.discount > 0 ? `<span class="badge-tag sale">-${p.discount}%</span>` : (p.is_new ? `<span class="badge-tag new">${T('new_badge')}</span>` : '');
  const low = p.stock > 0 && p.stock <= 5 ? `<div class="stock-note low">${T('low_stock')}: ${p.stock}</div>` : '';
  const oos = p.stock <= 0 ? `<div class="stock-note">${T('out_of_stock')}</div>` : '';
  return `<div class="prod-card">
    <a href="#/product/${p.slug || p.id}" class="prod-img">
      ${badge}
      <img src="${esc(p.image || '/img/placeholder.svg')}" loading="lazy" onerror="this.src='/img/placeholder.svg'">
    </a>
    <button class="wish-btn ${state.wishlistIds.has(p.id) ? 'active' : ''}" onclick="toggleWishlist(${p.id})" title="Wishlist">${state.wishlistIds.has(p.id) ? '❤️' : '🤍'}</button>
    <div class="prod-body">
      <div class="prod-cat">${esc(p.category_name || '')}</div>
      <a href="#/product/${p.slug || p.id}" class="prod-name">${esc(p.name)}</a>
      <div class="prod-price">
        <div class="price-row"><span class="price-now">${money(price)}</span>${was ? `<span class="price-was">${money(was)}</span>` : ''}</div>
        ${p.discount > 0 ? `<span class="discount-tag">-${p.discount}%</span>` : ''}
        ${low}${oos}
      </div>
      <div class="prod-actions">
        <button class="btn outline" onclick="addToCart(${p.id},1)">${T('add_to_cart')}</button>
        <button class="btn buy" onclick="buyNow(${p.id})">${T('buy_now')}</button>
      </div>
    </div>
  </div>`;
}
function buyNow(id) {
  addToCart(id, 1, true); location.hash = '#/checkout';
}
function productRow(list) {
  if (!list || !list.length) return `<div class="empty"><div class="big">📦</div><p>${T('no_products')}</p></div>`;
  return `<div class="prod-grid">${list.map(productCard).join('')}</div>`;
}
function section(title, sub, list, link, linkText) {
  if (!list || !list.length) return '';
  return `<section class="section"><div class="container">
    <div class="section-head"><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
    ${link ? `<a class="view-all" href="${link}">${linkText || T('view_all')} →</a>` : ''}</div>
    ${productRow(list)}</div></section>`;
}

// ---------- Views ----------
async function viewHome() {
  app.innerHTML = `<div class="loading-space" style="padding:80px;text-align:center">${T('loading')}</div>`;
  const langQ = '?lang=' + state.lang;
  const [all, cats, morning, live] = await Promise.all([
    api('/api/products' + langQ + '&limit=50').catch(() => ({ products: [] })),
    api('/api/categories?lang=' + state.lang).catch(() => []),
    api('/api/products' + langQ + '&morning=1&limit=12').catch(() => ({ products: [] })),
    api('/api/live?lang=' + state.lang).catch(() => ({ enabled: false }))
  ]);
  const lp = live.product;
  app.innerHTML = `
    ${live.enabled ? `<section class="section" style="padding-top:8px"><div class="container">
      <div class="live-inline">
        <div class="live-inline-head"><span class="live-dot"></span> ${T('live_now')} — ${T('morning_products')}</div>
        <video src="${esc(live.video)}" autoplay muted loop playsinline controls style="width:100%;border-radius:12px;background:#000;max-height:55vh"></video>
        ${lp ? `<div class="live-product" style="margin-top:10px">
          <img src="${esc(lp.image || '/img/icon.svg')}" alt="">
          <div class="live-product-info">
            <b>${esc(lp.name)}</b>
            <div class="prod-price"><span class="now">${money(lp.final_price)}</span>${lp.discount ? `<span class="was">${money(lp.price)}</span><span class="off">-${lp.discount}%</span>` : ''}</div>
            <div style="display:flex;gap:8px;margin-top:8px">
              <button class="btn primary btn-sm" onclick="liveBuy(${lp.id})">${T('order_now')}</button>
              <a class="btn ghost btn-sm" href="#/product/${lp.slug || lp.id}">${T('details')}</a>
            </div>
          </div>
        </div>` : ''}
      </div></div></section>` : ''}
    ${morning.products.length ? `<section class="section"><div class="container">
      <div class="section-head"><h2>🌅 ${T('morning_products')}</h2></div>
      ${productRow(morning.products)}</div></section>` : ''}
    <section class="section"><div class="container">
      <div class="section-head"><div></div></div>
      ${productRow(all.products)}</div></section>`;
}
let heroTimer, heroIdx = 0;
function initHero(n) {
  clearInterval(heroTimer); heroIdx = 0;
  const track = $('#hero-track'); if (!track) return;
  track.style.transform = 'translateX(0)';
  if (n > 1) heroTimer = setInterval(() => goSlide((heroIdx + 1) % n), 5000);
}
function goSlide(i) {
  heroIdx = i;
  const track = $('#hero-track'); if (!track) return;
  track.style.transform = `translateX(-${i * 100}%)`;
  $$('#hero .hero-dots button').forEach((b, j) => b.classList.toggle('on', j === i));
}

async function viewShop(params) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const sp = new URLSearchParams(q);
  const filters = {
    category: sp.get('category') || '', search: sp.get('q') || '',
    sort: sp.get('sort') || '', min: sp.get('min') || '', max: sp.get('max') || '',
    discount: sp.get('discount') || '', featured: sp.get('featured') || '',
    page: parseInt(sp.get('page')) || 1
  };
  app.innerHTML = `<div class="container" style="padding:24px 16px"><div class="loading-space" style="padding:60px;text-align:center">${T('loading')}</div></div>`;
  const qs = new URLSearchParams({ lang: state.lang, limit: 12, page: filters.page });
  if (filters.category) qs.set('category', filters.category);
  if (filters.search) qs.set('search', filters.search);
  if (filters.sort) qs.set('sort', filters.sort);
  if (filters.min) qs.set('min', filters.min);
  if (filters.max) qs.set('max', filters.max);
  if (filters.discount) qs.set('discount', '1');
  if (filters.featured) qs.set('featured', '1');
  const data = await api('/api/products?' + qs).catch(() => ({ products: [], total: 0 }));
  const sortMap = { new: 'newest', popular: 'popular', price_asc: 'price_low', price_desc: 'price_high', name: 'price_asc' };
  const pages = Math.ceil(data.total / 12);

  app.innerHTML = `<div class="container" style="padding:24px 16px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${T('shop')}</b>${filters.search ? ` / ${T('search_results')}: "${esc(filters.search)}"` : ''}</div>
    <div class="shop-layout">
      <aside class="filter-box">
        <h4>${T('categories')}</h4>
        <label><input type="radio" name="fcat" value="" ${!filters.category ? 'checked' : ''} onchange="applyFilters()"> ${T('all')}</label>
        ${state.categories.map(c => `<label><input type="radio" name="fcat" value="${c.id}" ${String(c.id) === filters.category ? 'checked' : ''} onchange="applyFilters()"> ${esc(c.name)}</label>`).join('')}
      </aside>
      <div>
        <div class="shop-toolbar">
          <select class="sort-sel" id="sort-sel" onchange="applyFilters()">
            <option value="">${T('sort_by')}: ${T('relevance')}</option>
            <option value="newest" ${filters.sort === 'newest' ? 'selected' : ''}>${T('newest')}</option>
            <option value="popular" ${filters.sort === 'popular' ? 'selected' : ''}>${T('best_selling')}</option>
            <option value="price_asc" ${filters.sort === 'price_asc' ? 'selected' : ''}>${T('price_low')}</option>
            <option value="price_desc" ${filters.sort === 'price_desc' ? 'selected' : ''}>${T('price_high')}</option>
            <option value="name" ${filters.sort === 'name' ? 'selected' : ''}>${T('price_asc')}</option>
          </select>
          ${filters.discount ? `<span class="discount-tag">-${T('on_sale')}</span>` : ''}
        </div>
        ${productRow(data.products)}
        ${pages > 1 ? `<div class="pagination">
          <button ${filters.page <= 1 ? 'disabled' : ''} onclick="goPage(${filters.page - 1})">‹</button>
          ${Array.from({ length: Math.min(pages, 7) }, (_, i) => {
            let p = i + 1;
            if (pages > 7) p = filters.page <= 4 ? i + 1 : filters.page >= pages - 3 ? pages - 6 + i : filters.page - 3 + i;
            return `<button class="${p === filters.page ? 'on' : ''}" onclick="goPage(${p})">${p}</button>`;
          }).join('')}
          <button ${filters.page >= pages ? 'disabled' : ''} onclick="goPage(${filters.page + 1})">›</button>
        </div>` : ''}
      </div>
    </div></div>`;
  // restore checked radio for category
  const cat = document.querySelector(`input[name=fcat][value="${filters.category}"]`);
  if (cat) cat.checked = true;
}
function shopQuery(extra = {}) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const sp = new URLSearchParams(q);
  const cat = document.querySelector('input[name=fcat]:checked');
  const params = {
    category: cat ? cat.value : '', search: sp.get('q') || '',
    sort: $('#sort-sel') ? $('#sort-sel').value : (sp.get('sort') || ''),
    min: $('#f-min') ? $('#f-min').value : '', max: $('#f-max') ? $('#f-max').value : '',
    discount: sp.get('discount') || '', featured: sp.get('featured') || '',
    page: 1, ...extra
  };
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) out.set(k, v);
  return out.toString();
}
function applyFilters() { location.hash = '#/shop' + (shopQuery() ? '?' + shopQuery() : ''); }
function clearFilters() { location.hash = '#/shop'; }
function goPage(p) {
  const qs = shopQuery(); const sp = new URLSearchParams(qs); sp.set('page', p);
  location.hash = '#/shop?' + sp.toString();
}

async function viewCategories() {
  const cats = state.categories.length ? state.categories : await api('/api/categories?lang=' + state.lang).catch(() => []);
  app.innerHTML = `<div class="container" style="padding:24px 16px;max-width:640px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${T('categories')}</b></div>
    <h2 style="margin-bottom:18px">${T('categories')}</h2>
    <div class="cat-list-page">
      <a class="cat-list-item" href="#/shop"><span class="ci-ic">🛒</span><span>${T('all')}</span><span class="ci-arrow">›</span></a>
      ${cats.map(c => `<a class="cat-list-item" href="#/category/${c.id}">
        <span class="ci-ic">${c.image ? `<img src="${esc(c.image)}" style="width:34px;height:34px;object-fit:cover;border-radius:8px">` : '🛍️'}</span>
        <span>${esc(c.name)}${c.product_count ? ` <small style="color:var(--muted)">(${c.product_count})</small>` : ''}</span>
        <span class="ci-arrow">›</span></a>`).join('')}
    </div></div>`;
}
async function viewCategory(id) {
  const cat = state.categories.find(c => String(c.id) === String(id));
  app.innerHTML = `<div class="container" style="padding:24px 16px"><div class="crumbs"><a href="#/">${T('home')}</a> / <a href="#/shop">${T('shop')}</a> / <b>${esc(cat ? cat.name : '')}</b></div>
    <h2 style="margin-bottom:16px">${esc(cat ? cat.name : T('category_products'))}</h2><div class="loading-space" style="padding:60px;text-align:center">${T('loading')}</div></div>`;
  const qs = new URLSearchParams({ lang: state.lang, category: id, limit: 48 });
  const data = await api('/api/products?' + qs).catch(() => ({ products: [] }));
  $('.loading-space').outerHTML = productRow(data.products);
}

async function viewProduct(id) {
  app.innerHTML = `<div class="container" style="padding:40px 16px;text-align:center">${T('loading')}</div>`;
  const p = await api(`/api/products/${id}?lang=${state.lang}`).catch(() => null);
  if (!p) { app.innerHTML = `<div class="container"><div class="empty"><div class="big">❓</div><p>${T('page_not_found')}</p><a class="btn primary" href="#/">${T('back_to_home')}</a></div></div>`; return; }
  const price = p.final_price ?? p.price;
  const was = p.sale_price && p.sale_price < p.price ? p.price : null;
  const imgs = p.images && p.images.length ? p.images : ['/img/placeholder.svg'];
  const inWish = state.wishlistIds.has(p.id);
  const stars = '★'.repeat(Math.round(p.avg_rating || 0)) + '☆'.repeat(5 - Math.round(p.avg_rating || 0));

  app.innerHTML = `<div class="container" style="padding:20px 16px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <a href="#/shop">${T('shop')}</a>${p.category_name ? ` / <a href="#/category/${p.category_id}">${esc(p.category_name)}</a>` : ''} / <b>${esc(p.name)}</b></div>
    <div class="pd-layout">
      <div class="pd-gallery">
        <div class="pd-main-img"><img id="main-img" src="${esc(imgs[0])}" onerror="this.src='/img/placeholder.svg'"></div>
        ${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((im, i) => `<img src="${esc(im)}" class="${i === 0 ? 'on' : ''}" onclick="setMainImg('${esc(im)}',this)">`).join('')}</div>` : ''}
      </div>
      <div class="pd-info">
        <h1>${esc(p.name)}</h1>
        <div class="pd-sku">SKU: ${esc(p.sku || '—')} · ${esc(p.category_name || '')}</div>
        <div class="pd-rating"><span class="stars">${stars}</span> ${p.avg_rating || 0} (${p.review_count || 0} ${T('reviews') || 'reviews'})</div>
        <div class="pd-price-box">
          <span class="now">${money(price)}</span>
          ${was ? `<span class="was">${money(was)}</span><span class="save">${T('save')} ${money(was - price)}</span>` : ''}
          ${p.discount ? `<span class="discount-tag" style="margin-left:10px">-${p.discount}%</span>` : ''}
        </div>
        <div class="stock-note ${p.stock <= 5 ? 'low' : ''}">${p.stock > 0 ? (p.stock <= 5 ? T('only_left', { n: p.stock }) : T('in_stock') + ' (' + p.stock + ')') : T('out_of_stock')}</div>
        <div class="qty-row">
          <span>${T('quantity')}:</span>
          <div class="qty-ctrl"><button onclick="pdQty(-1)">−</button><input id="pd-qty" value="1" readonly><button onclick="pdQty(1)">+</button></div>
        </div>
        <div class="pd-actions">
          <button class="btn outline" style="flex:0 0 auto" onclick="toggleWishlist(${p.id})">${inWish ? '❤️' : '🤍'} ${T('wishlist')}</button>
          <button class="btn primary" onclick="pdAddCart(${p.id})" ${p.stock <= 0 ? 'disabled' : ''}>${T('add_to_cart')}</button>
          <button class="btn buy" onclick="pdBuyNow(${p.id})" ${p.stock <= 0 ? 'disabled' : ''}>${T('buy_now')}</button>
        </div>
        <div class="pd-meta">
          <div><b>${T('stock')}</b>${p.stock > 0 ? p.stock : T('out_of_stock')}</div>
          <div><b>${T('sku')}</b>${esc(p.sku || '—')}</div>
          <div><b>${T('category')}</b>${esc(p.category_name || '—')}</div>
          <div><b>${T('payment_method')}</b>${T('cod')} + ${T('bkash')}/${T('nagad')}</div>
        </div>
        <div class="pd-desc">
          <h3>${T('description')}</h3>
          <div>${(p.desc || '').replace(/\n/g, '<br>') || '<i>' + T('no_data') + '</i>'}</div>
        </div>
      </div>
    </div>
    <div class="rev-section">
      <h3 style="margin-bottom:14px">${T('customer_reviews')} (${p.review_count || 0})</h3>
      <div class="rev-form">
        <b>${T('write_review')}</b>
        <div class="star-input" id="star-input">★★★★★</div>
        <textarea id="rev-text" placeholder="${T('write_review')}..."></textarea>
        <button class="btn primary" onclick="submitReview(${p.id})">${T('submit')}</button>
      </div>
      <div id="rev-list">${(p.reviews || []).map(r => revHtml(r)).join('') || `<div class="empty" style="padding:30px"><p>${T('no_reviews_yet')}</p></div>`}</div>
    </div>
    ${p.related && p.related.length ? `<section class="section" style="padding-left:0;padding-right:0"><div class="section-head"><h2>${T('related_products')}</h2></div>${productRow(p.related)}</section>` : ''}
  </div>`;
  window._pdQty = 1;
}
function revHtml(r) {
  return `<div class="rev-item"><div class="rev-head"><span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><span>${esc(r.customer_name)}</span></div>
  <p>${esc(r.comment)}</p><div style="font-size:.78rem;color:var(--muted);margin-top:6px">${fmtDate(r.created_at)}</div></div>`;
}
function setMainImg(src, el) {
  $('#main-img').src = src;
  $$('.pd-thumbs img').forEach(i => i.classList.remove('on'));
  el.classList.add('on');
}
function pdQty(d) {
  window._pdQty = Math.max(1, (window._pdQty || 1) + d);
  $('#pd-qty').value = window._pdQty;
}
function pdAddCart(id) {
  const qty = window._pdQty || 1;
  for (let i = 0; i < qty; i++) addToCart(id, 1, true);
  toast(T('product_added')); hydrateCartPrices();
}
function pdBuyNow(id) { addToCart(id, window._pdQty || 1, true); hydrateCartPrices().then(() => location.hash = '#/checkout'); }
let revRating = 5;
function submitReview(pid) {
  if (!state.user) return openAuth('login');
  const comment = $('#rev-text').value.trim();
  api('/api/reviews', { method: 'POST', body: { product_id: pid, rating: revRating, comment } })
    .then(() => { toast(T('review_thanks')); viewProduct(pid); })
    .catch(e => toast(e.message, true));
}

// ---------- Cart page ----------
async function viewCart() {
  await hydrateCartPrices();
  renderCartPage();
}
function renderCartPage() {
  const sub = cartSubtotal();
  const delivery = estimateDelivery(sub);
  const total = sub + delivery - (state.coupon ? state.coupon.discount : 0);
  app.innerHTML = `<div class="container" style="padding:24px 16px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${T('cart')}</b></div>
    ${!state.cart.length ? `<div class="empty"><div class="big">🛒</div><p>${T('cart_empty')}</p><a class="btn primary" href="#/shop">${T('continue_shopping')}</a></div>` : `
    <h2 style="margin-bottom:16px">${T('cart')} (${cartCount()} ${T('items')})</h2>
    <div class="cart-layout">
      <div class="cart-table">
        ${state.cart.map(c => `<div class="cart-item">
          <img src="${esc(c.image || '/img/placeholder.svg')}" onerror="this.src='/img/placeholder.svg'">
          <div>
            <div class="ci-name"><a href="#/product/${c.slug || c.id}">${esc(c.name)}</a></div>
            <div class="ci-price">${money(c.price)}</div>
            <div class="qty-mini" style="margin-top:8px">
              <button onclick="changeQty(${c.id},-1)">−</button><span>${c.qty}</span><button onclick="changeQty(${c.id},1)">+</button>
            </div>
          </div>
          <div class="ci-total"><b>${money(c.price * c.qty)}</b><br><button class="rm" onclick="removeFromCart(${c.id})">${T('remove')}</button></div>
        </div>`).join('')}
      </div>
      <div class="summary-box">
        <h3 style="margin-bottom:10px">${T('order_summary')}</h3>
        <div class="summary-row"><span>${T('subtotal')}</span><b>${money(sub)}</b></div>
        <div class="summary-row"><span>${T('delivery')}</span><b id="del-charge">${money(delivery)}</b></div>
        ${state.coupon ? `<div class="summary-row"><span>${T('discount')} (${esc(state.coupon.code)})</span><b style="color:var(--success)">- ${money(state.coupon.discount)}</b></div>` : ''}
        <div class="summary-row total"><span>${T('total')}</span><span>${money(Math.max(0, total))}</span></div>
        <div class="coupon-row">
          <input id="coupon-input" placeholder="${T('enter_coupon')}">
          <button class="btn outline sm" onclick="applyCoupon()">${T('apply_coupon')}</button>
        </div>
        <div id="coupon-msg" class="form-msg"></div>
        <a href="#/checkout" class="btn primary btn-block" style="margin-top:12px">${T('checkout')}</a>
        <a href="#/shop" class="btn ghost btn-block" style="margin-top:8px">${T('continue_shopping')}</a>
      </div>
    </div>`}`;
}
function estimateDelivery(subtotal) {
  const s = state.settings;
  // rough estimate: inside Dhaka assumed; refine at checkout by district
  const freeMin = Number(s.free_delivery_min || 0);
  if (freeMin > 0 && subtotal >= freeMin) return 0;
  return Number(s.delivery_inside_dhaka || 60);
}
async function applyCoupon() {
  const code = $('#coupon-input').value.trim();
  if (!code) return;
  try {
    const r = await api('/api/coupons/validate', { method: 'POST', body: { code, subtotal: cartSubtotal() } });
    state.coupon = r; $('#coupon-msg').textContent = T('coupon_applied') + ` (-${money(r.discount)})`;
    $('#coupon-msg').className = 'form-msg ok';
    renderCartPage();
  } catch (e) {
    $('#coupon-msg').textContent = e.data && e.data.min_order ? `${T('min_order')}: ${money(e.data.min_order)}` : T('invalid_coupon');
    $('#coupon-msg').className = 'form-msg err';
  }
}

// ---------- Checkout ----------
async function viewCheckout() {
  await hydrateCartPrices();
  if (!state.cart.length) { location.hash = '#/cart'; return; }
  const s = state.settings;
  const pays = [
    { id: 'cod', label: T('cod'), logo: 'COD', on: s.enable_cod !== '0' },
    { id: 'bkash', label: 'bKash', logo: 'bKash', on: s.enable_bkash !== '0' },
    { id: 'nagad', label: 'Nagad', logo: 'Nagad', on: s.enable_nagad !== '0' },
    { id: 'rocket', label: 'Rocket', logo: 'Rocket', on: s.enable_rocket !== '0' },
    { id: 'card', label: T('card'), logo: 'CARD', on: s.enable_card === '1' }
  ].filter(p => p.on);
  let addresses = [];
  if (state.user) addresses = await api('/api/addresses').catch(() => []);
  const sub = cartSubtotal();

  app.innerHTML = `<div class="container" style="padding:24px 16px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <a href="#/cart">${T('cart')}</a> / <b>${T('checkout')}</b></div>
    <h2 style="margin-bottom:16px">${T('checkout')}</h2>
    ${!state.user ? `<div class="form-card" style="background:#fff8e1;border-color:#ffe0a3">
      <b>${T('login_to_continue')}</b> — <a href="javascript:void" onclick="openAuth('login')" style="color:var(--primary)">${T('login')}</a> / <a href="javascript:void" onclick="openAuth('register')" style="color:var(--primary)">${T('register')}</a>
      <span style="color:var(--muted);font-size:.85rem"> (${T('allow_guest_checkout') || 'অতিথি অর্ডারও সম্ভব'})</span>
    </div>` : ''}
    <div class="checkout-grid">
      <div>
        <div class="form-card">
          <h3>📍 ${T('delivery_address')}</h3>
          ${addresses.length ? `<div style="margin-bottom:14px">
            <label style="font-size:.85rem">${T('saved_addresses')}</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
              ${addresses.map(a => `<button class="btn sm ${a.is_default ? 'primary' : 'ghost'}" onclick="fillAddr(${a.id})">${esc(a.label)} — ${esc(a.address).slice(0, 30)}…</button>`).join('')}
            </div></div>` : ''}
          <div class="form-grid">
            <div class="field full"><label>${T('full_name')} *</label><input id="co-name" value="${esc(state.user ? state.user.name : '')}"></div>
            <div class="field"><label>${T('mobile_number')} *</label><input id="co-phone" value="${esc(state.user ? (state.user.phone || '') : '')}" placeholder="01XXXXXXXXX"></div>
            <div class="field"><label>${T('district')}</label>
              <select id="co-district"><option value="">${T('select_district')}</option>${districts.map(d => `<option>${d}</option>`).join('')}</select></div>
            <div class="field full"><label>${T('address')} *</label><textarea id="co-address" rows="2" placeholder="${T('address')}"></textarea></div>
            <div class="field"><label>${T('upazila')}</label><input id="co-upazila"></div>
            <div class="field"><label>${T('note')}</label><input id="co-note"></div>
          </div>
        </div>
        <div class="form-card">
          <h3>💳 ${T('payment_method')}</h3>
          <div class="pay-methods" id="pay-methods">
            ${pays.map((p, i) => `<label class="pay-method ${i === 0 ? 'sel' : ''}">
              <input type="radio" name="pay" value="${p.id}" ${i === 0 ? 'checked' : ''} onchange="document.querySelectorAll('.pay-method').forEach(x=>x.classList.remove('sel'));this.closest('.pay-method').classList.add('sel')">
              <span class="pay-badge">${p.logo}</span><b>${p.label}</b>
            </label>`).join('')}
          </div>
        </div>
      </div>
      <div class="summary-box" style="position:static">
        <h3 style="margin-bottom:12px">${T('order_summary')}</h3>
        ${state.cart.map(c => `<div class="summary-row"><span>${esc(c.name)} × ${c.qty}</span><b>${money(c.price * c.qty)}</b></div>`).join('')}
        <div class="summary-row"><span>${T('subtotal')}</span><b>${money(sub)}</b></div>
        <div class="summary-row"><span>${T('delivery')} <small id="del-hint" style="color:var(--muted)"></small></span><b id="co-delivery">—</b></div>
        ${state.coupon ? `<div class="summary-row"><span>${T('discount')}</span><b style="color:var(--success)">- ${money(state.coupon.discount)}</b></div>` : ''}
        <div class="summary-row total"><span>${T('total')}</span><span id="co-total">—</span></div>
        <button class="btn primary btn-block" style="margin-top:14px;padding:14px;font-size:1rem" onclick="placeOrder()">${T('place_order')}</button>
        <div id="order-msg" class="form-msg"></div>
      </div>
    </div></div>`;
  window._addresses = addresses;
  updateDeliveryPreview();
  $('#co-district').addEventListener('change', updateDeliveryPreview);
  $('#co-address').addEventListener('input', updateDeliveryPreview);
}
function updateDeliveryPreview() {
  const dist = $('#co-district')?.value || '', addr = $('#co-address')?.value || '';
  const inside = /ঢাকা|dhaka/i.test(dist + ' ' + addr);
  const s = state.settings;
  const charge = inside ? Number(s.delivery_inside_dhaka || 60) : Number(s.delivery_outside_dhaka || 120);
  const freeMin = Number(s.free_delivery_min || 0);
  const sub = cartSubtotal();
  const delivery = (freeMin > 0 && sub >= freeMin) ? 0 : charge;
  const el = $('#co-delivery'); if (el) el.textContent = delivery === 0 ? T('free_delivery_note') : money(delivery);
  const hint = $('#del-hint'); if (hint) hint.textContent = inside ? `(${T('delivery_inside')})` : `(${T('delivery_outside')})`;
  const tot = $('#co-total');
  if (tot) tot.textContent = money(Math.max(0, sub + delivery - (state.coupon ? state.coupon.discount : 0)));
  window._delivery = delivery;
}
function fillAddr(id) {
  const a = (window._addresses || []).find(x => x.id === id); if (!a) return;
  $('#co-name').value = a.name; $('#co-phone').value = a.phone;
  $('#co-address').value = a.address; $('#co-district').value = a.district || '';
  $('#co-upazila').value = a.upazila || '';
  updateDeliveryPreview();
}
async function placeOrder() {
  const name = $('#co-name').value.trim(), phone = $('#co-phone').value.trim(),
        address = $('#co-address').value.trim();
  if (!name || !phone || !address) return showMsg('order-msg', T('required_fields'), true);
  if (!/^01[3-9]\d{8}$/.test(phone)) return showMsg('order-msg', T('invalid_phone'), true);
  const pay = document.querySelector('input[name=pay]:checked')?.value || 'cod';
  const items = state.cart.map(c => ({ product_id: c.id, qty: c.qty }));
  const defAddr = (window._addresses || []).find(a => a.is_default);
  try {
    const r = await api('/api/orders', { method: 'POST', body: {
      items, customer_name: name, phone, address,
      district: $('#co-district').value, upazila: $('#co-upazila').value,
      note: $('#co-note').value, payment_method: pay,
      coupon_code: state.coupon ? state.coupon.code : '',
      address_id: defAddr ? defAddr.id : undefined
    }});
    state.cart = []; state.coupon = null; saveCart(); hydrateCartPrices();
    location.hash = '#/order-success/' + r.order_no;
  } catch (e) {
    showMsg('order-msg', e.message === 'invalid_phone' ? T('invalid_phone') : (e.message || T('server_error')), true);
  }
}
function showMsg(id, msg, isErr) {
  const el = document.getElementById(id); if (!el) return;
  el.textContent = msg; el.className = 'form-msg ' + (isErr ? 'err' : 'ok');
}

async function viewOrderSuccess(no) {
  let order = null;
  if (state.user) order = await api('/api/orders/mine/' + no).catch(() => null);
  if (!order) order = await api('/api/orders/track?order_no=' + no + '&phone=' + (prompt(T('enter_order_no')) || '')).catch(() => null);
  app.innerHTML = `<div class="container" style="padding:50px 16px;max-width:640px">
    <div class="form-card" style="text-align:center">
      <div style="font-size:3.5rem">✅</div>
      <h2 style="color:var(--success);margin:10px 0">${T('order_placed_success')}</h2>
      <p>${T('order_no_label')}: <b style="color:var(--primary);font-size:1.2rem">${esc(no)}</b></p>
      <p style="color:var(--muted)">${T('we_will_call')}</p>
      ${order ? `<div class="summary-row" style="max-width:320px;margin:14px auto"><span>${T('total')}</span><b>${money(order.total)}</b></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap">
        <a class="btn primary" href="#/track">${T('track_order')}</a>
        <a class="btn ghost" href="#/shop">${T('continue_shopping')}</a>
      </div>
    </div></div>`;
}

// ---------- Account ----------
async function viewAccount(sub) {
  if (!state.user) { openAuth('login'); location.hash = '#/'; return; }
  sub = sub || '';
  const menu = [
    ['', T('my_profile')], ['orders', T('my_orders')], ['wishlist', T('my_wishlist')],
    ['addresses', T('addresses')], ['track', T('track_order')], ['messages', T('messages')], ['password', T('change_password')]
  ];
  let content = '';
  if (sub === 'orders') content = await ordersHtml();
  else if (sub === 'wishlist') content = await wishlistHtml();
  else if (sub === 'addresses') content = await addressesHtml();
  else if (sub === 'password') content = passwordHtml();
  else if (sub === 'messages') content = await messagesHtml();
  else content = profileHtml();

  app.innerHTML = `<div class="container" style="padding:24px 16px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${T('account')}</b></div>
    <div class="account-layout">
      <aside class="acc-side">
        <div class="acc-head">👤 ${esc(state.user.name)}</div>
        ${menu.map(([s, l]) => `<a href="#/account${s ? '/' + s : ''}" class="${sub === s ? 'on' : ''}">${l}</a>`).join('')}
        <a href="javascript:void" onclick="doLogout()" style="color:var(--primary)">${T('logout')}</a>
      </aside>
      <div>${content}</div>
    </div></div>`;
  if (sub === 'messages') {
    const el = $('#acct-chat');
    if (el) mountAccountChat(el);
  }
}
function profileHtml() {
  const u = state.user;
  return `<div class="form-card"><h3>${T('my_profile')}</h3>
    <div class="summary-row"><span>${T('full_name')}</span><b>${esc(u.name)}</b></div>
    <div class="summary-row"><span>${T('email')}</span><b>${esc(u.email || '—')}</b></div>
    <div class="summary-row"><span>${T('phone_number')}</span><b>${esc(u.phone || '—')}</b></div>
    <div class="summary-row"><span>${T('member_since')}</span><b>${fmtDate(u.created_at)}</b></div>
    <form class="form-grid" style="margin-top:14px" onsubmit="saveProfile(event)">
      <div class="field"><label>${T('full_name')}</label><input name="name" value="${esc(u.name)}"></div>
      <div class="field"><label>${T('phone_number')}</label><input name="phone" value="${esc(u.phone || '')}"></div>
      <div class="field"><label>${T('language')}</label>
        <select name="lang"><option value="bn" ${u.lang !== 'en' ? 'selected' : ''}>বাংলা</option><option value="en" ${u.lang === 'en' ? 'selected' : ''}>English</option></select></div>
      <div class="field full"><button class="btn primary">${T('save_changes')}</button></div>
    </form><div class="form-msg" id="prof-msg"></div></div>`;
}
async function saveProfile(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/api/auth/profile', { method: 'PUT', body: { name: f.get('name'), phone: f.get('phone'), lang: f.get('lang') } });
    const me = await api('/api/auth/me'); state.user = me.user;
    if (me.user.lang !== state.lang) { state.lang = me.user.lang; localStorage.setItem('dm_lang', state.lang); await loadLang(); }
    applySettings(); route(); toast(T('profile_updated'));
  } catch (err) { showMsg('prof-msg', err.message, true); }
}
async function ordersHtml() {
  const orders = await api('/api/orders/mine').catch(() => []);
  if (!orders.length) return `<div class="form-card"><div class="empty"><div class="big">📦</div><p>${T('no_orders_yet')}</p><a class="btn primary" href="#/shop">${T('start_shopping')}</a></div></div>`;
  return `<div class="form-card" style="padding:0;overflow:hidden"><h3 style="padding:18px 18px 0">${T('my_orders')}</h3>
    <table class="data-table" style="margin-top:10px;box-shadow:none">
      <thead><tr><th>${T('order_no')}</th><th>${T('order_date')}</th><th>${T('items_count')}</th><th>${T('total')}</th><th>${T('order_status')}</th><th>${T('payment_status')}</th><th></th></tr></thead>
      <tbody>${orders.map(o => `<tr>
        <td><b>${esc(o.order_no)}</b></td><td>${fmtDate(o.created_at)}</td><td>${o.item_count}</td>
        <td>${money(o.total)}</td>
        <td><span class="status-pill ${o.status}">${T(o.status)}</span></td>
        <td><span class="pay-pill ${o.payment_status === 'paid' ? 'paid' : 'unpaid'}">${T(o.payment_status === 'paid' ? 'paid' : 'unpaid')}</span></td>
        <td><a class="btn sm ghost" href="#/track">${T('track')}</a></td></tr>`).join('')}
      </tbody></table></div>`;
}
async function wishlistHtml() {
  const items = await api('/api/wishlist?lang=' + state.lang).catch(() => []);
  if (!items.length) return `<div class="form-card"><div class="empty"><div class="big">❤️</div><p>${T('wishlist_empty')}</p><a class="btn primary" href="#/shop">${T('continue_shopping')}</a></div></div>`;
  return `<div class="form-card" style="padding:0"><h3 style="padding:18px">${T('my_wishlist')}</h3><div style="padding:0 18px 18px">${productRow(items)}</div></div>`;
}
async function addressesHtml() {
  const addrs = await api('/api/addresses').catch(() => []);
  return `<div class="form-card"><h3>${T('addresses')}</h3>
    ${addrs.length ? addrs.map(a => `<div class="summary-row" style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:8px">
      <div><b>${esc(a.label)} ${a.is_default ? `<span class="status-pill delivered">${T('default')}</span>` : ''}</b><br>
      ${esc(a.name)} · ${esc(a.phone)}<br>${esc(a.address)}${a.upazila ? ', ' + esc(a.upazila) : ''}${a.district ? ', ' + esc(a.district) : ''}</div>
      <div style="display:flex;gap:6px">
        ${!a.is_default ? `<button class="btn sm ghost" onclick="setDefaultAddr(${a.id})">${T('set_default')}</button>` : ''}
        <button class="btn sm outline" onclick="delAddr(${a.id})">${T('delete')}</button>
      </div></div>`).join('') : `<p style="color:var(--muted)">${T('no_addresses')}</p>`}
    <h4 style="margin:16px 0 8px">${T('add_new_address')}</h4>
    <form class="form-grid" onsubmit="addAddr(event)">
      <div class="field"><label>${T('full_name')}</label><input name="name" required></div>
      <div class="field"><label>${T('phone_number')}</label><input name="phone" required></div>
      <div class="field full"><label>${T('address')}</label><input name="address" required></div>
      <div class="field"><label>${T('district')}</label><input name="district"></div>
      <div class="field"><label>${T('upazila')}</label><input name="upazila"></div>
      <div class="field full"><label><input type="checkbox" name="is_default" style="width:auto"> ${T('set_default')}</label></div>
      <div class="field full"><button class="btn primary">${T('add_address')}</button></div>
    </form></div>`;
}
async function addAddr(e) {
  e.preventDefault(); const f = new FormData(e.target);
  await api('/api/addresses', { method: 'POST', body: {
    name: f.get('name'), phone: f.get('phone'), address: f.get('address'),
    district: f.get('district'), upazila: f.get('upazila'), is_default: f.get('is_default') ? 1 : 0
  }});
  toast(T('saved')); viewAccount('addresses');
}
async function setDefaultAddr(id) {
  await api('/api/addresses/' + id, { method: 'PUT', body: { is_default: 1 } });
  viewAccount('addresses');
}
async function delAddr(id) {
  if (!confirm(T('confirm_delete'))) return;
  await api('/api/addresses/' + id, { method: 'DELETE' }); viewAccount('addresses');
}
function passwordHtml() {
  return `<div class="form-card" style="max-width:460px"><h3>${T('change_password')}</h3>
    <form onsubmit="changePw(event)" class="form-grid">
      <div class="field full"><label>${T('current_password')}</label><input name="cur" type="password" required></div>
      <div class="field full"><label>${T('new_password')}</label><input name="new" type="password" minlength="6" required></div>
      <div class="field full"><button class="btn primary">${T('save_changes')}</button></div>
    </form><div class="form-msg" id="pw-msg"></div></div>`;
}
async function changePw(e) {
  e.preventDefault(); const f = new FormData(e.target);
  try {
    await api('/api/auth/change-password', { method: 'POST', body: { current_password: f.get('cur'), new_password: f.get('new') } });
    showMsg('pw-msg', T('updated'), false);
  } catch (err) { showMsg('pw-msg', err.message, true); }
}

// ---------- Track order ----------
async function viewTrack() {
  app.innerHTML = `<div class="container" style="padding:24px 16px;max-width:720px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${T('track_order')}</b></div>
    <div class="form-card"><h3>${T('track_your_order')}</h3>
      <p style="color:var(--muted);font-size:.9rem;margin-bottom:12px">${T('search_order_hint')}</p>
      <div class="form-grid">
        <div class="field"><label>${T('order_no')}</label><input id="tr-no" placeholder="DM..."></div>
        <div class="field"><label>${T('phone_number')}</label><input id="tr-phone" placeholder="01XXXXXXXXX"></div>
      </div>
      <button class="btn primary" style="margin-top:12px" onclick="doTrack()">${T('track')}</button>
      <div id="track-result" style="margin-top:20px"></div>
    </div></div>`;
}
async function doTrack() {
  const no = $('#tr-no').value.trim(), ph = $('#tr-phone').value.trim();
  const box = $('#track-result');
  if (!no || !ph) { box.innerHTML = `<p style="color:var(--primary)">${T('required_fields')}</p>`; return; }
  box.innerHTML = `<p>${T('loading')}</p>`;
  try {
    const o = await api('/api/orders/track?order_no=' + encodeURIComponent(no) + '&phone=' + encodeURIComponent(ph));
    const steps = ['pending', 'processing', 'shipped', 'delivered'];
    const idx = o.status === 'cancelled' ? -1 : steps.indexOf(o.status);
    const tl = o.status === 'cancelled'
      ? `<div class="status-pill cancelled" style="font-size:1rem;padding:10px 20px">${T('cancelled')}</div>`
      : `<div class="timeline">${steps.map((s, i) => `
        <div class="tl-step ${i < idx ? 'done' : ''} ${i === idx ? 'now' : ''}">
          <div class="tl-dot">${i < idx ? '✓' : i + 1}</div><small>${T(s)}</small></div>`).join('')}</div>`;
    box.innerHTML = `
      <div class="summary-row"><span>${T('order_no')}</span><b>${esc(o.order_no)}</b></div>
      <div class="summary-row"><span>${T('order_date')}</span><b>${fmtDate(o.created_at)}</b></div>
      <div class="summary-row"><span>${T('order_status')}</span><b><span class="status-pill ${o.status}">${T(o.status)}</span></b></div>
      <div class="summary-row"><span>${T('payment')}</span><b>${T(o.payment_method)} · <span class="pay-pill ${o.payment_status === 'paid' ? 'paid' : 'unpaid'}">${T(o.payment_status === 'paid' ? 'paid' : 'unpaid')}</span></b></div>
      <div class="summary-row total"><span>${T('total')}</span><span>${money(o.total)}</span></div>
      ${tl}
      <h4 style="margin:14px 0 8px">${T('order_items')}</h4>
      ${o.items.map(i => `<div class="summary-row"><span>${esc(state.lang === 'en' ? (i.name_en || i.name_bn) : (i.name_bn || i.name_en))} × ${i.qty}</span><b>${money(i.price * i.qty)}</b></div>`).join('')}
      ${o.status === 'pending' || o.status === 'processing' ? `<button class="btn outline" style="margin-top:14px;color:var(--primary)" onclick="cancelMyOrder('${esc(o.order_no)}')">${T('cancel_order')}</button>` : ''}
      <div id="track-msg" class="form-msg"></div>`;
  } catch { box.innerHTML = `<p style="color:var(--primary)">${T('order_not_found')}</p>`; }
}
async function cancelMyOrder(no) {
  if (!confirm(T('cancel_confirm'))) return;
  try {
    await api('/api/orders/' + no + '/cancel', { method: 'POST' });
    toast(T('order_cancelled')); doTrack();
  } catch (e) { $('#track-msg').textContent = e.message; $('#track-msg').className = 'form-msg err'; }
}

// ---------- Static pages ----------
async function viewPage(slug) {
  app.innerHTML = `<div class="container" style="padding:40px 16px;text-align:center">${T('loading')}</div>`;
  const p = await api(`/api/pages/${slug}?lang=${state.lang}`).catch(() => null);
  if (!p) { app.innerHTML = `<div class="container"><div class="empty"><div class="big">📄</div><p>${T('page_not_found')}</p></div></div>`; return; }
  document.title = p.title + ' | Daily Mart';
  app.innerHTML = `<div class="container" style="padding:24px 16px;max-width:900px">
    <div class="crumbs"><a href="#/">${T('home')}</a> / <b>${esc(p.title)}</b></div>
    <div class="page-content"><h2>${esc(p.title)}</h2>${p.content}</div></div>`;
}

// ---------- Auth ----------
// ---------- Live chat ----------
let _chatTimer = null;
function chatReady() {
  if (state.user) return true;
  return !!localStorage.getItem('dm_msg_phone');
}
function chatParams() {
  if (state.user) return {};
  return { phone: localStorage.getItem('dm_msg_phone') || '', name: localStorage.getItem('dm_msg_name') || '' };
}
function chatBubble(m) {
  const mine = m.sender === 'user';
  const who = mine ? '' : (m.sender_name || T('admin'));
  return `<div class="chat-row ${mine ? 'me' : 'them'}">
    ${!mine ? `<div class="chat-who">${esc(who)}</div>` : ''}
    <div class="chat-bubble">${esc(m.text)}<div class="chat-time">${fmtDateTime(m.created_at)}</div></div>
  </div>`;
}
async function chatLoad(box) {
  if (!chatReady()) { renderChatGuest(box); return; }
  const inp = box.querySelector('.chat-input');
  if (inp && document.activeElement === inp) return; // don't wipe what user is typing
  const q = state.user ? '' : ('?phone=' + encodeURIComponent(chatParams().phone));
  const msgs = await api('/api/chat/mine' + q).catch(() => []);
  box.innerHTML = (msgs.length ? msgs.map(chatBubble).join('') : `<div class="chat-empty">${T('no_messages') || 'No messages yet — say hello!'}</div>`)
    + `<form class="chat-form" data-chat="1"><input class="chat-input" maxlength="2000" placeholder="${T('your_message') || 'Type a message...'}" autocomplete="off"><button class="btn primary" type="submit">➤</button></form>`;
  box.querySelector('.chat-form').addEventListener('submit', async e => {
    e.preventDefault();
    const inp = e.target.querySelector('.chat-input');
    const text = inp.value.trim(); if (!text) return;
    inp.disabled = true;
    try {
      await api('/api/chat/send', { method: 'POST', body: { text, ...chatParams() } });
      inp.value = ''; inp.disabled = false; chatLoad(box);
    } catch { inp.disabled = false; }
  });
  const th = box.querySelector('.chat-thread');
  if (th) th.scrollTop = th.scrollHeight;
}
function renderChatGuest(box) {
  box.innerHTML = `<div class="chat-guest">
    <p style="margin-bottom:10px">${T('need_help_msg') || 'To chat with us, enter your name and phone number:'}</p>
    <div class="field"><input id="cg-name" placeholder="${T('name') || 'Name'}" maxlength="120"></div>
    <div class="field"><input id="cg-phone" placeholder="${T('phone') || 'Phone'}" maxlength="20"></div>
    <button class="btn primary btn-block" id="cg-save">${T('send_message') || 'Start Chat'}</button>
    <div id="cg-err" class="form-msg err"></div>
  </div>`;
  $('#cg-save').onclick = () => {
    const n = $('#cg-name').value.trim(), p = $('#cg-phone').value.trim();
    if (!n || !p) { $('#cg-err').textContent = T('required') || 'Required'; return; }
    localStorage.setItem('dm_msg_name', n); localStorage.setItem('dm_msg_phone', p);
    chatLoad(box);
  };
}
function openMsgModal(preset) {
  const m = $('#msg-modal'); if (!m) return;
  $('#msg-modal-title').textContent = T('message_us');
  m.style.display = 'flex';
  const box = $('#chat-box');
  if (_chatTimer) { clearInterval(_chatTimer); _chatTimer = null; }
  chatLoad(box);
  _chatTimer = setInterval(() => { if ($('#msg-modal').style.display !== 'none') chatLoad(box); }, 5000);
}
function mountAccountChat(el) {
  chatLoad(el);
  if (_chatAcctTimer) clearInterval(_chatAcctTimer);
  _chatAcctTimer = setInterval(() => chatLoad(el), 8000);
}
let _chatAcctTimer = null;

// ---------- Messages (account) ----------
async function messagesHtml() {
  return `<div class="form-card"><div id="acct-chat" style="min-height:380px"></div></div>`;
}
function fmtDateTime(d) { try { return new Date(d.replace(' ', 'T')).toLocaleString(); } catch { return d; } }

function openAuth(tab) {
  $('#auth-modal').classList.remove('hidden');
  switchTab(tab || 'login');
}
function switchTab(tab) {
  $('#tab-login').classList.toggle('active', tab === 'login');
  $('#tab-register').classList.toggle('active', tab === 'register');
  $('#login-form').classList.toggle('hidden', tab !== 'login');
  $('#register-form').classList.toggle('hidden', tab !== 'register');
  $('#auth-msg').textContent = '';
}
async function doLogin(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const r = await api('/api/auth/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
    state.user = r.user;
    if (r.user.lang && r.user.lang !== state.lang) { state.lang = r.user.lang; localStorage.setItem('dm_lang', state.lang); }
    $('#auth-modal').classList.add('hidden'); e.target.reset();
    await loadLang(); applySettings(); updateAccountLink();
    toast(T('login_success')); route();
  } catch (err) { $('#auth-msg').textContent = T('wrong_credentials'); $('#auth-msg').className = 'form-msg err'; }
}
async function doRegister(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  if (f.get('password') !== f.get('password')) return;
  try {
    const r = await api('/api/auth/register', { method: 'POST', body: {
      name: f.get('name'), phone: f.get('phone'), email: f.get('email') || undefined,
      password: f.get('password'), lang: state.lang
    }});
    state.user = r.user;
    $('#auth-modal').classList.add('hidden'); e.target.reset();
    await loadLang(); applySettings(); updateAccountLink();
    toast(T('registration_success')); route();
  } catch (err) {
    $('#auth-msg').textContent = err.data && err.data.error === 'email_exists' ? T('email_exists') : (err.message || T('server_error'));
    $('#auth-msg').className = 'form-msg err';
  }
}
async function doLogout() {
  await api('/api/auth/logout', { method: 'POST' });
  state.user = null; updateAccountLink(); toast(T('logout_success')); location.hash = '#/'; route();
}
function updateAccountLink() {
  const a = $('#account-link');
  if (!a) return;
  a.querySelector('span').textContent = state.user ? state.user.name.split(' ')[0] : T('account');
}

// ---------- Forgot / Reset ----------
async function viewForgot() {
  app.innerHTML = `<div class="container" style="padding:50px 16px;max-width:440px">
    <div class="form-card"><h3>${T('reset_password_title')}</h3>
    <form onsubmit="doForgot(event)" class="auth-form">
      <input name="email" required placeholder="Email / Phone">
      <button class="btn primary btn-block">${T('send_reset_link')}</button>
    </form><div class="form-msg" id="fg-msg"></div>
    <p style="text-align:center;margin-top:12px"><a href="#/" style="color:var(--primary)">← ${T('back_to_home')}</a></p></div></div>`;
}
async function doForgot(e) {
  e.preventDefault();
  const email = new FormData(e.target).get('email');
  const r = await api('/api/auth/forgot-password', { method: 'POST', body: { email } }).catch(() => null);
  let msg = T('reset_sent');
  if (r && r.dev_token) msg += ' (dev token: ' + r.dev_token + ')';
  showMsg('fg-msg', msg, false);
}
async function viewReset(token) {
  app.innerHTML = `<div class="container" style="padding:50px 16px;max-width:440px">
    <div class="form-card"><h3>${T('reset_password_title')}</h3>
    <form onsubmit="doReset(event,'${esc(token)}')" class="auth-form">
      <input name="password" type="password" minlength="6" required placeholder="${T('new_password')}">
      <button class="btn primary btn-block">${T('save_changes')}</button>
    </form><div class="form-msg" id="rs-msg"></div></div></div>`;
}
async function doReset(e, token) {
  e.preventDefault();
  const password = new FormData(e.target).get('password');
  try {
    await api('/api/auth/reset-password', { method: 'POST', body: { token, password } });
    showMsg('rs-msg', T('reset_success'), false);
    setTimeout(() => location.hash = '#/', 1200);
  } catch { showMsg('rs-msg', T('invalid_or_expired'), true); }
}

// ---------- Router ----------
async function route() {
  const hash = location.hash.slice(1) || '/';
  const [pathPart, query] = hash.split('?');
  const seg = pathPart.split('/').filter(Boolean);
  window.scrollTo(0, 0);
  try {
    if (seg[0] === 'shop') return await viewShop();
    if (seg[0] === 'categories') return await viewCategories();
    if (seg[0] === 'category' && seg[1]) return await viewCategory(seg[1]);
    if (seg[0] === 'product' && seg[1]) return await viewProduct(seg[1]);
    if (seg[0] === 'cart') return await viewCart();
    if (seg[0] === 'checkout') return await viewCheckout();
    if (seg[0] === 'order-success' && seg[1]) return await viewOrderSuccess(seg[1]);
    if (seg[0] === 'account') return await viewAccount(seg[1] || '');
    if (seg[0] === 'wishlist') {
      if (!state.user) { openAuth('login'); return location.hash = '#/'; }
      app.innerHTML = `<div class="container" style="padding:24px 16px"><h2 style="margin-bottom:16px">${T('my_wishlist')}</h2><div class="loading-space" style="padding:40px;text-align:center">${T('loading')}</div></div>`;
      const items = await api('/api/wishlist?lang=' + state.lang).catch(() => []);
      $('.loading-space').outerHTML = items.length ? productRow(items) : `<div class="empty"><div class="big">❤️</div><p>${T('wishlist_empty')}</p></div>`;
      return;
    }
    if (seg[0] === 'track') return await viewTrack();
    if (seg[0] === 'page' && seg[1]) return await viewPage(seg[1]);
    if (seg[0] === 'forgot') return viewForgot();
    if (seg[0] === 'reset' && seg[1]) return viewReset(seg[1]);
    return await viewHome();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="container"><div class="empty"><div class="big">😕</div><p>${T('server_error')}</p><button class="btn primary" onclick="route()">${T('try_again')}</button></div></div>`;
  }
}

// ---------- Init ----------
async function loadConfig() {
  try {
    const { settings } = await api('/api/config');
    state.settings = settings;
    applySettings();
  } catch {}
}
function waDigits(num) {
  let d = String(num || '').replace(/\D/g, '');
  if (d.startsWith('0') && d.length === 11) d = '880' + d.slice(1);
  return d || '';
}
function applySettings() {
  const s = state.settings;
  if (s.announcement && s.announcement_bar_enabled !== '0') {
    $('#announcement').textContent = state.lang === 'en' ? (s.announcement_en || s.announcement) : s.announcement;
  }
  $('#site-name').textContent = state.lang === 'en' ? (s.site_name_en || s.site_name_bn || 'Daily Mart') : (s.site_name_bn || s.site_name_en || 'Daily Mart');
  $('#site-slogan').textContent = state.lang === 'en' ? (s.slogan_en || s.slogan_bn || '') : (s.slogan_bn || s.slogan_en || '');
  const _fn = $('#foot-name'); if (_fn) _fn.textContent = $('#site-name').textContent;
  const _fs = $('#foot-slogan'); if (_fs) _fs.textContent = $('#site-slogan').textContent;
  const _fc = $('#foot-copy'); if (_fc) _fc.textContent = `© ${new Date().getFullYear()} ${$('#site-name').textContent} — ${state.lang === 'en' ? (s.footer_text_en || '') : (s.footer_text_bn || '')} ${T('all_rights')}`;
  const _fct = $('#foot-contact'); if (_fct) _fct.innerHTML = `${esc(s.phone || '')}<br>${esc(s.email || '')}<br>${esc(s.address || '')}`;
  const _fh = $('#foot-hours'); if (_fh) _fh.textContent = s.business_hours ? `🕐 ${s.business_hours}` : '';
  const soc = [];
  if (s.facebook) soc.push(`<a href="${esc(s.facebook)}" target="_blank" title="Facebook">f</a>`);
  if (s.instagram) soc.push(`<a href="${esc(s.instagram)}" target="_blank" title="Instagram">📷</a>`);
  if (s.youtube) soc.push(`<a href="${esc(s.youtube)}" target="_blank" title="YouTube">▶</a>`);
  if (s.tiktok) soc.push(`<a href="${esc(s.tiktok)}" target="_blank" title="TikTok">♪</a>`);
  const waNum = waDigits(s.whatsapp);
  const wa = waNum ? `<a href="https://wa.me/${waNum}" target="_blank" style="background:#25d366" title="WhatsApp">W</a>` : '';
  const _soc = $('#socials'); if (_soc) _soc.innerHTML = soc.join('') + wa;
  const waf = $('#wa-float');
  if (waf) { if (waNum) { waf.href = 'https://wa.me/' + waNum; waf.style.display = 'flex'; waf.title = s.whatsapp; } else waf.style.display = 'none'; }
  const caf = $('#call-float'); if (caf && s.phone) caf.href = 'tel:' + String(s.phone).replace(/[^\d+]/g, '');
  const mf = $('#msg-float'); if (mf) mf.title = T('message_us');
  updateMsgBadge();
  if (s.logo) {
    $('#logo-area').innerHTML = `<img src="${esc(s.logo)}" style="height:44px" onerror="this.outerHTML='🛒 <b>Daily Mart</b>'">`;
  }
  if (s.theme_color || s.primary_color) {
    const c = s.theme_color || s.primary_color;
    document.documentElement.style.setProperty('--primary', c);
    document.documentElement.style.setProperty('--primary-dark', c);
  }
  document.title = (state.lang === 'en' ? (s.site_name_en || 'Daily Mart') : (s.site_name_bn || 'Daily Mart')) + ' - ' + (state.lang === 'en' ? (s.slogan_en || '') : (s.slogan_bn || ''));
}
// ---------- Message unread badge ----------
let _msgBadgeInt = null;
async function updateMsgBadge() {
  const n = state.user ? (await api('/api/chat/unread').catch(() => ({ count: 0 }))).count || 0 : 0;
  const badge = n > 0 ? `<span class="msg-badge">${n > 99 ? '99+' : n}</span>` : '';
  const mf = $('#msg-float');
  if (mf) mf.innerHTML = `💬${badge}`;
  const nd = $('#nd-msg');
  if (nd) nd.innerHTML = `<span>💬${badge}</span> ${T('message_us')}`;
}
function startMsgBadgePoll() {
  if (_msgBadgeInt) return;
  _msgBadgeInt = setInterval(updateMsgBadge, 30000);
  updateMsgBadge();
}

// ---------- Live video ----------
async function checkLive() {
  const btn = $('#live-btn'); if (!btn) return;
  const d = await api('/api/live?lang=' + state.lang).catch(() => ({ enabled: false }));
  btn.classList.toggle('hidden', !d.enabled);
  window._liveData = d.enabled ? d : null;
}
async function openLiveModal() {
  const m = $('#live-modal'); if (!m) return;
  m.style.display = 'flex';
  const box = $('#live-box');
  const d = window._liveData || await api('/api/live?lang=' + state.lang).catch(() => null);
  if (!d || !d.enabled) { box.innerHTML = `<p style="text-align:center;color:var(--muted);padding:30px">${T('live_ended') || 'Live ended'}</p>`; return; }
  const p = d.product;
  box.innerHTML = `
    <video src="${esc(d.video)}" controls autoplay muted loop playsinline style="width:100%;border-radius:10px;background:#000;max-height:60vh"></video>
    ${p ? `<div class="live-product">
      <img src="${esc(p.image || '/img/icon.svg')}" alt="">
      <div class="live-product-info">
        <b>${esc(p.name)}</b>
        <div class="prod-price"><span class="now">${money(p.final_price)}</span>${p.discount ? `<span class="was">${money(p.price)}</span><span class="off">-${p.discount}%</span>` : ''}</div>
        <div style="display:flex;gap:8px;margin-top:8px">
          <button class="btn primary btn-sm" onclick="liveBuy(${p.id})">${T('order_now') || 'অর্ডার করুন'}</button>
          <a class="btn ghost btn-sm" href="#/product/${p.slug || p.id}" onclick="document.getElementById('live-modal').style.display='none'">${T('details') || 'বিস্তারিত'}</a>
        </div>
      </div>
    </div>` : ''}`;
}
function liveBuy(id) {
  document.getElementById('live-modal').style.display = 'none';
  addToCart(id, 1, true); hydrateCartPrices().then(() => location.hash = '#/checkout');
}

async function loadCategories() {
  state.categories = await api('/api/categories?lang=' + state.lang).catch(() => []);
  renderCatDropdown();
}
function renderCatDropdown() {
  const box = $('#cat-dropdown');
  box.innerHTML = `<div class="container"><div class="cat-grid">
    ${state.categories.map(c => `<a class="cat-item" href="#/category/${c.id}">
      ${c.image ? `<img src="${esc(c.image)}" onerror="this.outerHTML='🛍️'">` : '🛍️'}
      <span>${esc(c.name)}</span></a>`).join('')}
    <a class="cat-item" href="#/shop"><span>🛒 ${T('all_categories')} →</span></a>
  </div></div>`;
}
async function checkAuth() {
  try {
    const r = await api('/api/auth/me');
    state.user = r.user;
    if (r.user.lang && r.user.lang !== state.lang) {
      state.lang = r.user.lang; localStorage.setItem('dm_lang', state.lang); await loadLang();
    }
    // fetch wishlist ids
    try {
      const wl = await api('/api/wishlist?lang=' + state.lang);
      state.wishlistIds = new Set(wl.map(p => p.id));
      localStorage.setItem('dm_wishlist', JSON.stringify([...state.wishlistIds]));
    } catch {}
  } catch { state.user = null; }
  updateAccountLink(); updateBadges();
}

// Districts of Bangladesh
const districts = ['ঢাকা','চট্টগ্রাম','সিলেট','রাজশাহী','খুলনা','বরিশাল','রংপুর','ময়মনসিংহ','কুমিল্লা','জামালপুর','নেত্রকোণা','শেরপুর','মৌলভীবাজার','ব্রাহ্মণবাড়িয়া','কিশোরগঞ্জ','নরসিংদী','টাঙ্গাইল','পাবনা','বগুড়া','দিনাজপুর','লালমনিরহাট','কুড়িগ্রাম','নীলফামারী','পঞ্চগড়','ঠাকুরগাঁও','নওগাঁ','সিরাজগঞ্জ','জয়পুরহাট','গাইবান্ধা','চাঁপাইনবাবগঞ্জ','নাটোর','বাগেরহাট','মাগুরা','ঝিনাইদহ','যশোর','সাতক্ষীরা','নড়াইল','চুয়াডাঙ্গা','মেহেরপুর','কুষ্টিয়া','সুনামগঞ্জ','হবিগঞ্জ','চাঁদপুর','ফেনী','নোয়াখালী','লক্ষ্মীপুর','কক্সবাজার','বান্দরবান','রাঙ্গামাটি','খাগড়াছড়ি','পটুয়াখালী','ভোলা','পিরোজপুর','বরগুনা'];

// Dark mode
function applyDark() {
  const dark = localStorage.getItem('dm_dark') === '1';
  document.body.classList.toggle('dark', dark);
  const b = $('#dark-toggle'); if (b) b.innerHTML = dark ? '☀️<span>Light</span>' : '🌙<span>Dark</span>';
}
const _darkBtn = $('#dark-toggle'); if (_darkBtn) _darkBtn.onclick = () => {
  const on = !document.body.classList.contains('dark');
  localStorage.setItem('dm_dark', on ? '1' : '0');
  applyDark();
};
applyDark();

// PWA: service worker + install prompt
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
let _installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); _installEvt = e; window.__dmInstall = () => { if (_installEvt) { _installEvt.prompt(); _installEvt = null; } }; });

// ---------- Event bindings ----------
$('#search-btn').onclick = () => {
  const q = $('#search-input').value.trim();
  location.hash = '#/shop' + (q ? '?q=' + encodeURIComponent(q) : '');
};
$('#search-input').addEventListener('keydown', e => { if (e.key === 'Enter') $('#search-btn').click(); });
$('#lang-toggle').onclick = async () => {
  state.lang = state.lang === 'bn' ? 'en' : 'bn';
  localStorage.setItem('dm_lang', state.lang);
  if (state.user) api('/api/auth/profile', { method: 'PUT', body: { lang: state.lang } }).catch(() => {});
  await loadLang(); await loadCategories(); applySettings(); route();
};
const _catBtn = $('#cat-menu-btn'); if (_catBtn) _catBtn.onclick = () => $('#cat-dropdown').classList.toggle('hidden');
function renderNavDrawer() {
  const body = $('#nd-body');
  body.innerHTML = `
    <div class="nd-sec"><div class="nd-title">${T('menu')}</div>
      <a class="nd-link" href="#/"><span>🏠</span> ${T('home')}</a>
      <a class="nd-link" href="#/track"><span>📦</span> ${T('track_order')}</a>
      <a class="nd-link" href="#/account"><span>👤</span> ${T('account')}</a>
      <a class="nd-link" href="javascript:void" id="nd-install"><span>📲</span> ${T('download_app')}</a>
      <a class="nd-link" href="javascript:void" id="nd-msg"><span>💬</span> ${T('message_us')}</a>
      <a class="nd-link" href="javascript:void" id="nd-dark"><span id="nd-dark-ic"></span> <span id="nd-dark-tx"></span></a>
    </div>`;
  const ib = $('#nd-install');
  if (ib) ib.onclick = () => { if (window.__dmInstall) window.__dmInstall(); else toast(T('install_hint')); };
  const mb = $('#nd-msg');
  if (mb) mb.onclick = () => { closeNavDrawer(); openMsgModal(); };
  const updDark = () => {
    const dark = document.body.classList.contains('dark');
    $('#nd-dark-ic').textContent = dark ? '☀️' : '🌙';
    $('#nd-dark-tx').textContent = dark ? T('light_mode') : T('dark_mode');
  };
  updDark();
  $('#nd-dark').onclick = () => {
    const on = !document.body.classList.contains('dark');
    localStorage.setItem('dm_dark', on ? '1' : '0');
    applyDark(); updDark();
  };
}
function closeNavDrawer() { $('#nav-drawer').classList.add('hidden'); $('#drawer-overlay').classList.add('hidden'); }
async function openNavDrawer() {
  if (!state.categories.length) await loadCategories().catch(() => {});
  renderNavDrawer();
  $('#nav-drawer').classList.remove('hidden'); $('#drawer-overlay').classList.remove('hidden');
}
const _menuBtn = $('#menu-btn'); if (_menuBtn) _menuBtn.onclick = openNavDrawer;
document.addEventListener('click', e => { if (e.target.closest('.menu-open')) openNavDrawer(); });
const _ndClose = $('#nd-close'); if (_ndClose) _ndClose.onclick = closeNavDrawer;
$('#nd-body').addEventListener('click', e => { if (e.target.closest('a')) closeNavDrawer(); });
$('#drawer-overlay').onclick = () => { $('#cart-drawer').classList.add('hidden'); closeNavDrawer(); };
const _bnMsg = $('#bn-msg'); if (_bnMsg) _bnMsg.onclick = e => { e.preventDefault(); openMsgModal(); };
const _bnApp = $('#bn-app'); if (_bnApp) _bnApp.onclick = e => { e.preventDefault(); if (window.__dmInstall) window.__dmInstall(); else toast(T('install_hint')); };
document.addEventListener('click', e => {
  if (!e.target.closest('#cat-dropdown') && !e.target.closest('#cat-menu-btn')) $('#cat-dropdown').classList.add('hidden');
});
$('#cart-close').onclick = () => { $('#cart-drawer').classList.add('hidden'); $('#drawer-overlay').classList.add('hidden'); };
document.querySelector('.cart-link').onclick = e => {
  e.preventDefault(); hydrateCartPrices();
  $('#cart-drawer').classList.remove('hidden'); $('#drawer-overlay').classList.remove('hidden');
};
$('#auth-close').onclick = () => $('#auth-modal').classList.add('hidden');
$('#tab-login').onclick = () => switchTab('login');
$('#tab-register').onclick = () => switchTab('register');
$('#login-form').addEventListener('submit', doLogin);
$('#register-form').addEventListener('submit', doRegister);
// star rating input
document.addEventListener('click', e => {
  if (e.target.closest('#star-input')) {
    const stars = $$('#star-input .star'); return;
  }
});
// init star-input as clickable spans
document.addEventListener('DOMContentLoaded', () => {});

// wrap star input
function initStars() {
  const el = $('#star-input'); if (!el || el.dataset.done) return;
  el.dataset.done = '1';
  el.innerHTML = [1,2,3,4,5].map(i => `<span class="star" data-v="${i}" style="cursor:pointer">★</span>`).join('');
  el.addEventListener('click', e => {
    const s = e.target.closest('.star'); if (!s) return;
    revRating = +s.dataset.v;
    $$('#star-input .star').forEach((x, i) => x.style.color = i < revRating ? '#f4a261' : '#ddd');
  });
  $$('#star-input .star').forEach((x, i) => x.style.color = i < revRating ? '#f4a261' : '#ddd');
}
// hook into route render for star input
const _route = route;
route = async function () { await _route(); initStars(); };

// ---------- Bootstrap ----------
(async () => {
  await loadLang();
  await loadConfig();
  await loadCategories();
  await checkAuth();
  renderCartDrawer();
  window.addEventListener('hashchange', route);
  if (!location.hash) location.hash = '#/';
  else await route();
  setInterval(updateBadges, 5000);
  startMsgBadgePoll();
  setInterval(updateMsgBadge, 30000);
  checkLive();
  setInterval(checkLive, 30000);
})();
