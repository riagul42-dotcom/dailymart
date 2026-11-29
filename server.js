const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { parse } = require('csv-parse/sync');
const { db, UPLOAD_DIR } = require('./db');
const { dict } = require('./i18n');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dailymart-secret-change-in-production';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public')));

// Password reset tokens table
db.exec(`CREATE TABLE IF NOT EXISTS password_resets (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  admin_reply TEXT DEFAULT '',
  status TEXT DEFAULT 'open',
  created_at TEXT DEFAULT (datetime('now')),
  replied_at TEXT DEFAULT NULL
)`);

// ---------- Helpers ----------
const slugify = s => String(s || '').toLowerCase().trim()
  .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-')
  .replace(/^-+|-+$/g, '') || 'item';

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const o = {};
  rows.forEach(r => o[r.key] = r.value);
  return o;
}
const setSetting = (k, v) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));

function productCard(p, lang) {
  const imgs = safeJson(p.images, []);
  const price = p.sale_price != null && p.sale_price < p.price ? p.sale_price : p.price;
  const discount = p.sale_price != null && p.sale_price < p.price
    ? Math.round((1 - p.sale_price / p.price) * 100) : 0;
  return {
    id: p.id, slug: p.slug, sku: p.sku,
    name: lang === 'en' ? (p.name_en || p.name_bn) : (p.name_bn || p.name_en),
    name_bn: p.name_bn, name_en: p.name_en,
    price: p.price, sale_price: p.sale_price, final_price: price, discount,
    stock: p.stock, image: imgs[0] || '', images: imgs,
    category_id: p.category_id, category_name: p.cat_bn ? (lang === 'en' ? (p.cat_en || p.cat_bn) : (p.cat_bn || p.cat_en)) : '',
    featured: p.featured, is_new: p.is_new, morning: p.morning || 0,
    sales_count: p.sales_count, created_at: p.created_at, status: p.status
  };
}
function safeJson(s, fb) { try { return JSON.parse(s); } catch { return fb; } }

function authUser(req) {
  const token = req.cookies.token;
  if (!token) return null;
  try {
    const d = jwt.verify(token, JWT_SECRET);
    return d;
  } catch { return null; }
}
const requireAuth = (req, res, next) => {
  const u = authUser(req);
  if (!u || u.role !== 'user') return res.status(401).json({ error: 'unauthorized' });
  req.user = u; next();
};
const requireAdmin = (req, res, next) => {
  const u = authUser(req);
  if (!u || u.role !== 'admin') return res.status(401).json({ error: 'unauthorized' });
  req.admin = u; next();
};
function logActivity(adminId, action, details) {
  db.prepare('INSERT INTO activity_log (admin_id, action, details) VALUES (?,?,?)').run(adminId, action, details || '');
}
function orderNo() {
  const s = getSettings();
  const prefix = s.order_prefix || 'DM';
  return prefix + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 900 + 100);
}

// ---------- Upload ----------
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, Date.now() + '-' + Math.random().toString(36).slice(2, 8) + (ext || '.jpg'));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (!file.originalname || file.size === 0) return cb(null, false);
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only images allowed'));
  }
});

// ---------- Rate limits ----------
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50, standardHeaders: true, legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });
app.use('/api/', apiLimiter);

// ================= PUBLIC API =================

app.get('/api/i18n/:lang', (req, res) => {
  res.json(dict[req.params.lang] || dict.bn);
});

app.get('/api/config', (req, res) => {
  const s = getSettings();
  const pub = {};
  ['site_name_bn','site_name_en','slogan_bn','slogan_en','logo','announcement','phone','whatsapp',
   'email','facebook','instagram','youtube','tiktok','address','delivery_inside_dhaka',
   'delivery_outside_dhaka','free_delivery_min','currency','theme_color','primary_color',
   'enable_cod','enable_bkash','enable_nagad','enable_rocket','enable_card',
   'seo_title','seo_description','footer_text_bn','footer_text_en','business_hours',
   'maintenance_mode','coming_soon','default_language','custom_css','announcement_bar_enabled'
  ].forEach(k => pub[k] = s[k] ?? '');
  res.json({ settings: pub });
});

app.get('/api/categories', (req, res) => {
  const rows = db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.status=1) AS product_count
    FROM categories c WHERE c.status=1 ORDER BY c.sort, c.id`).all();
  res.json(rows.map(c => ({
    ...c, name: req.query.lang === 'en' ? (c.name_en || c.name_bn) : (c.name_bn || c.name_en),
    image: c.image || ''
  })));
});

app.get('/api/products', (req, res) => {
  const { category, search, sort, min, max, featured, is_new, discount, best, morning, page = 1, limit = 12, lang = 'bn' } = req.query;
  let where = ['p.status=1'], params = [];
  if (category) { where.push('p.category_id=?'); params.push(category); }
  if (search) {
    where.push('(p.name_bn LIKE ? OR p.name_en LIKE ? OR p.sku LIKE ? OR p.desc_bn LIKE ? OR p.desc_en LIKE ?)');
    const q = `%${search}%`; params.push(q, q, q, q, q);
  }
  if (min) { where.push('COALESCE(p.sale_price,p.price)>=?'); params.push(Number(min)); }
  if (max) { where.push('COALESCE(p.sale_price,p.price)<=?'); params.push(Number(max)); }
  if (featured === '1') where.push('p.featured=1');
  if (is_new === '1') where.push('p.is_new=1');
  if (discount === '1') where.push('p.sale_price IS NOT NULL AND p.sale_price < p.price');
  if (best === '1') where.push('p.sales_count > 0');
  if (morning === '1') where.push('p.morning=1');

  let orderBy = 'p.created_at DESC';
  if (sort === 'price_asc') orderBy = 'COALESCE(p.sale_price,p.price) ASC';
  else if (sort === 'price_desc') orderBy = 'COALESCE(p.sale_price,p.price) DESC';
  else if (sort === 'name') orderBy = `p.${lang === 'en' ? 'name_en' : 'name_bn'} ASC`;
  else if (sort === 'popular') orderBy = 'p.sales_count DESC';

  const lim = Math.min(Number(limit) || 12, 50);
  const off = (Math.max(1, Number(page)) - 1) * lim;
  const total = db.prepare(`SELECT COUNT(*) c FROM products p WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT p.*, c.name_bn AS cat_bn, c.name_en AS cat_en FROM products p
    LEFT JOIN categories c ON c.id=p.category_id WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy} LIMIT ? OFFSET ?`).all(...params, lim, off);
  res.json({ total, page: Number(page), limit: lim, products: rows.map(p => productCard(p, lang)) });
});

app.get('/api/products/:id', (req, res) => {
  const lang = req.query.lang === 'en' ? 'en' : 'bn';
  const p = db.prepare(`SELECT p.*, c.name_bn AS cat_bn, c.name_en AS cat_en FROM products p
    LEFT JOIN categories c ON c.id=p.category_id WHERE p.status=1 AND (p.id=? OR p.slug=?)`)
    .get(req.params.id, req.params.id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const card = productCard(p, lang);
  card.desc = lang === 'en' ? (p.desc_en || p.desc_bn) : (p.desc_bn || p.desc_en);
  card.desc_bn = p.desc_bn; card.desc_en = p.desc_en;
  card.category_name = p.cat_bn ? (lang === 'en' ? (p.cat_en || p.cat_bn) : (p.cat_bn || p.cat_en)) : '';
  const reviews = db.prepare(`SELECT id, rating, comment, customer_name, created_at FROM reviews
    WHERE product_id=? AND status=1 ORDER BY created_at DESC LIMIT 20`).all(p.id);
  const related = db.prepare(`SELECT * FROM products WHERE category_id=? AND id!=? AND status=1 ORDER BY sales_count DESC LIMIT 8`).all(p.category_id, p.id);
  const avg = db.prepare('SELECT AVG(rating) a, COUNT(*) c FROM reviews WHERE product_id=? AND status=1').get(p.id);
  card.reviews = reviews; card.avg_rating = avg.a ? Math.round(avg.a * 10) / 10 : 0; card.review_count = avg.c;
  card.related = related.map(r => productCard(r, lang));
  res.json(card);
});

app.get('/api/banners', (req, res) => {
  const rows = db.prepare("SELECT * FROM banners WHERE status=1 AND (placement=? OR placement='all') ORDER BY sort, id").all(req.query.placement || 'home');
  res.json(rows);
});

app.get('/api/pages/:slug', (req, res) => {
  const p = db.prepare('SELECT * FROM pages WHERE slug=? AND status=1').get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const lang = req.query.lang === 'en' ? 'en' : 'bn';
  res.json({
    slug: p.slug,
    title: lang === 'en' ? (p.title_en || p.title_bn) : (p.title_bn || p.title_en),
    content: lang === 'en' ? (p.content_en || p.content_bn) : (p.content_bn || p.content_en)
  });
});

app.get('/api/reviews', (req, res) => {
  const pid = req.query.product_id;
  if (!pid) return res.json([]);
  res.json(db.prepare('SELECT id, rating, comment, customer_name, created_at FROM reviews WHERE product_id=? AND status=1 ORDER BY created_at DESC').all(pid));
});

app.post('/api/reviews', requireAuth, (req, res) => {
  const { product_id, rating, comment } = req.body || {};
  const p = db.prepare('SELECT id FROM products WHERE id=? AND status=1').get(product_id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const r = Math.max(1, Math.min(5, parseInt(rating) || 5));
  const name = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id)?.name || 'Customer';
  const info = db.prepare('INSERT INTO reviews (product_id, customer_id, customer_name, rating, comment, status) VALUES (?,?,?,?,?,0)').run(product_id, req.user.id, name, r, String(comment || '').slice(0, 2000));
  res.json({ ok: true, id: info.lastInsertRowid });
});

// ---------- Coupons ----------
app.post('/api/coupons/validate', (req, res) => {
  const { code, subtotal } = req.body || {};
  const c = db.prepare('SELECT * FROM coupons WHERE UPPER(code)=UPPER(?) AND status=1').get(String(code || '').trim());
  if (!c) return res.status(400).json({ error: 'invalid_coupon' });
  if (c.expires_at && new Date(c.expires_at) < new Date()) return res.status(400).json({ error: 'expired' });
  const sub = Number(subtotal) || 0;
  if (sub < (c.min_order || 0)) return res.status(400).json({ error: 'min_order', min_order: c.min_order });
  const discount = c.type === 'percent' ? sub * (c.value / 100) : Math.min(c.value, sub);
  res.json({ ok: true, code: c.code, discount: Math.round(discount * 100) / 100 });
});

// ---------- Auth ----------
const registerLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.post('/api/auth/register', registerLimiter, (req, res) => {
  const { name, email, phone, password, lang } = req.body || {};
  if (!name || !password || password.length < 6) return res.status(400).json({ error: 'fill_all_fields' });
  const idf = email || phone;
  if (!idf) return res.status(400).json({ error: 'fill_all_fields' });
  const exists = db.prepare('SELECT id FROM users WHERE email=? OR phone=?').get(idf, phone || '');
  if (exists) return res.status(409).json({ error: 'email_exists' });
  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (name, email, phone, password_hash, lang) VALUES (?,?,?,?,?)')
    .run(name, email || idf, phone || '', hash, lang === 'en' ? 'en' : 'bn');
  const token = jwt.sign({ id: info.lastInsertRowid, role: 'user', name }, JWT_SECRET, { expiresIn: '30d' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 864e5 });
  res.json({ ok: true, user: { id: info.lastInsertRowid, name, email: email || idf, phone, lang } });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE email=? OR phone=?').get(String(email || ''), String(email || ''));
  if (!u || !bcrypt.compareSync(String(password || ''), u.password_hash))
    return res.status(401).json({ error: 'wrong_credentials' });
  const token = jwt.sign({ id: u.id, role: 'user', name: u.name }, JWT_SECRET, { expiresIn: '30d' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 864e5 });
  res.json({ ok: true, user: { id: u.id, name: u.name, email: u.email, phone: u.phone, lang: u.lang } });
});

app.post('/api/auth/logout', (req, res) => { res.clearCookie('token'); res.json({ ok: true }); });

app.get('/api/auth/me', (req, res) => {
  const u = authUser(req);
  if (!u || u.role !== 'user') return res.status(401).json({ error: 'unauthorized' });
  const user = db.prepare('SELECT id, name, email, phone, lang, created_at FROM users WHERE id=?').get(u.id);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  res.json({ user });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const { name, phone, lang } = req.body || {};
  db.prepare('UPDATE users SET name=COALESCE(?,name), phone=COALESCE(?,phone), lang=COALESCE(?,lang) WHERE id=?')
    .run(name || null, phone || null, lang === 'en' || lang === 'bn' ? lang : null, req.user.id);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body || {};
  const u = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
  if (!bcrypt.compareSync(String(current_password || ''), u.password_hash)) return res.status(400).json({ error: 'wrong_credentials' });
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'password_min' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(new_password, 10), req.user.id);
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', authLimiter, (req, res) => {
  const { email } = req.body || {};
  const u = db.prepare('SELECT id FROM users WHERE email=? OR phone=?').get(String(email || ''), String(email || ''));
  // Always respond same to avoid user enumeration
  if (u) {
    const crypto = require('crypto');
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare("INSERT INTO password_resets (token, user_id, expires_at) VALUES (?,?,datetime('now','+1 hour'))").run(token, u.id);
    // In production send via SMS/email. For now expose token in dev response.
    res.json({ ok: true, dev_token: process.env.NODE_ENV === 'production' ? undefined : token });
  } else res.json({ ok: true });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { token, password } = req.body || {};
  if (!password || password.length < 6) return res.status(400).json({ error: 'password_min' });
  const r = db.prepare("SELECT * FROM password_resets WHERE token=? AND expires_at > datetime('now')").get(String(token || ''));
  if (!r) return res.status(400).json({ error: 'invalid_or_expired' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(password, 10), r.user_id);
  db.prepare('DELETE FROM password_resets WHERE token=?').run(token);
  res.json({ ok: true });
});

// ---------- Addresses ----------
app.get('/api/addresses', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM addresses WHERE user_id=? ORDER BY is_default DESC, id DESC').all(req.user.id));
});
app.post('/api/addresses', requireAuth, (req, res) => {
  const { label, name, phone, address, district, upazila, is_default } = req.body || {};
  if (!name || !phone || !address) return res.status(400).json({ error: 'fill_all_fields' });
  if (is_default) db.prepare('UPDATE addresses SET is_default=0 WHERE user_id=?').run(req.user.id);
  const info = db.prepare('INSERT INTO addresses (user_id,label,name,phone,address,district,upazila,is_default) VALUES (?,?,?,?,?,?,?,?)')
    .run(req.user.id, label || 'Home', name, phone, address, district || '', upazila || '', is_default ? 1 : 0);
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/addresses/:id', requireAuth, (req, res) => {
  const a = db.prepare('SELECT * FROM addresses WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!a) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  if (b.is_default) db.prepare('UPDATE addresses SET is_default=0 WHERE user_id=?').run(req.user.id);
  db.prepare('UPDATE addresses SET label=?,name=?,phone=?,address=?,district=?,upazila=?,is_default=? WHERE id=?')
    .run(b.label ?? a.label, b.name ?? a.name, b.phone ?? a.phone, b.address ?? a.address,
         b.district ?? a.district, b.upazila ?? a.upazila, b.is_default ? 1 : (b.is_default === 0 ? 0 : a.is_default), a.id);
  res.json({ ok: true });
});
app.delete('/api/addresses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ---------- Wishlist ----------
app.get('/api/wishlist', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT p.* FROM wishlists w JOIN products p ON p.id=w.product_id
    WHERE w.user_id=? AND p.status=1 ORDER BY w.created_at DESC`).all(req.user.id);
  res.json(rows.map(p => productCard(p, req.query.lang === 'en' ? 'en' : 'bn')));
});
app.post('/api/wishlist/:productId', requireAuth, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?,?)').run(req.user.id, req.params.productId);
  res.json({ ok: true });
});
app.delete('/api/wishlist/:productId', requireAuth, (req, res) => {
  db.prepare('DELETE FROM wishlists WHERE user_id=? AND product_id=?').run(req.user.id, req.params.productId);
  res.json({ ok: true });
});

// ---------- Orders ----------
app.post('/api/orders', (req, res) => {
  const u = authUser(req);
  const { items, customer_name, phone, address, district, upazila, note, payment_method, coupon_code, address_id } = req.body || {};
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'cart_empty' });
  const s = getSettings();

  let name = customer_name, ph = phone, addr = address, dist = district, upa = upazila;
  if (address_id && u && u.role === 'user') {
    const a = db.prepare('SELECT * FROM addresses WHERE id=? AND user_id=?').get(address_id, u.id);
    if (a) { name = a.name; ph = a.phone; addr = a.address; dist = a.district; upa = a.upazila; }
  }
  if (!name || !ph || !addr) return res.status(400).json({ error: 'required_fields' });
  if (!/^01[3-9]\d{8}$/.test(String(ph))) return res.status(400).json({ error: 'invalid_phone' });

  // Validate payment method
  const pm = String(payment_method || 'cod');
  const allowed = { cod: s.enable_cod !== '0', bkash: s.enable_bkash !== '0', nagad: s.enable_nagad !== '0', rocket: s.enable_rocket !== '0', card: s.enable_card === '1' };
  if (!allowed[pm]) return res.status(400).json({ error: 'invalid_payment' });

  // Validate items & compute totals
  let subtotal = 0;
  const lines = [];
  for (const it of items) {
    const p = db.prepare('SELECT * FROM products WHERE id=? AND status=1').get(it.product_id || it.id);
    if (!p) return res.status(400).json({ error: 'item_not_available' });
    const qty = Math.max(1, Math.min(999, parseInt(it.qty) || 1));
    const price = p.sale_price != null && p.sale_price < p.price ? p.sale_price : p.price;
    if (qty > p.stock) return res.status(400).json({ error: 'item_not_available', product: p.name_bn });
    subtotal += price * qty;
    const imgs = safeJson(p.images, []);
    lines.push({ product_id: p.id, name_bn: p.name_bn, name_en: p.name_en, price, qty, image: imgs[0] || '' });
  }
  subtotal = Math.round(subtotal * 100) / 100;

  // Delivery charge: inside Dhaka if district contains ঢাকা/dhaka
  const insideDhaka = /ঢাকা|dhaka/i.test(String(dist) + ' ' + String(addr));
  let delivery = insideDhaka ? Number(s.delivery_inside_dhaka || 60) : Number(s.delivery_outside_dhaka || 120);
  const freeMin = Number(s.free_delivery_min || 0);
  if (freeMin > 0 && subtotal >= freeMin) delivery = 0;

  // Coupon
  let discount = 0, appliedCoupon = '';
  if (coupon_code) {
    const c = db.prepare('SELECT * FROM coupons WHERE UPPER(code)=UPPER(?) AND status=1').get(String(coupon_code).trim());
    if (c && (!c.expires_at || new Date(c.expires_at) >= new Date()) && subtotal >= (c.min_order || 0)) {
      discount = c.type === 'percent' ? subtotal * c.value / 100 : Math.min(c.value, subtotal);
      discount = Math.round(discount * 100) / 100;
      appliedCoupon = c.code;
    }
  }

  const total = Math.round((subtotal + delivery - discount) * 100) / 100;
  const no = orderNo();
  const tx = db.transaction(() => {
    const info = db.prepare(`INSERT INTO orders (order_no,user_id,customer_name,phone,address,district,upazila,note,
      subtotal,delivery_charge,discount,coupon_code,total,payment_method,status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending')`)
      .run(no, u && u.role === 'user' ? u.id : null, name, ph, addr, dist || '', upa || '', note || '',
           subtotal, delivery, discount, appliedCoupon, total, pm);
    const oid = info.lastInsertRowid;
    const insItem = db.prepare('INSERT INTO order_items (order_id,product_id,name_bn,name_en,price,qty,image) VALUES (?,?,?,?,?,?,?)');
    const decStock = db.prepare("UPDATE products SET stock=stock-?, sales_count=sales_count+?, updated_at=datetime('now') WHERE id=?");
    for (const l of lines) { insItem.run(oid, l.product_id, l.name_bn, l.name_en, l.price, l.qty, l.image); decStock.run(l.qty, l.qty, l.product_id); }
    return oid;
  });
  const oid = tx();
  logActivity(null, 'order_created', `Order ${no} ৳${total} via ${pm}`);
  res.json({ ok: true, order_no: no, order_id: oid, total, delivery_charge: delivery, discount });
});

app.get('/api/orders/mine', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT o.*, (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id) AS item_count
    FROM orders o WHERE o.user_id=? ORDER BY o.created_at DESC`).all(req.user.id);
  res.json(rows);
});

app.get('/api/orders/mine/:orderNo', requireAuth, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE order_no=? AND user_id=?').get(req.params.orderNo, req.user.id);
  if (!o) return res.status(404).json({ error: 'not_found' });
  o.items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
  res.json(o);
});

app.post('/api/orders/:orderNo/cancel', requireAuth, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE order_no=? AND user_id=?').get(req.params.orderNo, req.user.id);
  if (!o) return res.status(404).json({ error: 'not_found' });
  if (!['pending', 'processing'].includes(o.status)) return res.status(400).json({ error: 'cannot_cancel' });
  const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(o.id);
    const up = db.prepare("UPDATE products SET stock=stock+?, sales_count=MAX(0,sales_count-?), updated_at=datetime('now') WHERE id=?");
    items.forEach(i => up.run(i.qty, i.qty, i.product_id));
  });
  tx();
  res.json({ ok: true });
});

// ---------- Messages (customer <-> admin) ----------
const messageLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
app.post('/api/messages', messageLimiter, (req, res) => {
  const u = authUser(req);
  const { name, phone, email, subject, message, website } = req.body || {};
  // honeypot spam protection
  if (website) return res.json({ ok: true });
  const uname = u && u.role === 'user'
    ? (db.prepare('SELECT name, phone, email FROM users WHERE id=?').get(u.id) || {})
    : {};
  const finalName = String(name || uname.name || '').trim();
  const finalPhone = String(phone || uname.phone || '').trim();
  const finalMsg = String(message || '').trim();
  if (!finalName || !finalPhone || finalMsg.length < 3) return res.status(400).json({ error: 'required_fields' });
  if (finalMsg.length > 3000) return res.status(400).json({ error: 'too_long' });
  const info = db.prepare('INSERT INTO messages (user_id, name, phone, email, subject, message, unread_admin) VALUES (?,?,?,?,?,?,1)')
    .run(u && u.role === 'user' ? u.id : null, finalName.slice(0, 120), finalPhone.slice(0, 20),
         String(email || uname.email || '').slice(0, 120), String(subject || '').slice(0, 200), finalMsg);
  // mirror into live chat so admin/customer can talk directly
  const ckey = (u && u.role === 'user') ? 'u:' + u.id : ('p:' + finalPhone);
  const ctext = (subject ? String(subject).slice(0, 200) + ': ' : '') + finalMsg;
  db.prepare('INSERT INTO chat (conv_key, sender, sender_name, text, unread_admin) VALUES (?,?,?,?,1)')
    .run(ckey, 'user', finalName, ctext.slice(0, 2000));
  res.json({ ok: true, id: info.lastInsertRowid });
});

// unread columns (safe for existing DBs)
try { db.exec("ALTER TABLE messages ADD COLUMN unread_admin INTEGER DEFAULT 1"); } catch {}
try { db.exec("ALTER TABLE messages ADD COLUMN unread_user INTEGER DEFAULT 0"); } catch {}
try { db.exec("UPDATE messages SET unread_admin=1 WHERE unread_admin IS NULL"); } catch {}
try { db.exec('ALTER TABLE products ADD COLUMN morning INTEGER DEFAULT 0'); } catch {}

app.get('/api/messages/mine', (req, res) => {
  const u = authUser(req);
  const phone = String(req.query.phone || '').trim();
  let rows = [];
  if (u && u.role === 'user') {
    rows = db.prepare('SELECT id, name, phone, email, subject, message, admin_reply, status, created_at, replied_at FROM messages WHERE user_id=? OR (user_id IS NULL AND phone=?) ORDER BY created_at DESC')
      .all(u.id, phone || '___');
    db.prepare('UPDATE messages SET unread_user=0 WHERE user_id=?').run(u.id);
  } else if (phone) {
    rows = db.prepare('SELECT id, name, phone, email, subject, message, admin_reply, status, created_at, replied_at FROM messages WHERE user_id IS NULL AND phone=? ORDER BY created_at DESC').all(phone);
  } else {
    return res.status(401).json({ error: 'login_required' });
  }
  res.json(rows);
});

app.get('/api/messages/unread-count', (req, res) => {
  const u = authUser(req);
  if (!u || u.role !== 'user') return res.json({ count: 0 });
  res.json({ count: db.prepare('SELECT COUNT(*) c FROM messages WHERE user_id=? AND unread_user=1').get(u.id).c });
});

// ---------- Live chat (customer <-> admin, real-time-ish) ----------
db.exec(`CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conv_key TEXT NOT NULL,
  sender TEXT NOT NULL,
  sender_name TEXT DEFAULT '',
  text TEXT NOT NULL,
  unread_admin INTEGER DEFAULT 0,
  unread_user INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
)`);
db.exec('CREATE INDEX IF NOT EXISTS idx_chat_conv ON chat(conv_key, id)');

function chatKeyOf(req) {
  const u = authUser(req);
  if (u && u.role === 'user') return 'u:' + u.id;
  const p = String((req.body && req.body.phone) || req.query.phone || '').trim();
  return p ? 'p:' + p : null;
}

app.post('/api/chat/send', messageLimiter, (req, res) => {
  const key = chatKeyOf(req);
  if (!key) return res.status(401).json({ error: 'login_or_phone' });
  const text = String((req.body && req.body.text) || '').trim();
  if (!text || text.length > 2000) return res.status(400).json({ error: 'bad_text' });
  let name = '';
  if (key.startsWith('u:')) {
    const u = db.prepare('SELECT name FROM users WHERE id=?').get(+key.slice(2));
    name = (u && u.name) || '';
  } else {
    name = String((req.body && req.body.name) || '').slice(0, 120);
  }
  db.prepare('INSERT INTO chat (conv_key, sender, sender_name, text, unread_admin) VALUES (?,?,?,?,1)')
    .run(key, 'user', name, text);
  res.json({ ok: true });
});

app.get('/api/chat/mine', (req, res) => {
  const key = chatKeyOf(req);
  if (!key) return res.status(401).json({ error: 'login_or_phone' });
  const rows = db.prepare('SELECT id, sender, sender_name, text, created_at FROM chat WHERE conv_key=? ORDER BY id DESC LIMIT 300').all(key).reverse();
  db.prepare("UPDATE chat SET unread_user=0 WHERE conv_key=? AND sender='admin'").run(key);
  res.json(rows);
});

app.get('/api/chat/unread', (req, res) => {
  const key = chatKeyOf(req);
  if (!key) return res.json({ count: 0 });
  res.json({ count: db.prepare("SELECT COUNT(*) c FROM chat WHERE conv_key=? AND sender='admin' AND unread_user=1").get(key).c });
});

app.get('/api/admin/chat/conversations', requireAdmin, (req, res) => {
  const convs = db.prepare(`SELECT conv_key,
      MAX(id) AS last_id,
      SUM(CASE WHEN sender='user' AND unread_admin=1 THEN 1 ELSE 0 END) AS unread
    FROM chat GROUP BY conv_key ORDER BY last_id DESC`).all();
  const out = convs.map(c => {
    const last = db.prepare('SELECT sender, sender_name, text, created_at FROM chat WHERE id=?').get(c.last_id);
    let name = '', phone = '';
    if (c.conv_key.startsWith('u:')) {
      const u = db.prepare('SELECT name, phone FROM users WHERE id=?').get(+c.conv_key.slice(2));
      if (u) { name = u.name || ''; phone = u.phone || ''; }
    } else {
      phone = c.conv_key.slice(2);
      const nm = db.prepare("SELECT sender_name FROM chat WHERE conv_key=? AND sender='user' AND sender_name!='' ORDER BY id DESC LIMIT 1").get(c.conv_key);
      name = nm ? nm.sender_name : '';
    }
    return { key: c.conv_key, name, phone, unread: c.unread || 0, last, last_at: last ? last.created_at : '' };
  });
  res.json(out);
});

app.get('/api/admin/chat/thread', requireAdmin, (req, res) => {
  const key = String(req.query.key || '');
  if (!key) return res.status(400).json({ error: 'bad_key' });
  const rows = db.prepare('SELECT id, sender, sender_name, text, created_at FROM chat WHERE conv_key=? ORDER BY id DESC LIMIT 300').all(key).reverse();
  db.prepare('UPDATE chat SET unread_admin=0 WHERE conv_key=?').run(key);
  res.json(rows);
});

app.post('/api/admin/chat/reply', requireAdmin, (req, res) => {
  const key = String((req.body && req.body.key) || '');
  const text = String((req.body && req.body.text) || '').trim();
  if (!key || !text || text.length > 2000) return res.status(400).json({ error: 'bad_request' });
  db.prepare('INSERT INTO chat (conv_key, sender, text, unread_user) VALUES (?,?,?,1)').run(key, 'admin', text);
  res.json({ ok: true });
});

app.get('/api/admin/chat/unread-count', requireAdmin, (req, res) => {
  res.json({ count: db.prepare("SELECT COUNT(*) c FROM chat WHERE sender='user' AND unread_admin=1").get().c });
});

// Guest order tracking: order_no + phone
app.get('/api/orders/track', (req, res) => {
  const { order_no, phone } = req.query;
  const o = db.prepare('SELECT id, order_no, customer_name, phone, status, total, payment_method, payment_status, created_at, updated_at FROM orders WHERE order_no=? AND phone=?')
    .get(String(order_no || ''), String(phone || ''));
  if (!o) return res.status(404).json({ error: 'order_not_found' });
  o.items = db.prepare('SELECT name_bn, name_en, price, qty, image FROM order_items WHERE order_id=?').all(o.id);
  res.json(o);
});

// ================= ADMIN API =================

app.post('/api/admin/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  const a = db.prepare('SELECT * FROM admins WHERE email=?').get(String(email || ''));
  if (!a || !bcrypt.compareSync(String(password || ''), a.password_hash))
    return res.status(401).json({ error: 'invalid_credentials' });
  const token = jwt.sign({ id: a.id, role: 'admin', name: a.name }, JWT_SECRET, { expiresIn: '12h' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 12 * 3600e3 });
  logActivity(a.id, 'admin_login', a.email);
  res.json({ ok: true, admin: { id: a.id, name: a.name, email: a.email, role: a.role } });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  const a = db.prepare('SELECT id, name, email, role, created_at FROM admins WHERE id=?').get(req.admin.id);
  res.json({ admin: a });
});

app.post('/api/admin/change-password', requireAdmin, (req, res) => {
  const { current_password, new_password } = req.body || {};
  const a = db.prepare('SELECT password_hash FROM admins WHERE id=?').get(req.admin.id);
  if (!bcrypt.compareSync(String(current_password || ''), a.password_hash)) return res.status(400).json({ error: 'wrong_credentials' });
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'password_min' });
  db.prepare('UPDATE admins SET password_hash=? WHERE id=?').run(bcrypt.hashSync(new_password, 10), req.admin.id);
  logActivity(req.admin.id, 'admin_password_change', '');
  res.json({ ok: true });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const q = (sql, ...p) => db.prepare(sql).get(...p);
  const stats = {
    total_sales: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status!='cancelled'").s,
    total_orders: q("SELECT COUNT(*) c FROM orders").c,
    pending_orders: q("SELECT COUNT(*) c FROM orders WHERE status='pending'").c,
    total_products: q('SELECT COUNT(*) c FROM products').c,
    total_customers: q('SELECT COUNT(*) c FROM users').c,
    today_sales: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status!='cancelled' AND date(created_at)=date('now','localtime')").s,
    today_orders: q("SELECT COUNT(*) c FROM orders WHERE date(created_at)=date('now','localtime')").c,
    month_sales: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status!='cancelled' AND strftime('%Y-%m',created_at)=?", month).s,
    low_stock: q('SELECT COUNT(*) c FROM products WHERE status=1 AND stock<=5 AND stock>0').c,
    out_of_stock: q('SELECT COUNT(*) c FROM products WHERE status=1 AND stock<=0').c
  };
  const recent = db.prepare(`SELECT o.*, (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id) item_count
    FROM orders o ORDER BY o.created_at DESC LIMIT 8`).all();
  const top = db.prepare(`SELECT p.id, p.name_bn, p.name_en, p.images, SUM(i.qty) qty, SUM(i.qty*i.price) revenue
    FROM order_items i JOIN products p ON p.id=i.product_id JOIN orders o ON o.id=i.order_id
    WHERE o.status!='cancelled' GROUP BY i.product_id ORDER BY qty DESC LIMIT 5`).all();
  // 30-day sales chart
  const chart = db.prepare(`SELECT date(created_at) d, COUNT(*) orders, COALESCE(SUM(total),0) sales
    FROM orders WHERE status!='cancelled' AND created_at >= datetime('now','-30 days','localtime')
    GROUP BY date(created_at) ORDER BY d`).all();
  res.json({ stats, recent, top, chart });
});

// ----- Products admin -----
app.get('/api/admin/products', requireAdmin, (req, res) => {
  const { search, category, status, page = 1, limit = 20 } = req.query;
  let where = ['1=1'], params = [];
  if (search) { where.push('(p.name_bn LIKE ? OR p.name_en LIKE ? OR p.sku LIKE ?)'); const q = `%${search}%`; params.push(q, q, q); }
  if (category) { where.push('p.category_id=?'); params.push(category); }
  if (status === 'active') where.push('p.status=1');
  if (status === 'inactive') where.push('p.status=0');
  const lim = Math.min(Number(limit) || 20, 100), off = (Math.max(1, Number(page)) - 1) * lim;
  const total = db.prepare(`SELECT COUNT(*) c FROM products p WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT p.*, c.name_bn cat_bn, c.name_en cat_en FROM products p
    LEFT JOIN categories c ON c.id=p.category_id WHERE ${where.join(' AND ')}
    ORDER BY p.created_at DESC LIMIT ? OFFSET ?`).all(...params, lim, off);
  res.json({ total, page: Number(page), products: rows });
});

app.get('/api/admin/products/:id', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  res.json(p);
});

function saveProduct(body, existing) {
  const b = body;
  const name_bn = String(b.name_bn || '').trim();
  const name_en = String(b.name_en || name_bn).trim();
  const price = Number(b.price);
  if (!name_bn || !(price >= 0)) throw new Error('required_fields');
  const slug = b.slug ? slugify(b.slug) : slugify(name_en || name_bn);
  const sale = b.sale_price === '' || b.sale_price == null ? null : Number(b.sale_price);
  const fields = {
    sku: String(b.sku || ''), name_bn, name_en, slug,
    desc_bn: String(b.desc_bn || ''), desc_en: String(b.desc_en || ''),
    price, sale_price: sale != null && sale < price ? sale : null,
    stock: Math.max(0, parseInt(b.stock) || 0),
    category_id: b.category_id ? Number(b.category_id) : null,
    images: JSON.stringify(Array.isArray(b.images) ? b.images : safeJson(b.images, [])),
    featured: Number(b.featured) ? 1 : 0, is_new: Number(b.is_new) ? 1 : 0,
    morning: Number(b.morning) ? 1 : 0,
    status: b.status === 0 || b.status === '0' ? 0 : 1
  };
  return fields;
}

app.post('/api/admin/products', requireAdmin, upload.array('images', 10), (req, res) => {
  try {
    const body = { ...req.body };
    if (req.files && req.files.length) {
      body.images = [...safeJson(body.images, []), ...req.files.map(f => '/uploads/' + f.filename)];
    }
    const f = saveProduct(body);
    // ensure unique slug
    let slug = f.slug, i = 1;
    while (db.prepare('SELECT id FROM products WHERE slug=?').get(slug)) slug = f.slug + '-' + (++i);
    f.slug = slug;
    const info = db.prepare(`INSERT INTO products (sku,name_bn,name_en,slug,desc_bn,desc_en,price,sale_price,stock,category_id,images,featured,is_new,morning,status)
      VALUES (@sku,@name_bn,@name_en,@slug,@desc_bn,@desc_en,@price,@sale_price,@stock,@category_id,@images,@featured,@is_new,@morning,@status)`).run(f);
    logActivity(req.admin.id, 'product_create', f.name_bn);
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch (e) { res.status(400).json({ error: e.message || 'error' }); }
});

app.put('/api/admin/products/:id', requireAdmin, upload.array('images', 10), (req, res) => {
  try {
    const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
    if (!p) return res.status(404).json({ error: 'not_found' });
    const body = { ...req.body };
    if (req.files && req.files.length) {
      body.images = [...safeJson(body.images !== undefined ? body.images : p.images, []), ...req.files.map(f => '/uploads/' + f.filename)];
    }
    const f = saveProduct(body);
    let slug = f.slug || slugify(f.name_en), i = 1;
    while (db.prepare('SELECT id FROM products WHERE slug=? AND id!=?').get(slug, p.id)) slug = (f.slug || slugify(f.name_en)) + '-' + (++i);
    db.prepare(`UPDATE products SET sku=@sku,name_bn=@name_bn,name_en=@name_en,slug=@slug,desc_bn=@desc_bn,desc_en=@desc_en,
      price=@price,sale_price=@sale_price,stock=@stock,category_id=@category_id,images=@images,
      featured=@featured,is_new=@is_new,morning=@morning,status=@status,updated_at=datetime('now') WHERE id=@id`)
      .run({ ...f, slug, id: p.id });
    logActivity(req.admin.id, 'product_update', f.name_bn);
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message || 'error' }); }
});

app.post('/api/admin/products/:id/duplicate', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const { id, created_at, updated_at, sales_count, ...rest } = p;
  rest.name_bn += ' (কপি)'; rest.name_en += ' (Copy)';
  rest.slug = rest.slug + '-copy-' + Date.now().toString(36);
  rest.sku = rest.sku + '-C';
  const info = db.prepare(`INSERT INTO products (sku,name_bn,name_en,slug,desc_bn,desc_en,price,sale_price,stock,category_id,images,featured,is_new,status,sales_count)
    VALUES (@sku,@name_bn,@name_en,@slug,@desc_bn,@desc_en,@price,@sale_price,@stock,@category_id,@images,@featured,@is_new,@status,0)`).run(rest);
  logActivity(req.admin.id, 'product_duplicate', rest.name_bn);
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT name_bn FROM products WHERE id=?').get(req.params.id);
  db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);
  logActivity(req.admin.id, 'product_delete', p ? p.name_bn : '');
  res.json({ ok: true });
});

// Remove single image from product
app.delete('/api/admin/products/:id/images', requireAdmin, (req, res) => {
  const { index } = req.body || {};
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const imgs = safeJson(p.images, []);
  if (index >= 0 && index < imgs.length) imgs.splice(index, 1);
  db.prepare('UPDATE products SET images=? WHERE id=?').run(JSON.stringify(imgs), p.id);
  res.json({ ok: true, images: imgs });
});

// Bulk CSV upload
app.post('/api/admin/products/bulk', requireAdmin, (req, res) => {
  try {
    const { csv, category_id } = req.body || {};
    if (!csv) return res.status(400).json({ error: 'required_fields' });
    const rows = parse(csv, { columns: true, skip_empty_lines: true, trim: true, bom: true });
    const cat = db.prepare('SELECT id FROM categories WHERE slug=? OR name_bn=? OR name_en=?').get;
    let created = 0, errors = [];
    for (const [i, r] of rows.entries()) {
      try {
        const name_bn = r.name_bn || r.name || r['নাম'] || '';
        const name_en = r.name_en || r.name_bn || '';
        const price = Number(r.price || r['দাম'] || r.rate || 0);
        if (!name_bn || !(price > 0)) { errors.push(`Row ${i + 2}: missing name/price`); continue; }
        let catId = category_id || null;
        if (!catId && (r.category || r.category_slug || r['ক্যাটাগরি'])) {
          const c = cat(r.category_slug || r.category || r['ক্যাটাগরি']);
          if (c) catId = c.id;
        }
        const slug = slugify(name_en || name_bn) + '-' + Date.now().toString(36) + i;
        const sale = r.sale_price ? Number(r.sale_price) : null;
        db.prepare(`INSERT INTO products (sku,name_bn,name_en,slug,desc_bn,desc_en,price,sale_price,stock,category_id,images,featured,is_new,status)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
          .run(r.sku || '', name_bn, name_en || name_bn, slug,
               r.desc_bn || r.description || '', r.desc_en || r.desc_bn || r.description || '',
               price, sale && sale < price ? sale : null,
               Math.max(0, parseInt(r.stock) || 0), catId, '[]',
               r.featured === '1' || r.featured === 'true' ? 1 : 0,
               r.is_new === '1' || r.is_new === 'true' ? 1 : 0);
        created++;
      } catch (e) { errors.push(`Row ${i + 2}: ${e.message}`); }
    }
    logActivity(req.admin.id, 'products_bulk_upload', `created=${created} errors=${errors.length}`);
    res.json({ ok: true, created, errors: errors.slice(0, 20) });
  } catch (e) { res.status(400).json({ error: 'invalid_csv' }); }
});

// ----- Categories admin -----
app.get('/api/admin/categories', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id) product_count
    FROM categories c ORDER BY c.sort, c.id`).all());
});
app.post('/api/admin/categories', requireAdmin, upload.single('image'), (req, res) => {
  const b = req.body || {};
  if (!b.name_bn && !b.name_en) return res.status(400).json({ error: 'required_fields' });
  const name_bn = b.name_bn || b.name_en, name_en = b.name_en || b.name_bn;
  const slug = slugify(b.slug || name_en);
  let s = slug, i = 1;
  while (db.prepare('SELECT id FROM categories WHERE slug=?').get(s)) s = slug + '-' + (++i);
  const img = req.file ? '/uploads/' + req.file.filename : (b.image || '');
  const info = db.prepare('INSERT INTO categories (name_bn,name_en,slug,image,parent_id,sort,status) VALUES (?,?,?,?,?,?,?)')
    .run(name_bn, name_en, s, img, b.parent_id || null, parseInt(b.sort) || 0, b.status === '0' ? 0 : 1);
  logActivity(req.admin.id, 'category_create', name_bn);
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/categories/:id', requireAdmin, upload.single('image'), (req, res) => {
  const c = db.prepare('SELECT * FROM categories WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  const img = req.file ? '/uploads/' + req.file.filename : (b.image !== undefined ? b.image : c.image);
  db.prepare('UPDATE categories SET name_bn=?,name_en=?,slug=?,image=?,parent_id=?,sort=?,status=? WHERE id=?')
    .run(b.name_bn ?? c.name_bn, b.name_en ?? c.name_en, b.slug ? slugify(b.slug) : c.slug,
         img, b.parent_id ?? c.parent_id, b.sort !== undefined ? parseInt(b.sort) : c.sort,
         b.status !== undefined ? (b.status === '0' || b.status === 0 ? 0 : 1) : c.status, c.id);
  logActivity(req.admin.id, 'category_update', b.name_bn || c.name_bn);
  res.json({ ok: true });
});
app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE products SET category_id=NULL WHERE category_id=?').run(req.params.id);
  db.prepare('DELETE FROM categories WHERE id=?').run(req.params.id);
  logActivity(req.admin.id, 'category_delete', String(req.params.id));
  res.json({ ok: true });
});

// ----- Orders admin -----
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { status, search, page = 1, limit = 20 } = req.query;
  let where = ['1=1'], params = [];
  if (status && status !== 'all') { where.push('o.status=?'); params.push(status); }
  if (search) { where.push('(o.order_no LIKE ? OR o.phone LIKE ? OR o.customer_name LIKE ?)'); const q = `%${search}%`; params.push(q, q, q); }
  const lim = Math.min(Number(limit) || 20, 100), off = (Math.max(1, Number(page)) - 1) * lim;
  const total = db.prepare(`SELECT COUNT(*) c FROM orders o WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT o.*, u.email user_email FROM orders o LEFT JOIN users u ON u.id=o.user_id
    WHERE ${where.join(' AND ')} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`).all(...params, lim, off);
  res.json({ total, page: Number(page), orders: rows });
});

app.get('/api/admin/orders/:orderNo', requireAdmin, (req, res) => {
  const o = db.prepare('SELECT o.*, u.email user_email FROM orders o LEFT JOIN users u ON u.id=o.user_id WHERE o.order_no=? OR o.id=?')
    .get(req.params.orderNo, isNaN(req.params.orderNo) ? -1 : req.params.orderNo);
  if (!o) return res.status(404).json({ error: 'not_found' });
  o.items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
  res.json(o);
});

app.put('/api/admin/orders/:orderNo/status', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  const allowed = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'invalid_status' });
  const o = db.prepare('SELECT * FROM orders WHERE order_no=? OR id=?').get(req.params.orderNo, isNaN(req.params.orderNo) ? -1 : req.params.orderNo);
  if (!o) return res.status(404).json({ error: 'not_found' });
  db.prepare("UPDATE orders SET status=?, updated_at=datetime('now') WHERE id=?").run(status, o.id);
  if (status === 'cancelled' && o.status !== 'cancelled') {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
    const up = db.prepare("UPDATE products SET stock=stock+?, sales_count=MAX(0,sales_count-?), updated_at=datetime('now') WHERE id=?");
    items.forEach(i => up.run(i.qty, i.qty, i.product_id));
  }
  logActivity(req.admin.id, 'order_status', `${o.order_no} -> ${status}`);
  res.json({ ok: true });
});

app.put('/api/admin/orders/:orderNo/payment', requireAdmin, (req, res) => {
  const { payment_status, payment_method } = req.body || {};
  const o = db.prepare('SELECT * FROM orders WHERE order_no=? OR id=?').get(req.params.orderNo, isNaN(req.params.orderNo) ? -1 : req.params.orderNo);
  if (!o) return res.status(404).json({ error: 'not_found' });
  db.prepare("UPDATE orders SET payment_status=COALESCE(?,payment_status), payment_method=COALESCE(?,payment_method), updated_at=datetime('now') WHERE id=?")
    .run(payment_status || null, payment_method || null, o.id);
  res.json({ ok: true });
});

// ----- Customers -----
app.get('/api/admin/customers', requireAdmin, (req, res) => {
  const { search, page = 1, limit = 20 } = req.query;
  let where = ['1=1'], params = [];
  if (search) { where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'); const q = `%${search}%`; params.push(q, q, q); }
  const lim = Math.min(Number(limit) || 20, 100), off = (Math.max(1, Number(page)) - 1) * lim;
  const total = db.prepare(`SELECT COUNT(*) c FROM users u WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT u.id,u.name,u.email,u.phone,u.lang,u.created_at,
    (SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id) order_count,
    (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id=u.id AND o.status!='cancelled') total_spent
    FROM users u WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`).all(...params, lim, off);
  res.json({ total, page: Number(page), customers: rows });
});

// ----- Coupons -----
app.get('/api/admin/coupons', requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM coupons ORDER BY id DESC').all()));
app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.code || !(Number(b.value) > 0)) return res.status(400).json({ error: 'required_fields' });
  const type = b.type === 'fixed' ? 'fixed' : 'percent';
  try {
    const info = db.prepare('INSERT INTO coupons (code,type,value,min_order,status,expires_at) VALUES (?,?,?,?,?,?)')
      .run(String(b.code).toUpperCase().trim(), type, Number(b.value), Number(b.min_order) || 0, b.status === '0' ? 0 : 1, b.expires_at || null);
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'duplicate_code' }); }
});
app.put('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const c = db.prepare('SELECT * FROM coupons WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  db.prepare('UPDATE coupons SET code=?,type=?,value=?,min_order=?,status=?,expires_at=? WHERE id=?')
    .run(b.code ? String(b.code).toUpperCase().trim() : c.code, b.type === 'fixed' || b.type === 'percent' ? b.type : c.type,
         b.value !== undefined ? Number(b.value) : c.value, b.min_order !== undefined ? Number(b.min_order) : c.min_order,
         b.status !== undefined ? (b.status === '0' || b.status === 0 ? 0 : 1) : c.status,
         b.expires_at !== undefined ? (b.expires_at || null) : c.expires_at, c.id);
  res.json({ ok: true });
});
app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM coupons WHERE id=?').run(req.params.id); res.json({ ok: true });
});

// ----- Banners -----
app.get('/api/admin/banners', requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM banners ORDER BY placement, sort, id').all()));
app.post('/api/admin/banners', requireAdmin, upload.single('image'), (req, res) => {
  const b = req.body || {};
  const img = req.file ? '/uploads/' + req.file.filename : (b.image || '');
  const info = db.prepare('INSERT INTO banners (placement,title_bn,title_en,subtitle_bn,subtitle_en,image,link,sort,status) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(b.placement || 'home', b.title_bn || '', b.title_en || '', b.subtitle_bn || '', b.subtitle_en || '', img, b.link || '', parseInt(b.sort) || 0, b.status === '0' ? 0 : 1);
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/banners/:id', requireAdmin, upload.single('image'), (req, res) => {
  const bn = db.prepare('SELECT * FROM banners WHERE id=?').get(req.params.id);
  if (!bn) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  const img = req.file ? '/uploads/' + req.file.filename : (b.image !== undefined ? b.image : bn.image);
  db.prepare('UPDATE banners SET placement=?,title_bn=?,title_en=?,subtitle_bn=?,subtitle_en=?,image=?,link=?,sort=?,status=? WHERE id=?')
    .run(b.placement ?? bn.placement, b.title_bn ?? bn.title_bn, b.title_en ?? bn.title_en,
         b.subtitle_bn ?? bn.subtitle_bn, b.subtitle_en ?? bn.subtitle_en, img,
         b.link ?? bn.link, b.sort !== undefined ? parseInt(b.sort) : bn.sort,
         b.status !== undefined ? (b.status === '0' || b.status === 0 ? 0 : 1) : bn.status, bn.id);
  res.json({ ok: true });
});
app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM banners WHERE id=?').run(req.params.id); res.json({ ok: true });
});

// ----- Pages -----
app.get('/api/admin/pages', requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM pages ORDER BY id').all()));
app.post('/api/admin/pages', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.slug || !b.title_bn) return res.status(400).json({ error: 'required_fields' });
  try {
    const info = db.prepare('INSERT INTO pages (slug,title_bn,title_en,content_bn,content_en,status) VALUES (?,?,?,?,?,1)')
      .run(String(b.slug).toLowerCase().replace(/[^a-z0-9-]/g, '-'), b.title_bn, b.title_en || b.title_bn, b.content_bn || '', b.content_en || '');
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'duplicate_slug' }); }
});
app.put('/api/admin/pages/:id', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT * FROM pages WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  db.prepare("UPDATE pages SET slug=?,title_bn=?,title_en=?,content_bn=?,content_en=?,status=?,updated_at=datetime('now') WHERE id=?")
    .run(b.slug || p.slug, b.title_bn ?? p.title_bn, b.title_en ?? p.title_en,
         b.content_bn ?? p.content_bn, b.content_en ?? p.content_en,
         b.status !== undefined ? (b.status === '0' || b.status === 0 ? 0 : 1) : p.status, p.id);
  res.json({ ok: true });
});
app.delete('/api/admin/pages/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM pages WHERE id=?').run(req.params.id); res.json({ ok: true });
});

// ----- Reviews admin -----
app.get('/api/admin/reviews', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT r.*, p.name_bn product_name, p.name_en product_name_en FROM reviews r
    JOIN products p ON p.id=r.product_id ORDER BY r.created_at DESC LIMIT 200`).all());
});
app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  db.prepare('UPDATE reviews SET status=? WHERE id=?').run(status === 1 || status === '1' ? 1 : 0, req.params.id);
  res.json({ ok: true });
});
app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM reviews WHERE id=?').run(req.params.id); res.json({ ok: true });
});

// ----- Live video -----
const videoUpload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const name = file.originalname || '';
    if (/^video\//.test(file.mimetype) || /\.(mp4|webm|mov|m4v|3gp|avi|mkv)$/i.test(name)) cb(null, true);
    else cb(new Error('only_video_files'));
  }
});
app.get('/api/live', (req, res) => {
  const s = getSettings();
  if (s.live_enabled !== '1' || !s.live_video) return res.json({ enabled: false });
  let product = null;
  if (s.live_product_id) {
    const p = db.prepare(`SELECT p.*, c.name_bn AS cat_bn, c.name_en AS cat_en FROM products p
      LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.status=1`).get(s.live_product_id);
    if (p) product = productCard(p, req.query.lang === 'en' ? 'en' : 'bn');
  }
  res.json({ enabled: true, video: '/uploads/' + s.live_video, product });
});
app.get('/api/admin/live', requireAdmin, (req, res) => {
  const s = getSettings();
  res.json({ enabled: s.live_enabled === '1', video: s.live_video || '', product_id: s.live_product_id || '' });
});
app.post('/api/admin/live/video', requireAdmin, videoUpload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  setSetting('live_video', req.file.filename);
  logActivity(req.admin.id, 'live_video_upload', req.file.filename);
  res.json({ ok: true, video: req.file.filename });
});
app.delete('/api/admin/live/video', requireAdmin, (req, res) => {
  setSetting('live_video', '');
  res.json({ ok: true });
});
app.post('/api/admin/live/config', requireAdmin, (req, res) => {
  const { enabled, product_id } = req.body || {};
  setSetting('live_enabled', enabled ? '1' : '0');
  setSetting('live_product_id', product_id || '');
  res.json({ ok: true });
});

// ----- Settings -----
app.get('/api/admin/settings', requireAdmin, (req, res) => res.json(getSettings()));
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const b = req.body || {};
  const allowed = new Set(Object.keys(getSettings()).concat([
    'site_name_bn','site_name_en','slogan_bn','slogan_en','logo','announcement','announcement_bar_enabled',
    'phone','whatsapp','email','facebook','instagram','youtube','tiktok','address','address_bn','address_en',
    'delivery_inside_dhaka','delivery_outside_dhaka','free_delivery_min','currency','currency_symbol',
    'theme_color','primary_color','secondary_color','font_family','font_size','header_style','footer_style',
    'dark_mode_default','enable_cod','enable_bkash','enable_nagad','enable_rocket','enable_card',
    'seo_title','seo_description','seo_keywords','og_image','footer_text_bn','footer_text_en',
    'business_hours','maintenance_mode','coming_soon','default_language','custom_css','custom_js',
    'google_analytics','facebook_pixel','gtm_id','tax_percent','packaging_charge',
    'min_order_amount','order_prefix','auto_confirm','sms_notification','whatsapp_notification',
    'email_notification','notify_admin_new_order','stock_alert_threshold','allow_guest_checkout',
    'require_phone_verification','data_retention_days','auto_backup','backup_frequency',
    'live_enabled','live_video','live_product_id'
  ]));
  let count = 0;
  for (const [k, v] of Object.entries(b)) {
    if (allowed.has(k)) { setSetting(k, v ?? ''); count++; }
  }
  logActivity(req.admin.id, 'settings_update', `${count} keys`);
  res.json({ ok: true, count });
});

// ----- Reports -----
app.get('/api/admin/reports', requireAdmin, (req, res) => {
  const { period = 'daily', from, to } = req.query;
  let gte = "datetime('now','localtime','-30 days')", lt = "datetime('now','localtime','+1 day')";
  if (period === 'monthly') gte = "datetime('now','localtime','-12 months')";
  if (period === 'yearly') gte = "datetime('now','localtime','-5 years')";
  if (from) gte = `'${String(from).replace(/[^0-9-]/g, '')}'`;
  if (to) lt = `'${String(to).replace(/[^0-9-]/g, '')} 23:59:59'`;
  const fmt = period === 'yearly' ? '%Y' : period === 'monthly' ? '%Y-%m' : '%Y-%m-%d';
  const rows = db.prepare(`SELECT strftime('${fmt}', created_at) period, COUNT(*) orders,
    COALESCE(SUM(total),0) revenue, COALESCE(SUM(discount),0) discount
    FROM orders WHERE status!='cancelled' AND created_at>=${gte} AND created_at<${lt}
    GROUP BY period ORDER BY period`).all();
  const totals = db.prepare(`SELECT COUNT(*) orders, COALESCE(SUM(total),0) revenue FROM orders
    WHERE status!='cancelled' AND created_at>=${gte} AND created_at<${lt}`).get();
  const topProducts = db.prepare(`SELECT p.name_bn, p.name_en, SUM(i.qty) qty, SUM(i.qty*i.price) revenue
    FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id
    WHERE o.status!='cancelled' AND o.created_at>=${gte} AND o.created_at<${lt}
    GROUP BY i.product_id ORDER BY revenue DESC LIMIT 10`).all();
  const stock = db.prepare(`SELECT id, sku, name_bn, name_en, stock, price, sale_price FROM products
    WHERE status=1 ORDER BY stock ASC LIMIT 50`).all();
  res.json({ rows, totals, topProducts, stock });
});

app.get('/api/admin/reports/export', requireAdmin, (req, res) => {
  const { period = 'daily' } = req.query;
  const fmt = period === 'yearly' ? '%Y' : period === 'monthly' ? '%Y-%m' : '%Y-%m-%d';
  const rows = db.prepare(`SELECT strftime('${fmt}', created_at) period, COUNT(*) orders,
    COALESCE(SUM(total),0) revenue FROM orders WHERE status!='cancelled'
    GROUP BY period ORDER BY period`).all();
  const csv = 'Period,Orders,Revenue\n' + rows.map(r => `${r.period},${r.orders},${r.revenue}`).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="dailymart-${period}-report.csv"`);
  res.send(csv);
});

// ----- Backup -----
app.get('/api/admin/backup', requireAdmin, (req, res) => {
  const file = path.join(__dirname, 'data', 'dailymart.db');
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'not_found' });
  logActivity(req.admin.id, 'backup_download', '');
  res.download(file, `dailymart-backup-${Date.now()}.db`);
});
app.post('/api/admin/backup/restore', requireAdmin, upload.single('dbfile'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'required_fields' });
  const target = path.join(__dirname, 'data', 'dailymart.db');
  fs.copyFileSync(req.file.path, target + '.restored');
  fs.renameSync(target + '.restored', target);
  logActivity(req.admin.id, 'backup_restore', req.file.originalname);
  res.json({ ok: true, note: 'restart_required' });
});

// ----- Messages admin -----
app.get('/api/admin/messages', requireAdmin, (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM messages', params = [];
  if (status && status !== 'all') { sql += ' WHERE status=?'; params.push(status); }
  sql += ' ORDER BY CASE status WHEN \'open\' THEN 0 ELSE 1 END, created_at DESC LIMIT 300';
  const rows = db.prepare(sql).all(...params);
  db.prepare('UPDATE messages SET unread_admin=0').run();
  res.json(rows);
});
app.get('/api/admin/messages/unread-count', requireAdmin, (req, res) => {
  res.json({ count: db.prepare('SELECT COUNT(*) c FROM messages WHERE unread_admin=1').get().c });
});
app.post('/api/admin/messages/:id/reply', requireAdmin, (req, res) => {
  const { reply } = req.body || {};
  const m = db.prepare('SELECT * FROM messages WHERE id=?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'not_found' });
  if (!reply || !String(reply).trim()) return res.status(400).json({ error: 'required_fields' });
  db.prepare("UPDATE messages SET admin_reply=?, status='replied', replied_at=datetime('now'), unread_user=1 WHERE id=?")
    .run(String(reply).slice(0, 3000), m.id);
  logActivity(req.admin.id, 'message_reply', `msg #${m.id}`);
  res.json({ ok: true });
});
app.put('/api/admin/messages/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!['open', 'replied', 'closed'].includes(status)) return res.status(400).json({ error: 'invalid_status' });
  db.prepare('UPDATE messages SET status=? WHERE id=?').run(status, req.params.id);
  res.json({ ok: true });
});

// ----- Activity log -----
app.get('/api/admin/activity', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT l.*, a.name admin_name, a.email FROM activity_log l
    LEFT JOIN admins a ON a.id=l.admin_id ORDER BY l.created_at DESC LIMIT 200`).all());
});

// ----- Admins management -----
app.get('/api/admin/admins', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT id,name,email,role,created_at FROM admins ORDER BY id').all());
});
app.post('/api/admin/admins', requireAdmin, (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'fill_all_fields' });
  try {
    const info = db.prepare('INSERT INTO admins (name,email,password_hash,role) VALUES (?,?,?,?)')
      .run(name, email, bcrypt.hashSync(password, 10), role === 'super' ? 'super' : 'admin');
    logActivity(req.admin.id, 'admin_create', email);
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'duplicate_email' }); }
});
app.delete('/api/admin/admins/:id', requireAdmin, (req, res) => {
  if (Number(req.params.id) === req.admin.id) return res.status(400).json({ error: 'cannot_delete_self' });
  db.prepare('DELETE FROM admins WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// ----- Generic image upload -----
app.post('/api/admin/upload', requireAdmin, upload.array('files', 10), (req, res) => {
  res.json({ ok: true, files: (req.files || []).map(f => '/uploads/' + f.filename) });
});

// ---------- Error handler ----------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const code = err.code === 'LIMIT_FILE_SIZE' ? 'file_too_large' : 'upload_error';
    return res.status(400).json({ error: code });
  }
  if (err && err.message === 'only_video_files') return res.status(400).json({ error: 'only_video_files' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

// SPA fallback for storefront
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
  if (req.path === '/admin.html' || req.path === '/admin' || req.path === '/admin/') return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log(`Daily Mart running at http://localhost:${PORT}`));
