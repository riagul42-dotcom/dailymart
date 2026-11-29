const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'dailymart.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_bn TEXT NOT NULL,
  name_en TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  image TEXT DEFAULT '',
  parent_id INTEGER DEFAULT NULL,
  sort INTEGER DEFAULT 0,
  status INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT DEFAULT '',
  name_bn TEXT NOT NULL,
  name_en TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  desc_bn TEXT DEFAULT '',
  desc_en TEXT DEFAULT '',
  price REAL NOT NULL DEFAULT 0,
  sale_price REAL DEFAULT NULL,
  stock INTEGER DEFAULT 0,
  category_id INTEGER,
  images TEXT DEFAULT '[]',
  featured INTEGER DEFAULT 0,
  is_new INTEGER DEFAULT 0,
  status INTEGER DEFAULT 1,
  sales_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  customer_id INTEGER,
  customer_name TEXT DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT DEFAULT '',
  status INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'percent',
  value REAL NOT NULL DEFAULT 0,
  min_order REAL DEFAULT 0,
  status INTEGER DEFAULT 1,
  expires_at TEXT DEFAULT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  placement TEXT DEFAULT 'home',
  title_bn TEXT DEFAULT '',
  title_en TEXT DEFAULT '',
  subtitle_bn TEXT DEFAULT '',
  subtitle_en TEXT DEFAULT '',
  image TEXT DEFAULT '',
  link TEXT DEFAULT '',
  sort INTEGER DEFAULT 0,
  status INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  content_bn TEXT DEFAULT '',
  content_en TEXT DEFAULT '',
  status INTEGER DEFAULT 1,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  lang TEXT DEFAULT 'bn',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  label TEXT DEFAULT 'Home',
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT DEFAULT '',
  upazila TEXT DEFAULT '',
  is_default INTEGER DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT UNIQUE NOT NULL,
  user_id INTEGER,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT DEFAULT '',
  upazila TEXT DEFAULT '',
  note TEXT DEFAULT '',
  subtotal REAL NOT NULL DEFAULT 0,
  delivery_charge REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  coupon_code TEXT DEFAULT '',
  total REAL NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT 'cod',
  payment_status TEXT DEFAULT 'pending',
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  name_bn TEXT NOT NULL,
  name_en TEXT NOT NULL,
  price REAL NOT NULL,
  qty INTEGER NOT NULL,
  image TEXT DEFAULT '',
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS wishlists (
  user_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER,
  action TEXT NOT NULL,
  details TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);
`);

// ---------- Seed ----------
function seed() {
  const hasAdmin = db.prepare('SELECT COUNT(*) c FROM admins').get().c;
  if (!hasAdmin) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO admins (name, email, password_hash) VALUES (?,?,?)')
      .run('Admin', 'admin@dailymart.com', hash);
  }

  const hasSettings = db.prepare('SELECT COUNT(*) c FROM settings').get().c;
  if (!hasSettings) {
    const defaults = {
      site_name_bn: 'ডেইলি মার্ট',
      site_name_en: 'Daily Mart',
      slogan_bn: 'সবকিছু এক জায়গায়, কেনাকাটা সহজে।',
      slogan_en: 'Everything in one place, shopping made easy.',
      logo: '',
      announcement: '',
      phone: '01700000000',
      whatsapp: '01700000000',
      email: 'support@dailymart.com',
      facebook: '',
      address: 'Dhaka, Bangladesh',
      delivery_inside_dhaka: '60',
      delivery_outside_dhaka: '120',
      free_delivery_min: '0',
      currency: '৳',
      theme_color: '#e63946',
      primary_color: '#e63946',
      enable_cod: '1',
      enable_bkash: '1',
      enable_nagad: '1',
      enable_rocket: '1',
      enable_card: '0',
      seo_title: 'Daily Mart - সবকিছু এক জায়গায়',
      seo_description: 'Daily Mart - বাংলাদেশের বিশ্বস্ত অনলাইন শপ',
      footer_text_bn: 'Daily Mart - সবকিছু এক জায়গায়, কেনাকাটা সহজে।',
      footer_text_en: 'Daily Mart - Everything in one place, shopping made easy.'
    };
    const ins = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?,?)');
    for (const [k, v] of Object.entries(defaults)) ins.run(k, v);
  }

  const hasCat = db.prepare('SELECT COUNT(*) c FROM categories').get().c;
  if (!hasCat) {
    const cats = [
      ['মোবাইল ও ইলেকট্রনিক্স', 'Mobile & Electronics'],
      ['রাউটার ও নেটওয়ার্কিং', 'Router & Networking'],
      ['কসমেটিকস ও বিউটি', 'Cosmetics & Beauty'],
      ['পোশাক ও ফ্যাশন', 'Clothing & Fashion'],
      ['জুতা ও ব্যাগ', 'Shoes & Bags'],
      ['ঘরের প্রয়োজনীয় জিনিস', 'Home Essentials'],
      ['রান্নাঘরের পণ্য', 'Kitchen Products'],
      ['খাবার ও গ্রোসারি', 'Food & Grocery'],
      ['খেলনা ও শিশুদের পণ্য', 'Toys & Kids'],
      ['ঘড়ি ও অ্যাক্সেসরিজ', 'Watches & Accessories'],
      ['বই ও স্টেশনারি', 'Books & Stationery'],
      ['খেলাধুলার সামগ্রী', 'Sports & Fitness'],
      ['অন্যান্য পণ্য', 'Other Products']
    ];
    const ins = db.prepare('INSERT INTO categories (name_bn, name_en, slug, sort) VALUES (?,?,?,?)');
    cats.forEach(([bn, en], i) => {
      const slug = en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      ins.run(bn, en, slug, i);
    });
  }

  const hasPage = db.prepare("SELECT COUNT(*) c FROM pages WHERE slug='about'").get().c;
  if (!hasPage) {
    const ins = db.prepare('INSERT INTO pages (slug, title_bn, title_en, content_bn, content_en, status) VALUES (?,?,?,?,?,1)');
    ins.run('about', 'আমাদের সম্পর্কে', 'About Us',
      '<p>Daily Mart বাংলাদেশের একটি আধুনিক অনলাইন শপ। আমাদের লক্ষ্য — সবকিছু এক জায়গায়, কেনাকাটা সহজে।</p><p>আমরা মোবাইল, গৃহস্থালি, ফ্যাশন, গনারি ও আরও হাজারো পণ্যের সরবরাহ করি।</p>',
      '<p>Daily Mart is a modern online shop from Bangladesh. Our goal — everything in one place, shopping made easy.</p>');
    ins.run('privacy', 'গোপনীয়তা নীতি', 'Privacy Policy',
      '<p>আপনার ব্যক্তিগত তথ্য আমরা নিরাপদ রাখি। অর্ডার ও পেমেন্ট তথ্য শুধুমাত্র সেবাদান ও ডেলিভারির জন্য ব্যবহৃত হয়।</p>',
      '<p>We keep your personal information safe. Order and payment data is used only for service and delivery.</p>');
    ins.run('return', 'রিটার্ন নীতি', 'Return Policy',
      '<p>পণ্য হাতে পাওয়ার ৭ দিনের মধ্যে ত্রুটিপূর্ণ পণ্য রিটার্ন করা যাবে। পণ্য অবিকৃত থাকতে হবে।</p>',
      '<p>Defective products can be returned within 7 days of delivery. Product must be unused.</p>');
    ins.run('terms', 'শর্তাবলী', 'Terms & Conditions',
      '<p>ওয়েবসাইট ব্যবহার করে আপনি আমাদের শর্তাবলীতে সম্মত হচ্ছেন। অর্ডার ক্যান্সেল ও রিটার্ন নীতি অনুযায়ী প্রযোজ্য।</p>',
      '<p>By using this website you agree to our terms. Order cancellation and returns follow our policy.</p>');
    ins.run('faq', 'সাধারণ জিজ্ঞাসা', 'FAQ',
      '<h3>ডেলিভারি চার্জ কত?</h3><p>ঢাকার ভিতরে ৬০ টাকা, ঢাকার বাইরে ১২০ টাকা।</p><h3>পেমেন্ট কীভাবে করব?</h3><p>Cash on Delivery, bKash, Nagad, Rocket সহ কার্ড পেমেন্টের সুবিধা আছে।</p>',
      '<h3>Delivery charge?</h3><p>Inside Dhaka ৳60, outside Dhaka ৳120.</p><h3>How to pay?</h3><p>Cash on Delivery, bKash, Nagad, Rocket and card payments are available.</p>');
    ins.run('contact', 'যোগাযোগ', 'Contact Us',
      '<p>ফোন: 01700000000</p><p>WhatsApp: 01700000000</p><p>ইমেইল: support@dailymart.com</p><p>ঠিকানা: ঢাকা, বাংলাদেশ</p>',
      '<p>Phone: 01700000000</p><p>WhatsApp: 01700000000</p><p>Email: support@dailymart.com</p><p>Address: Dhaka, Bangladesh</p>');
  }
}
seed();

module.exports = { db, UPLOAD_DIR };
