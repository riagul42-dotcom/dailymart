/* ===== Daily Mart - Admin Panel ===== */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const content = $('#content');
let admin = null;
let admLang = localStorage.getItem('adm_lang') || 'bn';
let categories = [];
let currentPage = 'dashboard';

// Compact admin i18n (bn default)
const AT = {
  bn: {
    dashboard:'ড্যাশবোর্ড', products:'পণ্য', categories:'ক্যাটাগরি', orders:'অর্ডার', customers:'কাস্টমার',
    coupons:'কুপন', banners:'ব্যানার', pages:'পেজ', reviews:'মতামত', reports:'রিপোর্ট',
    settings:'সেটিংস', backup:'ব্যাকআপ', activity:'অ্যাক্টিভিটি', admins:'অ্যাডমিন', password:'পাসওয়ার্ড',
    add:'যোগ করুন', edit:'এডিট', delete:'ডিলিট', save:'সেভ', cancel:'বাতিল', close:'বন্ধ',
    search:'খুঁজুন', status:'স্ট্যাটাস', actions:'অ্যাকশন', name:'নাম', price:'দাম', stock:'স্টক',
    total:'মোট', date:'তারিখ', phone:'ফোন', email:'ইমেইল', order:'অর্ডার', customer:'কাস্টমার',
    login:'লগইন', logout:'লগআউট', welcome:'স্বাগতম', loading:'লোড হচ্ছে...',
    total_sales:'মোট বিক্রয়', total_orders:'মোট অর্ডার', total_products:'মোট পণ্য', total_customers:'মোট কাস্টমার',
    today_sales:'আজকের বিক্রয়', pending_orders:'অপেক্ষমাণ', low_stock:'কম স্টক', out_of_stock:'স্টক শেষ',
    recent_orders:'সাম্প্রতিক অর্ডার', top_products:'শীর্ষ পণ্য', view:'দেখুন',
    add_product:'পণ্য যোগ', edit_product:'পণ্য এডিট', bulk_upload:'বাল্ক আপলোড (CSV)',
    name_bn:'নাম (বাংলা)', name_en:'নাম (English)', desc_bn:'বিবরণ (বাংলা)', desc_en:'বিবরণ (English)',
    sku:'SKU', category:'ক্যাটাগরি', sale_price:'সেল দাম', images:'ছবি', upload:'আপলোড',
    featured:'ফিচার্ড', new_arrival:'নতুন', active:'সক্রিয়', inactive:'নিষ্ক্রিয়',
    duplicate:'ডুপ্লিকেট', hide:'লুকান', show:'দেখান',
    order_no:'অর্ডার নম্বর', customer_name:'কাস্টমারের নাম', amount:'টাকা', payment:'পেমেন্ট',
    update_status:'স্ট্যাটাস আপডেট', mark_paid:'পরিশোধিত', order_details:'অর্ডারের বিবরণ',
    items:'পণ্য', delivery:'ডেলিভারি', discount:'ছাড়', subtotal:'উপমোট', note:'নোট',
    add_category:'ক্যাটাগরি যোগ', edit_category:'ক্যাটাগরি এডিট', image:'ছবি', parent:'প্যারেন্ট',
    add_coupon:'কুপন যোগ', edit_coupon:'কুপন এডিট', code:'কোড', type:'ধরন', value:'মান',
    min_order:'সর্বনিম্ন অর্ডার', expires:'মেয়াদ শেষ', percent:'শতাংশ', fixed:'নির্দিষ্ট',
    add_banner:'ব্যানার যোগ', edit_banner:'ব্যানার এডিট', title_bn:'শিরোনাম (বাংলা)', title_en:'শিরোনাম (English)',
    subtitle_bn:'সাবটাইটেল (বাংলা)', subtitle_en:'সাবটাইটেল (English)', link:'লিংক', placement:'স্থান', sort:'ক্রম',
    add_page:'পেজ যোগ', edit_page:'পেজ এডিট', slug:'স্লাগ', content_bn:'কনটেন্ট (বাংলা)', content_en:'কনটেন্ট (English)',
    site_settings:'ওয়েবসাইট সেটিংস', general:'সাধারণ', contact:'যোগাযোগ', delivery_set:'ডেলিভারি',
    payment_set:'পেমেন্ট', theme:'থিম', seo:'SEO', homepage:'হোমপেজ',
    site_name_bn:'সাইটের নাম (বাংলা)', site_name_en:'সাইটের নাম (English)',
    slogan_bn:'স্লোগান (বাংলা)', slogan_en:'স্লোগান (English)', logo:'লোগো', announcement:'ঘোষণা',
    phone_n:'ফোন', whatsapp_n:'WhatsApp', email_n:'ইমেইল', facebook_n:'Facebook', address_n:'ঠিকানা',
    delivery_inside:'ঢাকার ভিতরে চার্জ', delivery_outside:'ঢাকার বাইরে চার্জ', free_delivery_min:'ফ্রি ডেলিভারি (সর্বনিম্ন)',
    currency:'মুদ্রা', primary_color:'প্রাইমারি রং', enable_cod:'COD চালু', enable_bkash:'bKash চালু',
    enable_nagad:'Nagad চালু', enable_rocket:'Rocket চালু', enable_card:'কার্ড চালু',
    seo_title:'SEO টাইটেল', seo_description:'SEO বর্ণনা', footer_text_bn:'ফুটার টেক্সট (বাংলা)', footer_text_en:'ফুটার টেক্সট (English)',
    business_hours:'কার্যঘণ্টা', maintenance_mode:'মেইনটেন্যান্স মোড', default_language:'ডিফল্ট ভাষা',
    save_settings:'সেটিংস সেভ', settings_saved:'সেটিংস সেভ হয়েছে',
    daily_report:'দৈনিক রিপোর্ট', monthly_report:'মাসিক রিপোর্ট', yearly_report:'বার্ষিক রিপোর্ট',
    date_from:'শুরু', date_to:'শেষ', generate:'তৈরি', export_csv:'CSV ডাউনলোড',
    revenue:'আয়', orders_count:'অর্ডার', profit:'লাভ',
    stock_report:'স্টক রিপোর্ট', popular_products:'জনপ্রিয় পণ্য',
    approve:'অনুমোদন', reject:'বাতিল', pending_review:'অনুমোদনের অপেক্ষায়',
    product:'পণ্য', rating:'রেটিং', comment:'মন্তব্য', by:'দ্বারা',
    backup_download:'ব্যাকআপ ডাউনলোড', restore_backup:'ব্যাকআপ রিস্টোর',
    activity_log:'অ্যাক্টিভিটি লগ', admin_users:'অ্যাডমিন ব্যবহারকারী', add_admin:'অ্যাডমিন যোগ',
    role:'ভূমিকা', created:'তৈরির তারিখ', action:'অ্যাকশন', details:'বিবরণ', time:'সময়',
    change_password:'পাসওয়ার্ড পরিবর্তন', current_password:'বর্তমান পাসওয়ার্ড', new_password:'নতুন পাসওয়ার্ড',
    confirm_delete:'আপনি কি নিশ্চিত মুছে ফেলতে চান?', deleted:'মুছে ফেলা হয়েছে', saved:'সেভ হয়েছে',
    updated:'আপডেট হয়েছে', created_ok:'তৈরি হয়েছে', error:'ত্রুটি', success:'সফল',
    required:'আবশ্যক', optional:'ঐচ্ছিক', all:'সব', all_status:'সব স্ট্যাটাস',
    no_data:'কোনো ডেটা নেই', customer_list:'কাস্টমার তালিকা', order_count:'অর্ডার সংখ্যা', total_spent:'মোট কেনাকাটা',
    member_since:'সদস্য', search_customer:'কাস্টমার খুঁজুন', search_order:'অর্ডার খুঁজুন',
    pending:'অপেক্ষমাণ', processing:'প্রক্রিয়াধীন', shipped:'শিপড', delivered:'ডেলিভার্ড', cancelled:'বাতিল',
    paid:'পরিশোধিত', unpaid:'অপরিশোধিত', paid_status:'পরিশোধিত',
    enter_csv:'CSV ডেটা পেস্ট করুন', csv_hint:'কলাম: name_bn,name_en,price,sale_price,stock,category,sku,description',
    upload_csv:'আপলোড', bulk_result:'ফলাফল', rows_created:'পণ্য তৈরি', rows_error:'ত্রুটি',
    description:'বিবরণ', weight:'ওজন', brand:'ব্র্যান্ড',
    page:'পৃষ্ঠা', of:'এর', next:'পরবর্তী', prev:'পূর্ববর্তী',
    yes:'হ্যাঁ', no:'না', none:'—', select:'নির্বাচন',
    admin_name:'অ্যাডমিনের নাম', admin_email:'ইমেইল', password_n:'পাসওয়ার্ড',
    cannot_delete_self:'নিজেকে মুছতে পারবেন না', duplicate_email:'ইমেইল আগে থেকে আছে',
    invalid_credentials:'ভুল ইমেইল বা পাসওয়ার্ড', login_success:'সফলভাবে লগইন',
    session_expired:'সেশন শেষ', fill_all:'সব ঘর পূরণ করুন',
    product_name:'পণ্যের নাম', order_status:'অর্ডার স্ট্যাটাস', payment_status:'পেমেন্ট স্ট্যাটাস',
    change:'পরিবর্তন', view_site:'সাইট দেখুন',
    low_stock_alert:'স্টক অ্যালার্ট', out_of_stock_alert:'স্টক শেষ',
    inside_dhaka:'ঢাকার ভিতরে', outside_dhaka:'ঢাকার বাইরে',
    announcement_bar:'ঘোষণা বার', enable_announcement:'ঘোষণা চালু',
    custom_css:'কাস্টম CSS', custom_js:'কাস্টম JS',
    instagram_n:'ইনস্টাগ্রাম', youtube_n:'ইউটিউব', tiktok_n:'টিকটক',
    address_bn_n:'ঠিকানা (বাংলা)', address_en_n:'ঠিকানা (English)',
    tax_percent:'ট্যাক্স %', min_order_amount:'সর্বনিম্ন অর্ডার', order_prefix:'অর্ডার প্রিফিক্স',
    allow_guest:'গেস্ট চেকআউট', stock_alert:'স্টক অ্যালার্ট সীমা',
    newsletter:'নিউজলেটার', download_app:'অ্যাপ',
    messages:'মেসেজ', message_from:'প্রেরক', subject:'বিষয়', message:'মেসেজ', admin_reply:'অ্যাডমিন উত্তর',
    reply:'উত্তর দিন', replied:'উত্তর দেওয়া হয়েছে', send_reply:'উত্তর পাঠান', reply_saved:'উত্তর সেভ হয়েছে',
    message_status:'স্ট্যাটাস', mark_closed:'বন্ধ করুন', mark_open:'পুনরায় খুলুন', no_messages:'কোনো মেসেজ নেই',
    write_reply:'উত্তর লিখুন...', guest:'অতিথি',
    live:'লাইভ ভিডিও', live_enabled:'লাইভ ভিডিও চালু', live_hint:'চালু করলে সাইটে Search box-এর পাশে 🔴 Live বাটন দেখাবে',
    live_video:'ভিডিও', no_video:'কোনো ভিডিও আপলোড হয়নি', live_product:'লাইভ পণ্য',
    live_product_hint:'লাইভ ভিডিওর সাথে যে পণ্যটি দেখাবে — ক্রেতারা সরাসরি অর্ডার করতে পারবে',
    morning_product:'সকালের পণ্য',
    settings_categories:{general:'সাধারণ',contact:'যোগাযোগ',delivery:'ডেলিভারি',payment:'পেমেন্ট',theme:'থিম',seo:'SEO',homepage:'হোমপেজ'}
  },
  en: {
    dashboard:'Dashboard', products:'Products', categories:'Categories', orders:'Orders', customers:'Customers',
    coupons:'Coupons', banners:'Banners', pages:'Pages', reviews:'Reviews', reports:'Reports',
    settings:'Settings', backup:'Backup', activity:'Activity', admins:'Admins', password:'Password',
    add:'Add', edit:'Edit', delete:'Delete', save:'Save', cancel:'Cancel', close:'Close',
    search:'Search', status:'Status', actions:'Actions', name:'Name', price:'Price', stock:'Stock',
    total:'Total', date:'Date', phone:'Phone', email:'Email', order:'Order', customer:'Customer',
    login:'Login', logout:'Logout', welcome:'Welcome', loading:'Loading...',
    total_sales:'Total Sales', total_orders:'Total Orders', total_products:'Total Products', total_customers:'Total Customers',
    today_sales:"Today's Sales", pending_orders:'Pending', low_stock:'Low Stock', out_of_stock:'Out of Stock',
    recent_orders:'Recent Orders', top_products:'Top Products', view:'View',
    add_product:'Add Product', edit_product:'Edit Product', bulk_upload:'Bulk Upload (CSV)',
    name_bn:'Name (Bangla)', name_en:'Name (English)', desc_bn:'Description (Bangla)', desc_en:'Description (English)',
    sku:'SKU', category:'Category', sale_price:'Sale Price', images:'Images', upload:'Upload',
    featured:'Featured', new_arrival:'New', active:'Active', inactive:'Inactive',
    duplicate:'Duplicate', hide:'Hide', show:'Show',
    order_no:'Order No', customer_name:'Customer Name', amount:'Amount', payment:'Payment',
    update_status:'Update Status', mark_paid:'Mark Paid', order_details:'Order Details',
    items:'Items', delivery:'Delivery', discount:'Discount', subtotal:'Subtotal', note:'Note',
    add_category:'Add Category', edit_category:'Edit Category', image:'Image', parent:'Parent',
    add_coupon:'Add Coupon', edit_coupon:'Edit Coupon', code:'Code', type:'Type', value:'Value',
    min_order:'Min Order', expires:'Expires', percent:'Percent', fixed:'Fixed',
    add_banner:'Add Banner', edit_banner:'Edit Banner', title_bn:'Title (Bangla)', title_en:'Title (English)',
    subtitle_bn:'Subtitle (Bangla)', subtitle_en:'Subtitle (English)', link:'Link', placement:'Placement', sort:'Sort',
    add_page:'Add Page', edit_page:'Edit Page', slug:'Slug', content_bn:'Content (Bangla)', content_en:'Content (English)',
    site_settings:'Website Settings', general:'General', contact:'Contact', delivery_set:'Delivery',
    payment_set:'Payment', theme:'Theme', seo:'SEO', homepage:'Homepage',
    site_name_bn:'Site Name (Bangla)', site_name_en:'Site Name (English)',
    slogan_bn:'Slogan (Bangla)', slogan_en:'Slogan (English)', logo:'Logo', announcement:'Announcement',
    phone_n:'Phone', whatsapp_n:'WhatsApp', email_n:'Email', facebook_n:'Facebook', address_n:'Address',
    delivery_inside:'Inside Dhaka Charge', delivery_outside:'Outside Dhaka Charge', free_delivery_min:'Free Delivery (Min)',
    currency:'Currency', primary_color:'Primary Color', enable_cod:'Enable COD', enable_bkash:'Enable bKash',
    enable_nagad:'Enable Nagad', enable_rocket:'Enable Rocket', enable_card:'Enable Card',
    seo_title:'SEO Title', seo_description:'SEO Description', footer_text_bn:'Footer Text (Bangla)', footer_text_en:'Footer Text (English)',
    business_hours:'Business Hours', maintenance_mode:'Maintenance Mode', default_language:'Default Language',
    save_settings:'Save Settings', settings_saved:'Settings saved',
    daily_report:'Daily Report', monthly_report:'Monthly Report', yearly_report:'Yearly Report',
    date_from:'From', date_to:'To', generate:'Generate', export_csv:'Download CSV',
    revenue:'Revenue', orders_count:'Orders', profit:'Profit',
    stock_report:'Stock Report', popular_products:'Popular Products',
    approve:'Approve', reject:'Reject', pending_review:'Pending Review',
    product:'Product', rating:'Rating', comment:'Comment', by:'by',
    backup_download:'Download Backup', restore_backup:'Restore Backup',
    activity_log:'Activity Log', admin_users:'Admin Users', add_admin:'Add Admin',
    role:'Role', created:'Created', action:'Action', details:'Details', time:'Time',
    change_password:'Change Password', current_password:'Current Password', new_password:'New Password',
    confirm_delete:'Are you sure you want to delete?', deleted:'Deleted', saved:'Saved',
    updated:'Updated', created_ok:'Created', error:'Error', success:'Success',
    required:'Required', optional:'Optional', all:'All', all_status:'All Status',
    no_data:'No data', customer_list:'Customer List', order_count:'Orders', total_spent:'Total Spent',
    member_since:'Member Since', search_customer:'Search Customer', search_order:'Search Order',
    pending:'Pending', processing:'Processing', shipped:'Shipped', delivered:'Delivered', cancelled:'Cancelled',
    paid:'Paid', unpaid:'Unpaid', paid_status:'Paid',
    enter_csv:'Paste CSV data', csv_hint:'Columns: name_bn,name_en,price,sale_price,stock,category,sku,description',
    upload_csv:'Upload', bulk_result:'Result', rows_created:'Created', rows_error:'Errors',
    description:'Description', weight:'Weight', brand:'Brand',
    page:'Page', of:'of', next:'Next', prev:'Prev',
    yes:'Yes', no:'No', none:'—', select:'Select',
    admin_name:'Admin Name', admin_email:'Email', password_n:'Password',
    cannot_delete_self:'Cannot delete yourself', duplicate_email:'Email already exists',
    invalid_credentials:'Invalid email or password', login_success:'Logged in',
    session_expired:'Session expired', fill_all:'Fill all fields',
    product_name:'Product Name', order_status:'Order Status', payment_status:'Payment Status',
    change:'Change', view_site:'View Site',
    low_stock_alert:'Low Stock Alert', out_of_stock_alert:'Out of Stock Alert',
    inside_dhaka:'Inside Dhaka', outside_dhaka:'Outside Dhaka',
    announcement_bar:'Announcement Bar', enable_announcement:'Enable Announcement',
    custom_css:'Custom CSS', custom_js:'Custom JS',
    instagram_n:'Instagram', youtube_n:'YouTube', tiktok_n:'TikTok',
    address_bn_n:'Address (Bangla)', address_en_n:'Address (English)',
    tax_percent:'Tax %', min_order_amount:'Min Order Amount', order_prefix:'Order Prefix',
    messages:'Messages', message_from:'From', subject:'Subject', message:'Message', admin_reply:'Admin Reply',
    reply:'Reply', replied:'Replied', send_reply:'Send Reply', reply_saved:'Reply saved',
    message_status:'Status', mark_closed:'Close', mark_open:'Reopen', no_messages:'No messages',
    write_reply:'Write a reply...', guest:'Guest',
    live:'Live Video', live_enabled:'Enable Live Video', live_hint:'When on, a 🔴 Live button appears next to the search box',
    live_video:'Video', no_video:'No video uploaded', live_product:'Live Product',
    live_product_hint:'Product shown with the live video — customers can order directly',
    morning_product:'Morning Product',
    allow_guest:'Guest Checkout', stock_alert:'Stock Alert Threshold',
    newsletter:'Newsletter', download_app:'App',
    settings_categories:{general:'General',contact:'Contact',delivery:'Delivery',payment:'Payment',theme:'Theme',seo:'SEO',homepage:'Homepage'}
  }
};
const t = k => (AT[admLang] && AT[admLang][k]) || AT.bn[k] || k;

const NAV = [
  ['dashboard', '📊', 'dashboard'],
  ['products', '📦', 'products'], ['categories', '🗂️', 'categories'], ['orders', '🧾', 'orders'],
  ['customers', '👥', 'customers'], ['reviews', '⭐', 'reviews'], ['messages', '💬', 'messages'], ['live', '🔴', 'live'],
  ['coupons', '🎟️', 'coupons'], ['banners', '🖼️', 'banners'], ['pages', '📄', 'pages'],
  ['reports', '📈', 'reports'],
  ['settings', '⚙️', 'settings'], ['backup', '💾', 'backup'], ['activity', '📋', 'activity'], ['admins', '🔐', 'admins'], ['password', '🔑', 'password']
];

// ---------- helpers ----------
async function api(url, opts = {}) {
  const isForm = opts.body instanceof FormData;
  const r = await fetch(url, {
    credentials: 'same-origin',
    headers: isForm ? {} : { 'Content-Type': 'application/json' },
    ...opts,
    body: isForm ? opts.body : (opts.body ? JSON.stringify(opts.body) : undefined)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || 'error'); e.data = data; throw e; }
  return data;
}
function toast(msg, err) {
  const el = $('#toast'); el.textContent = msg; el.className = 'toast' + (err ? ' err' : '');
  setTimeout(() => el.classList.add('hidden'), 2500);
  requestAnimationFrame(() => el.classList.remove('hidden'));
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '৳ ' + Number(n || 0).toLocaleString('en-BD');
const fmtD = d => d ? new Date(d.replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const statusPill = s => `<span class="status-pill ${s}">${t(s) || s}</span>`;
const payPill = s => `<span class="pay-pill ${s === 'paid' ? 'paid' : 'unpaid'}">${t(s)}</span>`;
function openModal(html) { $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

let msgUnread = 0;
function renderNav() {
  $('#side-nav').innerHTML = NAV.map(([id, ic, key]) => {
    const badge = id === 'messages' && msgUnread > 0 ? ` <span class="nav-badge">${msgUnread > 99 ? '99+' : msgUnread}</span>` : '';
    return `<a href="javascript:void" data-pg="${id}" class="${currentPage === id ? 'on' : ''}">${ic} ${t(key)}${badge}</a>`;
  }).join('');
  $$('#side-nav a').forEach(a => a.onclick = () => go(a.dataset.pg));
  $('#page-title').textContent = t(currentPage);
}
async function pollMsgUnread() {
  try {
    const r = await api('/api/admin/chat/unread-count').catch(() => api('/api/admin/messages/unread-count'));
    const c = r.count || 0;
    if (c !== msgUnread) { msgUnread = c; renderNav(); }
  } catch {}
}
setInterval(pollMsgUnread, 30000);
function go(page) { currentPage = page; renderNav(); loadPage(page); $('#sidebar')?.classList?.remove('open'); document.querySelector('.sidebar').classList.remove('open'); }
async function loadPage(p) {
  content.innerHTML = `<div class="panel" style="text-align:center;padding:60px">${t('loading')}</div>`;
  try {
    ({ dashboard: pgDashboard, products: pgProducts, categories: pgCategories, orders: pgOrders,
       customers: pgCustomers, coupons: pgCoupons, banners: pgBanners, pages: pgPages,
       reviews: pgReviews, reports: pgReports, settings: pgSettings, backup: pgBackup,
       activity: pgActivity, admins: pgAdmins, password: pgPassword, messages: pgMessages, live: pgLive }[p] || pgDashboard)();
  } catch (e) { content.innerHTML = `<div class="panel" style="color:var(--primary)">${e.message}</div>`; }
}

// ---------- Dashboard ----------
async function pgDashboard() {
  const d = await api('/api/admin/dashboard');
  const s = d.stats;
  const stat = (icon, bg, lbl, val) => `<div class="stat-card"><div class="ic" style="background:${bg}">${icon}</div>
    <div><div class="num">${val}</div><div class="lbl">${lbl}</div></div></div>`;
  const maxSale = Math.max(...d.chart.map(c => c.sales), 1);
  content.innerHTML = `
    <div class="stat-grid">
      ${stat('💰','#ffe8e8',t('total_sales'),money(s.total_sales))}
      ${stat('🧾','#e3f2fd',t('total_orders'),s.total_orders)}
      ${stat('📦','#e8f5e9',t('total_products'),s.total_products)}
      ${stat('👥','#fff3e0',t('total_customers'),s.total_customers)}
      ${stat('📅','#f3e5f5',t('today_sales'),money(s.today_sales))}
      ${stat('⏳','#fff8e1',t('pending_orders'),s.pending_orders)}
      ${stat('⚠️','#ffebee',t('low_stock'),s.low_stock)}
      ${stat('🚫','#ffcdd2',t('out_of_stock'),s.out_of_stock)}
    </div>
    <div class="panel"><h3>${t('chart_sales')} — ${t('last_30') || '৩০ দিন'}</h3>
      <div class="chart-bars">${d.chart.map(c => `<div class="bar" style="height:${Math.max(4, c.sales / maxSale * 160)}px" title="${c.d}: ${money(c.sales)}"><small>${c.d.slice(5)}</small></div>`).join('') || `<p>${t('no_data')}</p>`}</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px" class="dash-grid">
      <div class="panel"><h3>${t('recent_orders')} <a href="javascript:void" onclick="go('orders')" style="font-size:.8rem;color:var(--primary)">${t('view')} →</a></h3>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>${t('order_no')}</th><th>${t('customer_name')}</th><th>${t('total')}</th><th>${t('order_status')}</th><th>${t('date')}</th></tr></thead>
        <tbody>${d.recent.map(o => `<tr><td><b>${esc(o.order_no)}</b></td><td>${esc(o.customer_name)}</td><td>${money(o.total)}</td><td>${statusPill(o.status)}</td><td>${fmtD(o.created_at)}</td></tr>`).join('') || `<tr><td colspan="5" style="text-align:center">${t('no_data')}</td></tr>`}</tbody></table></div>
      </div>
      <div class="panel"><h3>${t('top_products')}</h3>
        <table class="data-table"><thead><tr><th>${t('product')}</th><th>${t('items')}</th><th>${t('revenue') || t('total')}</th></tr></thead>
        <tbody>${d.top.map(p => { const imgs = JSON.parse(p.images || '[]'); return `<tr><td><div style="display:flex;gap:8px;align-items:center">${imgs[0] ? `<img class="thumb" src="${esc(imgs[0])}">` : ''}<span>${esc(admLang === 'en' ? (p.name_en || p.name_bn) : (p.name_bn || p.name_en))}</span></div></td><td>${p.qty}</td><td>${money(p.revenue)}</td></tr>`; }).join('') || `<tr><td colspan="3" style="text-align:center">${t('no_data')}</td></tr>`}</tbody></table>
      </div>
    </div>`;
}

// ---------- Products ----------
let prodPage = 1;
async function pgProducts() {
  const q = $('#prod-search')?.value || '';
  const cat = $('#prod-cat')?.value || '';
  const st = $('#prod-status')?.value || '';
  const d = await api(`/api/admin/products?page=${prodPage}&limit=15&search=${encodeURIComponent(q)}&category=${cat}&status=${st}`);
  const pages = Math.ceil(d.total / 15);
  content.innerHTML = `
    <div class="toolbar">
      <input type="search" id="prod-search" placeholder="${t('search')}..." value="${esc(q)}" onkeydown="if(event.key==='Enter')pgProducts()">
      <select id="prod-cat"><option value="">${t('category')} — ${t('all')}</option>${categories.map(c => `<option value="${c.id}" ${String(c.id) === cat ? 'selected' : ''}>${esc(admLang === 'en' ? (c.name_en || c.name_bn) : (c.name_bn || c.name_en))}</option>`).join('')}</select>
      <select id="prod-status"><option value="">${t('status')} — ${t('all')}</option>
        <option value="active" ${st === 'active' ? 'selected' : ''}>${t('active')}</option>
        <option value="inactive" ${st === 'inactive' ? 'selected' : ''}>${t('inactive')}</option></select>
      <button class="btn primary sm" onclick="pgProducts()">${t('search')}</button>
      <span style="flex:1"></span>
      <button class="btn outline sm" onclick="bulkModal()">📄 ${t('bulk_upload')}</button>
      <button class="btn primary sm" onclick="productModal()">+ ${t('add_product')}</button>
    </div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th></th><th>${t('product_name')}</th><th>${t('sku')}</th><th>${t('category')}</th><th>${t('price')}</th><th>${t('sale_price')}</th><th>${t('stock')}</th><th>${t('sales') || 'বিক্রয়'}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${d.products.map(p => { const imgs = JSON.parse(p.images || '[]'); return `<tr>
        <td>${imgs[0] ? `<img class="thumb" src="${esc(imgs[0])}">` : '—'}</td>
        <td><b>${esc(admLang === 'en' ? (p.name_en || p.name_bn) : (p.name_bn || p.name_en))}</b>${p.featured ? ' ⭐' : ''}${p.is_new ? ' 🆕' : ''}</td>
        <td>${esc(p.sku || '—')}</td>
        <td>${esc(p.cat_bn || p.cat_en || '—')}</td>
        <td>${money(p.price)}</td><td>${p.sale_price ? money(p.sale_price) : '—'}</td>
        <td style="${p.stock <= 5 ? 'color:var(--primary);font-weight:700' : ''}">${p.stock}</td>
        <td>${p.sales_count}</td>
        <td>${p.status ? `<span class="status-pill delivered">${t('active')}</span>` : `<span class="status-pill cancelled">${t('inactive')}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick="productModal(${p.id})">${t('edit')}</button>
          <button class="btn sm ghost" onclick="dupProduct(${p.id})">${t('duplicate')}</button>
          <button class="btn sm ghost" onclick="toggleProduct(${p.id},${p.status})">${p.status ? t('hide') : t('show')}</button>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delProduct(${p.id})">${t('delete')}</button>
        </div></td></tr>`; }).join('') || `<tr><td colspan="10" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
    </tbody></table></div></div>
    ${pages > 1 ? `<div class="toolbar" style="justify-content:center;margin-top:14px">
      <button class="btn sm ghost" ${prodPage <= 1 ? 'disabled' : ''} onclick="prodPage--;pgProducts()">‹ ${t('prev')}</button>
      <span>${prodPage} / ${pages}</span>
      <button class="btn sm ghost" ${prodPage >= pages ? 'disabled' : ''} onclick="prodPage++;pgProducts()">${t('next')} ›</button></div>` : ''}`;
}
async function toggleProduct(id, status) {
  const p = await api('/api/admin/products/' + id);
  const imgs = JSON.parse(p.images || '[]');
  const fd = new FormData();
  Object.entries({ ...p, images: JSON.stringify(imgs), status: status ? 0 : 1 }).forEach(([k, v]) => fd.append(k, v ?? ''));
  await api('/api/admin/products/' + id, { method: 'PUT', body: fd });
  toast(t('updated')); pgProducts();
}
async function dupProduct(id) { await api(`/api/admin/products/${id}/duplicate`, { method: 'POST' }); toast(t('created_ok')); pgProducts(); }
async function delProduct(id) {
  if (!confirm(t('confirm_delete'))) return;
  await api('/api/admin/products/' + id, { method: 'DELETE' }); toast(t('deleted')); pgProducts();
}

async function productModal(id) {
  let p = {};
  if (id) p = await api('/api/admin/products/' + id);
  const imgs = p.images ? JSON.parse(p.images) : [];
  openModal(`
    <h3 style="margin-bottom:16px">${id ? t('edit_product') : t('add_product')}</h3>
    <form id="prod-form" enctype="multipart/form-data">
      <div class="form-grid">
        <div class="field"><label>${t('name_bn')} *</label><input name="name_bn" required value="${esc(p.name_bn || '')}"></div>
        <div class="field"><label>${t('name_en')}</label><input name="name_en" value="${esc(p.name_en || '')}"></div>
        <div class="field"><label>${t('sku')}</label><input name="sku" value="${esc(p.sku || '')}"></div>
        <div class="field"><label>${t('category')}</label>
          <select name="category_id"><option value="">—</option>${categories.map(c => `<option value="${c.id}" ${p.category_id == c.id ? 'selected' : ''}>${esc(admLang === 'en' ? (c.name_en || c.name_bn) : (c.name_bn || c.name_en))}</option>`).join('')}</select></div>
        <div class="field"><label>${t('price')} *</label><input name="price" type="number" step="0.01" min="0" required value="${p.price ?? ''}"></div>
        <div class="field"><label>${t('sale_price')}</label><input name="sale_price" type="number" step="0.01" min="0" value="${p.sale_price ?? ''}"></div>
        <div class="field"><label>${t('stock')}</label><input name="stock" type="number" min="0" value="${p.stock ?? 0}"></div>
        <div class="field"><label>${t('status')}</label>
          <select name="status"><option value="1" ${p.status !== 0 ? 'selected' : ''}>${t('active')}</option><option value="0" ${p.status === 0 ? 'selected' : ''}>${t('inactive')}</option></select></div>
        <div class="field full"><label>${t('desc_bn')}</label><textarea name="desc_bn">${esc(p.desc_bn || '')}</textarea></div>
        <div class="field full"><label>${t('desc_en')}</label><textarea name="desc_en">${esc(p.desc_en || '')}</textarea></div>
        <div class="field full">
          <label>${t('images')} — ${t('existing')}</label>
          <div class="img-preview-row" id="existing-imgs">${imgs.map((im, i) => `<div class="ip"><img src="${esc(im)}"><button type="button" class="rm-img" onclick="rmImg(${id},${i},this)">✕</button></div>`).join('')}</div>
          <input type="file" name="images" multiple accept="image/*" style="margin-top:10px">
          <input type="hidden" name="images_json" id="images-json" value="${esc(JSON.stringify(imgs))}">
        </div>
        <div class="field full" style="display:flex;gap:20px">
          <label class="check-line"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}> ${t('featured')}</label>
          <label class="check-line"><input type="checkbox" name="is_new" ${p.is_new ? 'checked' : ''}> ${t('new_arrival')}</label>
          <label class="check-line"><input type="checkbox" name="morning" ${p.morning ? 'checked' : ''}> ${t('morning_product')}</label>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:18px;justify-content:flex-end">
        <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn primary">${t('save')}</button>
      </div></form>`);
  $('#prod-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    fd.append('images', $('#images-json').value);
    fd.set('featured', fd.get('featured') ? '1' : '0');
    fd.set('is_new', fd.get('is_new') ? '1' : '0');
    fd.set('morning', fd.get('morning') ? '1' : '0');
    try {
      if (id) await api('/api/admin/products/' + id, { method: 'PUT', body: fd });
      else await api('/api/admin/products', { method: 'POST', body: fd });
      closeModal(); toast(t('saved')); pgProducts();
    } catch (err) { toast(err.message, true); }
  };
}
async function rmImg(pid, idx, btn) {
  await api(`/api/admin/products/${pid}/images`, { method: 'DELETE', body: { index: idx } });
  btn.parentElement.remove();
  // update hidden json
  const remaining = $$('#existing-imgs img').map(i => i.src);
  $('#images-json').value = JSON.stringify(remaining);
}

function bulkModal() {
  openModal(`
    <h3>${t('bulk_upload')}</h3>
    <p style="font-size:.85rem;color:var(--muted)">${t('csv_hint')}</p>
    <div class="field"><label>CSV</label><textarea id="bulk-csv" rows="8" placeholder="name_bn,name_en,price,sale_price,stock,category,sku,description&#10;র-sync..." style="width:100%;font-family:monospace;font-size:.8rem"></textarea></div>
    <div style="display:flex;gap:10px;margin-top:14px;justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn primary" onclick="doBulk()">${t('upload')}</button></div>
    <div id="bulk-result"></div>`);
}
async function doBulk() {
  const csv = $('#bulk-csv').value.trim();
  if (!csv) return;
  const r = await api('/api/admin/products/bulk', { method: 'POST', body: { csv } });
  $('#bulk-result').innerHTML = `<div class="panel" style="margin-top:14px"><b>${t('bulk_result')}:</b> ${t('rows_created')}: ${r.created}, ${t('rows_error')}: ${r.errors.length}
    ${r.errors.length ? '<ul style="font-size:.8rem;color:var(--primary)">' + r.errors.map(e => `<li>${esc(e)}</li>`).join('') + '</ul>' : ''}</div>`;
  toast(`${r.created} ${t('created_ok')}`);
}

// ---------- Categories ----------
async function pgCategories() {
  categories = await api('/api/admin/categories');
  content.innerHTML = `
    <div class="toolbar"><span style="flex:1"></span><button class="btn primary sm" onclick="catModal()">+ ${t('add_category')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th></th><th>${t('name_bn')}</th><th>${t('name_en')}</th><th>${t('slug')}</th><th>${t('products')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${categories.map(c => `<tr>
        <td>${c.image ? `<img class="thumb" src="${esc(c.image)}">` : '—'}</td>
        <td><b>${esc(c.name_bn)}</b></td><td>${esc(c.name_en)}</td><td>${esc(c.slug)}</td>
        <td>${c.product_count}</td>
        <td>${c.status ? `<span class="status-pill delivered">${t('active')}</span>` : `<span class="status-pill cancelled">${t('inactive')}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick="catModal(${c.id})">${t('edit')}</button>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delCat(${c.id})">${t('delete')}</button>
        </div></td></tr>`).join('')}</tbody></table></div></div>`;
}
function catModal(id) {
  const c = id ? categories.find(x => x.id === id) : {};
  openModal(`<h3>${id ? t('edit_category') : t('add_category')}</h3>
    <form id="cat-form" enctype="multipart/form-data">
      <div class="form-grid">
        <div class="field"><label>${t('name_bn')} *</label><input name="name_bn" required value="${esc(c.name_bn || '')}"></div>
        <div class="field"><label>${t('name_en')}</label><input name="name_en" value="${esc(c.name_en || '')}"></div>
        <div class="field"><label>${t('slug')}</label><input name="slug" value="${esc(c.slug || '')}"></div>
        <div class="field"><label>${t('sort')}</label><input name="sort" type="number" value="${c.sort ?? 0}"></div>
        <div class="field"><label>${t('status')}</label><select name="status"><option value="1" ${c.status !== 0 ? 'selected' : ''}>${t('active')}</option><option value="0" ${c.status === 0 ? 'selected' : ''}>${t('inactive')}</option></select></div>
        <div class="field"><label>${t('image')}</label>${c.image ? `<img src="${esc(c.image)}" class="thumb" style="margin-bottom:6px">` : ''}<input type="file" name="image" accept="image/*"><input type="hidden" name="image" value="${esc(c.image || '')}" disabled></div>
      </div>
      <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end">
        <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn primary">${t('save')}</button></div></form>`);
  $('#cat-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!fd.get('image') || fd.get('image') instanceof File === false) fd.delete('image');
    try {
      if (id) await api('/api/admin/categories/' + id, { method: 'PUT', body: fd });
      else await api('/api/admin/categories', { method: 'POST', body: fd });
      closeModal(); toast(t('saved')); pgCategories();
    } catch (err) { toast(err.message, true); }
  };
}
async function delCat(id) {
  if (!confirm(t('confirm_delete'))) return;
  await api('/api/admin/categories/' + id, { method: 'DELETE' }); toast(t('deleted')); pgCategories();
}

// ---------- Orders ----------
let ordPage = 1, ordStatus = '', ordSearch = '';
async function pgOrders() {
  const d = await api(`/api/admin/orders?page=${ordPage}&limit=15&status=${ordStatus}&search=${encodeURIComponent(ordSearch)}`);
  const pages = Math.ceil(d.total / 15);
  content.innerHTML = `
    <div class="toolbar">
      <input type="search" id="ord-search" placeholder="${t('search_order')}..." value="${esc(ordSearch)}" onkeydown="if(event.key==='Enter'){ordSearch=this.value;pgOrders()}">
      <select onchange="ordStatus=this.value;pgOrders()">
        <option value="">${t('all_status')}</option>
        ${['pending','processing','shipped','delivered','cancelled'].map(s => `<option value="${s}" ${ordStatus === s ? 'selected' : ''}>${t(s)}</option>`).join('')}
      </select>
      <span style="flex:1"></span>
    </div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('order_no')}</th><th>${t('customer_name')}</th><th>${t('phone')}</th><th>${t('items')}</th><th>${t('total')}</th><th>${t('payment')}</th><th>${t('order_status')}</th><th>${t('date')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${d.orders.map(o => `<tr>
        <td><b>${esc(o.order_no)}</b></td><td>${esc(o.customer_name)}</td><td>${esc(o.phone)}</td>
        <td>—</td><td>${money(o.total)}</td>
        <td>${esc(o.payment_method)} ${payPill(o.payment_status)}</td>
        <td>${statusPill(o.status)}</td><td>${fmtD(o.created_at)}</td>
        <td><button class="btn sm primary" onclick="orderModal('${esc(o.order_no)}')">${t('view')}</button></td></tr>`).join('') || `<tr><td colspan="9" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
      </tbody></table></div></div>
    ${pages > 1 ? `<div class="toolbar" style="justify-content:center;margin-top:14px">
      <button class="btn sm ghost" ${ordPage <= 1 ? 'disabled' : ''} onclick="ordPage--;pgOrders()">‹</button>
      <span>${ordPage}/${pages}</span>
      <button class="btn sm ghost" ${ordPage >= pages ? 'disabled' : ''} onclick="ordPage++;pgOrders()">›</button></div>` : ''}`;
}
async function orderModal(no) {
  const o = await api('/api/admin/orders/' + encodeURIComponent(no));
  openModal(`
    <h3>${t('order_details')} — ${esc(o.order_no)}</h3>
    <div class="form-grid">
      <div class="field"><label>${t('customer_name')}</label><div>${esc(o.customer_name)}</div></div>
      <div class="field"><label>${t('phone')}</label><div>${esc(o.phone)}</div></div>
      <div class="field full"><label>${t('address')}</label><div>${esc(o.address)}${o.upazila ? ', ' + esc(o.upazila) : ''}${o.district ? ', ' + esc(o.district) : ''}</div></div>
      <div class="field"><label>${t('date')}</label><div>${fmtD(o.created_at)}</div></div>
      <div class="field"><label>${t('payment')}</label><div>${esc(o.payment_method)} — ${payPill(o.payment_status)}</div></div>
      <div class="field full"><label>${t('order_status')}</label>
        <select id="om-status">${['pending','processing','shipped','delivered','cancelled'].map(s => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label>${t('payment_status')}</label>
        <select id="om-pay"><option value="pending" ${o.payment_status !== 'paid' ? 'selected' : ''}>${t('unpaid')}</option><option value="paid" ${o.payment_status === 'paid' ? 'selected' : ''}>${t('paid')}</option></select></div>
      ${o.note ? `<div class="field full"><label>${t('note')}</label><div>${esc(o.note)}</div></div>` : ''}
      <div class="field full"><label>${t('items')}</label>
        <table class="data-table"><thead><tr><th>${t('product')}</th><th>${t('price')}</th><th>Qty</th><th>${t('total')}</th></tr></thead>
        <tbody>${o.items.map(i => `<tr><td>${esc(admLang === 'en' ? (i.name_en || i.name_bn) : (i.name_bn || i.name_en))}</td><td>${money(i.price)}</td><td>${i.qty}</td><td>${money(i.price * i.qty)}</td></tr>`).join('')}</tbody></table></div>
      <div class="field full">
        <div class="summary-row"><span>${t('subtotal')}</span><b>${money(o.subtotal)}</b></div>
        <div class="summary-row"><span>${t('delivery')}</span><b>${money(o.delivery_charge)}</b></div>
        ${o.discount ? `<div class="summary-row"><span>${t('discount')} ${o.coupon_code ? '(' + esc(o.coupon_code) + ')' : ''}</span><b>− ${money(o.discount)}</b></div>` : ''}
        <div class="summary-row total"><span>${t('total')}</span><b>${money(o.total)}</b></div>
      </div>
    </div>
    <div style="display:flex;gap:10px;margin-top:8px;justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">${t('close')}</button>
      <button class="btn primary" onclick="saveOrderStatus('${esc(o.order_no)}')">${t('save')}</button></div>`);
}
async function saveOrderStatus(no) {
  await api('/api/admin/orders/' + encodeURIComponent(no) + '/status', { method: 'PUT', body: { status: $('#om-status').value } });
  await api('/api/admin/orders/' + encodeURIComponent(no) + '/payment', { method: 'PUT', body: { payment_status: $('#om-pay').value } });
  closeModal(); toast(t('updated')); pgOrders();
}

// ---------- Customers ----------
async function pgCustomers() {
  const q = $('#cust-search')?.value || '';
  const d = await api('/api/admin/customers?limit=20&search=' + encodeURIComponent(q));
  content.innerHTML = `
    <div class="toolbar"><input type="search" id="cust-search" placeholder="${t('search_customer')}..." value="${esc(q)}" onkeydown="if(event.key==='Enter')pgCustomers()">
      <button class="btn primary sm" onclick="pgCustomers()">${t('search')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('customer')}</th><th>${t('phone')}</th><th>${t('email')}</th><th>${t('order_count')}</th><th>${t('total_spent')}</th><th>${t('member_since')}</th><th>${t('language')}</th></tr></thead>
      <tbody>${d.customers.map(c => `<tr>
        <td><b>${esc(c.name)}</b><br><small style="color:var(--muted)">#${c.id}</small></td>
        <td>${esc(c.phone || '—')}</td><td>${esc(c.email || '—')}</td>
        <td>${c.order_count}</td><td>${money(c.total_spent)}</td><td>${fmtD(c.created_at)}</td>
        <td>${c.lang === 'en' ? 'EN' : 'বাং'}</td></tr>`).join('') || `<tr><td colspan="7" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
      </tbody></table></div></div>`;
}

// ---------- Coupons ----------
async function pgCoupons() {
  const list = await api('/api/admin/coupons');
  content.innerHTML = `
    <div class="toolbar"><span style="flex:1"></span><button class="btn primary sm" onclick="couponModal()">+ ${t('add_coupon')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('code')}</th><th>${t('type')}</th><th>${t('value')}</th><th>${t('min_order')}</th><th>${t('expires')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${list.map(c => `<tr>
        <td><b>${esc(c.code)}</b></td><td>${c.type === 'percent' ? t('percent') : t('fixed')}</td>
        <td>${c.type === 'percent' ? c.value + '%' : money(c.value)}</td><td>${money(c.min_order)}</td>
        <td>${c.expires_at ? fmtD(c.expires_at) : '—'}</td>
        <td>${c.status ? `<span class="status-pill delivered">${t('active')}</span>` : `<span class="status-pill cancelled">${t('inactive')}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick='couponModal(${JSON.stringify(c).replace(/'/g, "&#39;")})'>${t('edit')}</button>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delCoupon(${c.id})">${t('delete')}</button></div></td></tr>`).join('') || `<tr><td colspan="7" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
      </tbody></table></div></div>`;
}
function couponModal(c = {}) {
  openModal(`<h3>${c.id ? t('edit_coupon') : t('add_coupon')}</h3>
    <form id="cp-form"><div class="form-grid">
      <div class="field"><label>${t('code')} *</label><input name="code" required value="${esc(c.code || '')}" style="text-transform:uppercase"></div>
      <div class="field"><label>${t('type')}</label><select name="type"><option value="percent" ${c.type !== 'fixed' ? 'selected' : ''}>${t('percent')} (%)</option><option value="fixed" ${c.type === 'fixed' ? 'selected' : ''}>${t('fixed')} (৳)</option></select></div>
      <div class="field"><label>${t('value')} *</label><input name="value" type="number" step="0.01" required value="${c.value ?? ''}"></div>
      <div class="field"><label>${t('min_order')}</label><input name="min_order" type="number" step="0.01" value="${c.min_order ?? 0}"></div>
      <div class="field"><label>${t('expires')}</label><input name="expires_at" type="date" value="${c.expires_at ? c.expires_at.slice(0, 10) : ''}"></div>
      <div class="field"><label>${t('status')}</label><select name="status"><option value="1" ${c.status !== 0 ? 'selected' : ''}>${t('active')}</option><option value="0" ${c.status === 0 ? 'selected' : ''}>${t('inactive')}</option></select></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end">
      <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn primary">${t('save')}</button></div></form>`);
  $('#cp-form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = { code: f.get('code'), type: f.get('type'), value: +f.get('value'), min_order: +f.get('min_order'), expires_at: f.get('expires_at') || null, status: f.get('status') };
    try {
      if (c.id) await api('/api/admin/coupons/' + c.id, { method: 'PUT', body });
      else await api('/api/admin/coupons', { method: 'POST', body });
      closeModal(); toast(t('saved')); pgCoupons();
    } catch (err) { toast(err.message, true); }
  };
}
async function delCoupon(id) { if (!confirm(t('confirm_delete'))) return; await api('/api/admin/coupons/' + id, { method: 'DELETE' }); pgCoupons(); }

// ---------- Banners ----------
async function pgBanners() {
  const list = await api('/api/admin/banners');
  content.innerHTML = `
    <div class="toolbar"><span style="flex:1"></span><button class="btn primary sm" onclick="bannerModal()">+ ${t('add_banner')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('image')}</th><th>${t('title_bn')}</th><th>${t('placement')}</th><th>${t('link')}</th><th>${t('sort')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${list.map(b => `<tr>
        <td>${b.image ? `<img class="thumb" src="${esc(b.image)}">` : '—'}</td>
        <td><b>${esc(b.title_bn || b.title_en)}</b></td><td>${esc(b.placement)}</td><td>${esc(b.link || '—')}</td>
        <td>${b.sort}</td>
        <td>${b.status ? `<span class="status-pill delivered">${t('active')}</span>` : `<span class="status-pill cancelled">${t('inactive')}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick='bannerModal(${JSON.stringify(b).replace(/'/g, "&#39;")})'>${t('edit')}</button>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delBanner(${b.id})">${t('delete')}</button></div></td></tr>`).join('') || `<tr><td colspan="7" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
      </tbody></table></div></div>`;
}
function bannerModal(b = {}) {
  openModal(`<h3>${b.id ? t('edit_banner') : t('add_banner')}</h3>
    <form id="bn-form" enctype="multipart/form-data"><div class="form-grid">
      <div class="field"><label>${t('title_bn')}</label><input name="title_bn" value="${esc(b.title_bn || '')}"></div>
      <div class="field"><label>${t('title_en')}</label><input name="title_en" value="${esc(b.title_en || '')}"></div>
      <div class="field"><label>${t('subtitle_bn')}</label><input name="subtitle_bn" value="${esc(b.subtitle_bn || '')}"></div>
      <div class="field"><label>${t('subtitle_en')}</label><input name="subtitle_en" value="${esc(b.subtitle_en || '')}"></div>
      <div class="field"><label>${t('link')}</label><input name="link" value="${esc(b.link || '')}" placeholder="#/shop"></div>
      <div class="field"><label>${t('placement')}</label><select name="placement"><option value="home" ${b.placement !== 'promo' ? 'selected' : ''}>home</option><option value="promo" ${b.placement === 'promo' ? 'selected' : ''}>promo</option></select></div>
      <div class="field"><label>${t('sort')}</label><input name="sort" type="number" value="${b.sort ?? 0}"></div>
      <div class="field"><label>${t('status')}</label><select name="status"><option value="1" ${b.status !== 0 ? 'selected' : ''}>${t('active')}</option><option value="0" ${b.status === 0 ? 'selected' : ''}>${t('inactive')}</option></select></div>
      <div class="field full"><label>${t('image')} ${b.image ? '(current: <a href="'+esc(b.image)+'" target="_blank">view</a>)' : ''}</label>
        <input type="file" name="image" accept="image/*"><input type="hidden" name="image_keep" value="${esc(b.image || '')}"></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end">
      <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn primary">${t('save')}</button></div></form>`);
  $('#bn-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!fd.get('image') || fd.get('image').size === 0) { fd.delete('image'); fd.set('image', fd.get('image_keep')); }
    fd.delete('image_keep');
    try {
      if (b.id) await api('/api/admin/banners/' + b.id, { method: 'PUT', body: fd });
      else await api('/api/admin/banners', { method: 'POST', body: fd });
      closeModal(); toast(t('saved')); pgBanners();
    } catch (err) { toast(err.message, true); }
  };
}
async function delBanner(id) { if (!confirm(t('confirm_delete'))) return; await api('/api/admin/banners/' + id, { method: 'DELETE' }); pgBanners(); }

// ---------- Pages ----------
async function pgPages() {
  const list = await api('/api/admin/pages');
  content.innerHTML = `
    <div class="toolbar"><span style="flex:1"></span><button class="btn primary sm" onclick="pageModal()">+ ${t('add_page')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('page_title')}</th><th>${t('slug')}</th><th>${t('status')}</th><th>${t('updated')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${list.map(p => `<tr>
        <td><b>${esc(admLang === 'en' ? (p.title_en || p.title_bn) : (p.title_bn || p.title_en))}</b></td>
        <td>/page/${esc(p.slug)}</td>
        <td>${p.status ? `<span class="status-pill delivered">${t('active')}</span>` : `<span class="status-pill cancelled">${t('inactive')}</span>`}</td>
        <td>${fmtD(p.updated_at)}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick='pageModal(${JSON.stringify(p).replace(/'/g, "&#39;")})'>${t('edit')}</button>
          <a class="btn sm ghost" href="/page/${esc(p.slug)}" target="_blank">👁</a>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delPage(${p.id})">${t('delete')}</button></div></td></tr>`).join('')}</tbody></table></div></div>`;
}
function pageModal(p = {}) {
  openModal(`<h3>${p.id ? t('edit_page') : t('add_page')}</h3>
    <form id="pg-form"><div class="form-grid">
      <div class="field"><label>${t('title_bn')} *</label><input name="title_bn" required value="${esc(p.title_bn || '')}"></div>
      <div class="field"><label>${t('title_en')}</label><input name="title_en" value="${esc(p.title_en || '')}"></div>
      <div class="field"><label>${t('slug')} *</label><input name="slug" required value="${esc(p.slug || '')}" ${p.id ? 'disabled' : ''}></div>
      <div class="field"><label>${t('status')}</label><select name="status"><option value="1" ${p.status !== 0 ? 'selected' : ''}>${t('active')}</option><option value="0" ${p.status === 0 ? 'selected' : ''}>${t('inactive')}</option></select></div>
      <div class="field full"><label>${t('content_bn')}</label><textarea name="content_bn" rows="6">${esc(p.content_bn || '')}</textarea></div>
      <div class="field full"><label>${t('content_en')}</label><textarea name="content_en" rows="6">${esc(p.content_en || '')}</textarea></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end">
      <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn primary">${t('save')}</button></div></form>`);
  $('#pg-form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = { title_bn: f.get('title_bn'), title_en: f.get('title_en'), content_bn: f.get('content_bn'), content_en: f.get('content_en'), status: f.get('status') };
    if (!p.id) body.slug = f.get('slug');
    try {
      if (p.id) await api('/api/admin/pages/' + p.id, { method: 'PUT', body });
      else await api('/api/admin/pages', { method: 'POST', body });
      closeModal(); toast(t('saved')); pgPages();
    } catch (err) { toast(err.message, true); }
  };
}
async function delPage(id) { if (!confirm(t('confirm_delete'))) return; await api('/api/admin/pages/' + id, { method: 'DELETE' }); pgPages(); }

// ---------- Reviews ----------
async function pgReviews() {
  const list = await api('/api/admin/reviews');
  content.innerHTML = `
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('product')}</th><th>${t('customer')}</th><th>${t('rating')}</th><th>${t('comment')}</th><th>${t('date')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${list.map(r => `<tr>
        <td>${esc(admLang === 'en' ? (r.product_name_en || r.product_name) : r.product_name)}</td>
        <td>${esc(r.customer_name)}</td><td>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</td>
        <td style="max-width:280px">${esc(r.comment)}</td><td>${fmtD(r.created_at)}</td>
        <td>${r.status ? `<span class="status-pill delivered">${t('approved')}</span>` : `<span class="status-pill pending">${t('pending_review')}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn sm ghost" onclick="modReview(${r.id},${r.status ? 0 : 1})">${r.status ? t('reject') : t('approve')}</button>
          <button class="btn sm outline" style="color:var(--primary)" onclick="delReview(${r.id})">${t('delete')}</button></div></td></tr>`).join('') || `<tr><td colspan="7" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
      </tbody></table></div></div>`;
}
async function modReview(id, status) { await api('/api/admin/reviews/' + id, { method: 'PUT', body: { status } }); pgReviews(); }
async function delReview(id) { if (!confirm(t('confirm_delete'))) return; await api('/api/admin/reviews/' + id, { method: 'DELETE' }); pgReviews(); }

// ---------- Messages ----------
// ---------- Live chat (admin) ----------
let _chatConv = null, _chatPoll = null;
async function pgMessages() {
  const convs = await api('/api/admin/chat/conversations').catch(() => []);
  content.innerHTML = `
    <div class="panel" style="display:flex;gap:0;min-height:480px;padding:0;overflow:hidden">
      <div id="chat-conv-list" style="width:280px;border-right:1px solid var(--border);overflow-y:auto;flex-shrink:0">
        ${convs.length ? convs.map(c => `<div class="chat-conv ${_chatConv === c.key ? 'on' : ''}" data-key="${esc(c.key)}" onclick="openChatConv('${esc(c.key)}')">
          <div style="display:flex;justify-content:space-between;gap:6px">
            <b style="font-size:.88rem">${esc(c.name || c.phone || c.key)}</b>
            ${c.unread ? `<span class="nav-badge">${c.unread}</span>` : ''}
          </div>
          <div style="font-size:.75rem;color:var(--muted)">${esc((c.last ? c.last.text : '').slice(0, 60))}</div>
          <div style="font-size:.68rem;color:var(--muted)">${fmtD(c.last_at)}</div>
        </div>`).join('') : `<div style="padding:30px;text-align:center;color:var(--muted)">${t('no_messages')}</div>`}
      </div>
      <div id="chat-thread-pane" style="flex:1;display:flex;flex-direction:column;min-width:0">
        <div id="chat-thread" class="chat-thread" style="flex:1;padding:14px"></div>
        <form id="chat-reply-form" style="display:flex;gap:8px;padding:12px;border-top:1px solid var(--border)" onsubmit="return sendChatReply(event)">
          <input id="chat-reply-input" class="chat-input" maxlength="2000" placeholder="${t('write_reply')}..." autocomplete="off">
          <button class="btn primary" type="submit">➤</button>
        </form>
      </div>
    </div>`;
  if (_chatPoll) clearInterval(_chatPoll);
  _chatPoll = setInterval(() => {
    if (currentPage !== 'messages') return;
    const inp = $('#chat-reply-input');
    if (inp && document.activeElement === inp) return; // don't wipe typing
    pgMessages();
  }, 8000);
  if (_chatConv) openChatConv(_chatConv, true);
  else $('#chat-thread').innerHTML = `<div class="chat-empty" style="margin:auto">${t('no_messages') || 'Select a conversation'}</div>`;
}
async function openChatConv(key, silent) {
  _chatConv = key;
  $$('.chat-conv').forEach(el => el.classList.toggle('on', el.dataset.key === key));
  const msgs = await api('/api/admin/chat/thread?key=' + encodeURIComponent(key)).catch(() => []);
  const th = $('#chat-thread'); if (!th) return;
  th.innerHTML = msgs.map(m => {
    const mine = m.sender === 'admin';
    return `<div class="chat-row ${mine ? 'me' : 'them'}">
      ${!mine ? `<div class="chat-who">${esc(m.sender_name || t('guest'))}</div>` : ''}
      <div class="chat-bubble">${esc(m.text)}<div class="chat-time">${fmtD(m.created_at)}</div></div>
    </div>`;
  }).join('') || `<div class="chat-empty">${t('no_messages')}</div>`;
  th.scrollTop = th.scrollHeight;
  pollMsgUnread();
}
async function sendChatReply(e) {
  e.preventDefault();
  const inp = $('#chat-reply-input');
  const text = inp.value.trim(); if (!text || !_chatConv) return false;
  inp.disabled = true;
  await api('/api/admin/chat/reply', { method: 'POST', body: { key: _chatConv, text } });
  inp.value = ''; inp.disabled = false;
  openChatConv(_chatConv, true); pgMessagesRefreshList();
  return false;
}
async function pgMessagesRefreshList() {
  const convs = await api('/api/admin/chat/conversations').catch(() => []);
  // light refresh: just re-render page quietly is heavy; update badge counts only
  pollMsgUnread();
}

// ---------- Live video ----------
async function pgLive() {
  const [cfg, prods] = await Promise.all([
    api('/api/admin/live'),
    api('/api/products?limit=100&lang=' + admLang).catch(() => ({ products: [] }))
  ]);
  content.innerHTML = `
    <div class="panel" style="max-width:720px">
      <h3 style="margin-bottom:16px">🔴 ${t('live')}</h3>
      <div class="form-card">
        <label class="check-line" style="font-size:1rem"><input type="checkbox" id="live-enabled" ${cfg.enabled ? 'checked' : ''}> ${t('live_enabled')}</label>
        <p style="color:var(--muted);font-size:.85rem;margin-top:6px">${t('live_hint')}</p>
      </div>
      <div class="form-card" style="margin-top:14px">
        <h4 style="margin-bottom:10px">${t('live_video')}</h4>
        ${cfg.video ? `<video src="/uploads/${esc(cfg.video)}" controls style="width:100%;max-height:300px;border-radius:10px;background:#000"></video>
          <button class="btn sm danger" style="margin-top:8px" onclick="delLiveVideo()">${t('delete')}</button>` : `<p style="color:var(--muted)">${t('no_video')}</p>`}
        <form id="live-video-form" enctype="multipart/form-data" style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <input type="file" name="video" accept="video/*" required>
          <button class="btn primary sm">${t('upload')}</button>
        </form>
        <div id="live-msg" class="form-msg"></div>
      </div>
      <div class="form-card" style="margin-top:14px">
        <h4 style="margin-bottom:10px">${t('live_product')}</h4>
        <select id="live-product" style="width:100%;padding:11px;border:1px solid var(--border);border-radius:8px">
          <option value="">— ${t('none')} —</option>
          ${prods.products.map(p => `<option value="${p.id}" ${String(p.id) === String(cfg.product_id) ? 'selected' : ''}>${esc(p.name)} — ${money(p.final_price)}</option>`).join('')}
        </select>
        <p style="color:var(--muted);font-size:.85rem;margin-top:6px">${t('live_product_hint')}</p>
        <button class="btn primary" style="margin-top:12px" onclick="saveLiveConfig()">${t('save')}</button>
      </div>
    </div>`;
  $('#live-video-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try { await api('/api/admin/live/video', { method: 'POST', body: fd }); toast(t('saved')); pgLive(); }
    catch (err) { $('#live-msg').textContent = err.message; $('#live-msg').className = 'form-msg err'; }
  };
}
async function delLiveVideo() {
  if (!confirm(t('confirm_delete'))) return;
  await api('/api/admin/live/video', { method: 'DELETE' }); toast(t('deleted')); pgLive();
}
async function saveLiveConfig() {
  await api('/api/admin/live/config', { method: 'POST', body: {
    enabled: $('#live-enabled').checked ? 1 : 0,
    product_id: $('#live-product').value
  }});
  toast(t('saved'));
}

// ---------- Reports ----------
async function pgReports() {
  content.innerHTML = `
    <div class="panel"><h3>${t('reports')}</h3>
      <div class="toolbar">
        <select id="rep-period"><option value="daily">${t('daily_report')}</option><option value="monthly">${t('monthly_report')}</option><option value="yearly">${t('yearly_report')}</option></select>
        <input type="date" id="rep-from"><input type="date" id="rep-to">
        <button class="btn primary sm" onclick="loadReport()">${t('generate')}</button>
        <a class="btn ghost sm" id="rep-export" href="/api/admin/reports/export?period=daily">${t('export_csv')}</a>
      </div>
      <div id="rep-body"><p style="color:var(--muted)">${t('loading')}</p></div>
    </div>`;
  loadReport();
}
async function loadReport() {
  const period = $('#rep-period').value;
  const from = $('#rep-from').value, to = $('#rep-to').value;
  $('#rep-export').href = `/api/admin/reports/export?period=${period}`;
  const d = await api(`/api/admin/reports?period=${period}&from=${from}&to=${to}`);
  $('#rep-body').innerHTML = `
    <div class="stat-grid" style="margin-bottom:16px">
      <div class="stat-card"><div class="num">${d.totals.orders}</div><div class="lbl">${t('orders_count')}</div></div>
      <div class="stat-card"><div class="num">${money(d.totals.revenue)}</div><div class="lbl">${t('revenue')}</div></div>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>${period === 'yearly' ? 'Year' : period === 'monthly' ? 'Month' : 'Date'}</th><th>${t('orders_count')}</th><th>${t('revenue')}</th><th>${t('discount')}</th></tr></thead>
    <tbody>${d.rows.map(r => `<tr><td><b>${esc(r.period)}</b></td><td>${r.orders}</td><td>${money(r.revenue)}</td><td>${money(r.discount)}</td></tr>`).join('') || `<tr><td colspan="4" style="text-align:center">${t('no_data')}</td></tr>`}</tbody></table></div>
    <h4 style="margin:18px 0 10px">${t('top_products')}</h4>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>${t('product')}</th><th>${t('items')}</th><th>${t('revenue')}</th></tr></thead>
    <tbody>${d.topProducts.map(p => `<tr><td>${esc(admLang === 'en' ? (p.name_en || p.name_bn) : (p.name_bn || p.name_en))}</td><td>${p.qty}</td><td>${money(p.revenue)}</td></tr>`).join('') || `<tr><td colspan="3" style="text-align:center">${t('no_data')}</td></tr>`}</tbody></table></div>
    <h4 style="margin:18px 0 10px">${t('stock_report')} (${t('low_stock_alert')})</h4>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>${t('product')}</th><th>${t('sku')}</th><th>${t('price')}</th><th>${t('stock')}</th></tr></thead>
    <tbody>${d.stock.filter(p => p.stock <= 10).map(p => `<tr><td>${esc(admLang === 'en' ? (p.name_en || p.name_bn) : (p.name_bn || p.name_en))}</td><td>${esc(p.sku || '—')}</td><td>${money(p.sale_price || p.price)}</td><td style="color:${p.stock <= 0 ? 'var(--primary)' : '#e76f51'};font-weight:700">${p.stock}</td></tr>`).join('') || `<tr><td colspan="4" style="text-align:center">${t('no_data')}</td></tr>`}</tbody></table></div>`;
}

// ---------- Settings ----------
async function pgSettings() {
  const s = await api('/api/admin/settings');
  const F = (k, label, type = 'text', val) => `<div class="field"><label>${label}</label><input name="${k}" type="${type}" value="${esc(s[k] ?? val ?? '')}"></div>`;
  const C = (k, label) => `<label class="check-line"><input type="checkbox" name="${k}" ${s[k] !== '0' ? 'checked' : ''}> ${label}</label>`;
  content.innerHTML = `
    <form id="set-form"><div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div class="panel"><h3>${t('general')}</h3><div class="form-grid">
        ${F('site_name_bn', t('site_name_bn'))}${F('site_name_en', t('site_name_en'))}
        ${F('slogan_bn', t('slogan_bn'))}${F('slogan_en', t('slogan_en'))}
        ${F('logo', t('logo'))}${F('announcement', t('announcement'))}
        ${F('default_language', t('default_language'))}${F('order_prefix', t('order_prefix'))}
        <div class="field full"><label>${t('enable_announcement')}</label><label class="check-line"><input type="checkbox" name="announcement_bar_enabled" ${s.announcement_bar_enabled !== '0' ? 'checked' : ''}> ${t('announcement_bar')}</label></div>
        <div class="field full"><label>${t('maintenance_mode')}</label><label class="check-line"><input type="checkbox" name="maintenance_mode" ${s.maintenance_mode === '1' ? 'checked' : ''}> Maintenance</label></div>
      </div></div>
      <div class="panel"><h3>${t('contact')}</h3><div class="form-grid">
        ${F('phone', t('phone_n'), 'tel')}${F('whatsapp', t('whatsapp_n'), 'tel')}
        ${F('email', t('email_n'), 'email')}${F('facebook', t('facebook_n'))}
        ${F('instagram', t('instagram_n'))}${F('youtube', t('youtube_n'))}
        ${F('tiktok', t('tiktok_n'))}
        <div class="field full"><label>${t('address_bn_n')}</label><input name="address_bn" value="${esc(s.address_bn || s.address || '')}"></div>
        <div class="field full"><label>${t('address_en_n')}</label><input name="address_en" value="${esc(s.address_en || '')}"></div>
        ${F('business_hours', t('business_hours'))}
      </div></div>
      <div class="panel"><h3>${t('delivery_set')}</h3><div class="form-grid">
        ${F('delivery_inside_dhaka', t('delivery_inside'), 'number')}${F('delivery_outside_dhaka', t('delivery_outside'), 'number')}
        ${F('free_delivery_min', t('free_delivery_min'), 'number')}${F('tax_percent', t('tax_percent'), 'number')}
        ${F('packaging_charge', 'Packaging ৳', 'number')}${F('min_order_amount', t('min_order_amount'), 'number')}
        ${F('stock_alert_threshold', t('stock_alert'), 'number')}
      </div></div>
      <div class="panel"><h3>${t('payment_set')}</h3><div class="form-grid">
        <div class="field full" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          ${C('enable_cod', t('enable_cod'))}${C('enable_bkash', t('enable_bkash'))}
          ${C('enable_nagad', t('enable_nagad'))}${C('enable_rocket', t('enable_rocket'))}
          ${C('enable_card', t('enable_card'))}${C('allow_guest_checkout', t('allow_guest'))}
        </div>
        ${F('currency', t('currency'))}${F('currency_symbol', '৳ symbol')}
      </div></div>
      <div class="panel"><h3>${t('theme')}</h3><div class="form-grid">
        ${F('primary_color', t('primary_color'), 'color')}${F('secondary_color', t('secondary_color'), 'color')}
        ${F('theme_color', 'Theme Color', 'color')}${F('font_family', t('font_family'))}
        ${F('font_size', t('font_size'), 'number')}${F('header_style', t('header_style'))}
        ${F('footer_style', t('footer_style'))}
        <div class="field full"><label>${t('custom_css')}</label><textarea name="custom_css" rows="4" style="font-family:monospace">${esc(s.custom_css || '')}</textarea></div>
        <div class="field full"><label>${t('custom_js')}</label><textarea name="custom_js" rows="4" style="font-family:monospace">${esc(s.custom_js || '')}</textarea></div>
      </div></div>
      <div class="panel"><h3>${t('seo')}</h3><div class="form-grid">
        ${F('seo_title', t('seo_title'))}${F('seo_keywords', 'SEO Keywords')}
        <div class="field full"><label>${t('seo_description')}</label><textarea name="seo_description" rows="3">${esc(s.seo_description || '')}</textarea></div>
        ${F('og_image', t('og_image'))}${F('google_analytics', 'Google Analytics')}
        ${F('facebook_pixel', 'Facebook Pixel')}${F('gtm_id', 'GTM ID')}
        <div class="field full"><label>${t('footer_text_bn')}</label><input name="footer_text_bn" value="${esc(s.footer_text_bn || '')}"></div>
        <div class="field full"><label>${t('footer_text_en')}</label><input name="footer_text_en" value="${esc(s.footer_text_en || '')}"></div>
      </div></div>
    </div>
    <button class="btn primary" style="padding:13px 30px">${t('save_settings')}</button></form>`;
  $('#set-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = {};
    for (const [k, v] of fd.entries()) body[k] = v === 'on' ? '1' : v;
    // unchecked checkboxes aren't in FormData — set known toggles explicitly
    ['announcement_bar_enabled','maintenance_mode','enable_cod','enable_bkash','enable_nagad','enable_rocket','enable_card','allow_guest_checkout'].forEach(k => { body[k] = fd.get(k) ? '1' : '0'; });
    await api('/api/admin/settings', { method: 'PUT', body });
    toast(t('settings_saved'));
    // refresh storefront settings live
    fetch('/api/config').then(r => r.json()).then(d => { window.parent !== window && 0; });
  };
}

// ---------- Backup ----------
async function pgBackup() {
  content.innerHTML = `
    <div class="panel"><h3>💾 ${t('backup')}</h3>
      <p style="color:var(--muted);margin-bottom:14px">${admLang === 'bn' ? 'ডেটাবেজের সম্পূর্ণ ব্যাকআপ ডাউনলোড করুন অথবা ব্যাকআপ ফাইল রিস্টোর করুন।' : 'Download a full database backup or restore a backup file.'}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="btn primary" href="/api/admin/backup">⬇ ${t('backup_download')}</a>
      </div>
      <hr style="margin:20px 0;border:none;border-top:1px solid var(--border)">
      <h4>${t('restore_backup')}</h4>
      <p style="font-size:.85rem;color:var(--primary);margin-bottom:10px">⚠️ ${admLang === 'bn' ? 'রিস্টোরের পর সার্ভার রিস্টার্ট প্রয়োজন হতে পারে।' : 'Server restart may be required after restore.'}</p>
      <input type="file" id="restore-file" accept=".db,.sqlite,.sqlite3" style="margin-bottom:10px">
      <button class="btn outline" onclick="doRestore()">${t('restore_backup')}</button>
      <div id="restore-msg" class="form-msg"></div>
    </div>`;
}
async function doRestore() {
  const f = $('#restore-file').files[0];
  if (!f) return $('#restore-msg').textContent = t('required');
  const fd = new FormData(); fd.append('dbfile', f);
  try {
    await api('/api/admin/backup/restore', { method: 'POST', body: fd });
    $('#restore-msg').textContent = t('updated'); $('#restore-msg').className = 'form-msg ok';
  } catch (e) { $('#restore-msg').textContent = e.message; $('#restore-msg').className = 'form-msg err'; }
}

// ---------- Activity ----------
async function pgActivity() {
  const list = await api('/api/admin/activity');
  content.innerHTML = `<div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
    <thead><tr><th>${t('time')}</th><th>${t('admin_name')}</th><th>${t('action')}</th><th>${t('details')}</th></tr></thead>
    <tbody>${list.map(l => `<tr><td>${fmtD(l.created_at)} ${l.created_at.slice(11, 16)}</td><td>${esc(l.admin_name || 'system')}</td><td><b>${esc(l.action)}</b></td><td>${esc(l.details)}</td></tr>`).join('') || `<tr><td colspan="4" style="text-align:center;padding:30px">${t('no_data')}</td></tr>`}
    </tbody></table></div></div>`;
}

// ---------- Admins ----------
async function pgAdmins() {
  const list = await api('/api/admin/admins');
  content.innerHTML = `
    <div class="toolbar"><span style="flex:1"></span><button class="btn primary sm" onclick="adminModal()">+ ${t('add_admin')}</button></div>
    <div class="panel" style="padding:0"><div class="table-wrap"><table class="data-table">
      <thead><tr><th>${t('admin_name')}</th><th>${t('email')}</th><th>${t('role')}</th><th>${t('created')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${list.map(a => `<tr>
        <td><b>${esc(a.name)}</b>${a.id === admin.id ? ' (you)' : ''}</td><td>${esc(a.email)}</td>
        <td>${a.role === 'super' ? 'Super Admin' : 'Admin'}</td><td>${fmtD(a.created_at)}</td>
        <td>${a.id !== admin.id ? `<button class="btn sm outline" style="color:var(--primary)" onclick="delAdmin(${a.id})">${t('delete')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function adminModal() {
  openModal(`<h3>${t('add_admin')}</h3><form id="adm-form"><div class="form-grid">
    <div class="field"><label>${t('admin_name')} *</label><input name="name" required></div>
    <div class="field"><label>${t('email')} *</label><input name="email" type="email" required></div>
    <div class="field"><label>${t('password')} *</label><input name="password" type="password" minlength="6" required></div>
    <div class="field"><label>${t('role')}</label><select name="role"><option value="admin">Admin</option><option value="super">Super Admin</option></select></div>
  </div>
  <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end">
    <button type="button" class="btn ghost" onclick="closeModal()">${t('cancel')}</button>
    <button class="btn primary">${t('save')}</button></div></form>`);
  $('#adm-form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api('/api/admin/admins', { method: 'POST', body: { name: f.get('name'), email: f.get('email'), password: f.get('password'), role: f.get('role') } });
      closeModal(); toast(t('created_ok')); pgAdmins();
    } catch (err) { toast(err.message, true); }
  };
}
async function delAdmin(id) { if (!confirm(t('confirm_delete'))) return; await api('/api/admin/admins/' + id, { method: 'DELETE' }).catch(e => toast(e.message, true)); pgAdmins(); }

// ---------- Password ----------
function pgPassword() {
  content.innerHTML = `<div class="panel" style="max-width:460px"><h3>${t('change_password')}</h3>
    <form id="pw-form" class="form-grid">
      <div class="field full"><label>${t('current_password')}</label><input name="cur" type="password" required></div>
      <div class="field full"><label>${t('new_password')}</label><input name="new" type="password" minlength="6" required></div>
      <div class="field full"><label>${t('new_password')} (${admLang === 'bn' ? 'আবার' : 'again'})</label><input name="new2" type="password" minlength="6" required></div>
      <div class="field full"><button class="btn primary">${t('save')}</button></div>
    </form><div class="form-msg" id="pw-msg"></div></div>`;
  $('#pw-form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (f.get('new') !== f.get('new2')) return showMsg('pw-msg', 'Passwords do not match', true);
    try {
      await api('/api/admin/change-password', { method: 'POST', body: { current_password: f.get('cur'), new_password: f.get('new') } });
      showMsg('pw-msg', t('updated'), false);
    } catch (err) { showMsg('pw-msg', err.message, true); }
  };
}
function showMsg(id, msg, err) { const el = document.getElementById(id); if (el) { el.textContent = msg; el.className = 'form-msg ' + (err ? 'err' : 'ok'); } }

// ---------- Auth / boot ----------
async function tryLogin(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const r = await api('/api/admin/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
    admin = r.admin;
    $('#login-view').classList.add('hidden');
    $('#panel').classList.remove('hidden');
    $('#admin-name').textContent = admin.name;
    await loadCategories();
    renderNav(); go('dashboard');
  } catch { $('#login-msg').textContent = t('invalid_credentials'); $('#login-msg').className = 'form-msg err'; }
}
async function adminLogout() { await api('/api/auth/logout', { method: 'POST' }); location.reload(); }
async function loadCategories() { categories = await api('/api/admin/categories').catch(() => []); }

$('#admin-login-form').addEventListener('submit', tryLogin);
$('#menu-toggle').onclick = () => document.querySelector('.sidebar').classList.toggle('open');
$('#adm-lang').onclick = () => {
  admLang = admLang === 'bn' ? 'en' : 'bn';
  localStorage.setItem('adm_lang', admLang);
  $('#adm-lang').textContent = admLang === 'bn' ? 'EN' : 'বাং';
  renderNav(); loadPage(currentPage);
};
$('#adm-lang').textContent = admLang === 'bn' ? 'EN' : 'বাং';

// Check existing session
(async () => {
  try {
    const r = await api('/api/admin/me');
    admin = r.admin;
    $('#login-view').classList.add('hidden');
    $('#panel').classList.remove('hidden');
    $('#admin-name').textContent = admin.name;
    await loadCategories();
    renderNav(); go('dashboard');
  } catch {
    $('#login-view').classList.remove('hidden');
  }
})();
