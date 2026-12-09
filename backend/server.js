// backend/server.js — Sweet Shop API (Express 5, JSON-file storage)
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 5000;
// Owner password. Change it by starting the server with:  ADMIN_PASSWORD=mysecret node server.js
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const DATA_FILE = path.join(__dirname, 'data.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const STATUSES = ['Pending', 'Preparing', 'Out for delivery', 'Completed', 'Cancelled'];
const UNITS = ['kg', 'piece'];
const lowStockLimit = (unit) => (unit === 'piece' ? 20 : 5); // flag items running low
const stepFor = (unit) => (unit === 'piece' ? 1 : 0.25); // smallest sellable amount
const maxQtyFor = (unit) => (unit === 'piece' ? 500 : 50);
const unitLabel = (unit, qty) => (unit === 'piece' ? (qty === 1 ? 'piece' : 'pieces') : 'kg');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// ---------------------------------------------------------------- storage
const defaultSettings = {
  shopName: 'Mithai Wala',
  tagline: 'Fresh, handmade Indian sweets — made with pure ghee and a lot of love.',
  phone: '+91 98765 43210',
  address: '12 Sweet Lane, Main Market, India',
  announcement: '🎉 Festival special: free delivery on orders above ₹1000!',
  deliveryCharge: 50,
  freeDeliveryAbove: 1000,
  isOpen: true,
  categories: ['Milk', 'Dry', 'Bengali', 'Fried', 'Ladoo'],
};

const seedSweets = [
  { name: 'Kaju Katli', price: 800, category: 'Dry', stock: 25, featured: true, img: '/uploads/kaju.jpg', description: 'Silky cashew fudge topped with edible silver leaf.' },
  { name: 'Rasgulla', price: 25, unit: 'piece', category: 'Bengali', stock: 120, featured: true, img: '/uploads/rasgulla.jpg', description: 'Spongy cottage-cheese balls soaked in light sugar syrup.' },
  { name: 'Mysore Pak', price: 450, category: 'Milk', stock: 12, featured: false, img: '/uploads/mysore.jpg', description: 'Melt-in-the-mouth gram flour and ghee classic from Karnataka.' },
  { name: 'Gulab Jamun', price: 30, unit: 'piece', category: 'Milk', stock: 150, featured: true, img: '/uploads/gulab.jpg', description: 'Warm khoya dumplings in rose-cardamom syrup.' },
  { name: 'Motichoor Ladoo', price: 35, unit: 'piece', category: 'Ladoo', stock: 100, featured: false, img: '', description: 'Tiny boondi pearls pressed into golden festive ladoos.' },
  { name: 'Kaju Pista Roll', price: 950, category: 'Dry', stock: 4, featured: false, img: '', description: 'Cashew rolls stuffed with crushed pistachio.' },
  { name: 'Jalebi', price: 260, category: 'Fried', stock: 10, featured: false, img: '', description: 'Crisp saffron spirals dipped in warm sugar syrup.' },
  { name: 'Sandesh', price: 420, category: 'Bengali', stock: 9, featured: false, img: '', description: 'Delicate fresh paneer sweet, lightly flavoured with cardamom.' },
].map((s, i) => ({ id: i + 1, available: true, unit: 'kg', ...s }));

let db;
function load() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      return {
        // Older data files had no "unit"; those sweets were all sold by the kg.
        sweets: (d.sweets || []).map((s) => ({ unit: 'kg', ...s })),
        orders: (d.orders || []).map((o) => ({ ...o, items: (o.items || []).map((i) => ({ unit: 'kg', ...i })) })),
        settings: { ...defaultSettings, ...(d.settings || {}) },
        nextSweetId: d.nextSweetId || 1000,
        nextOrderId: d.nextOrderId || 1001,
      };
    } catch (e) {
      console.error('data.json is corrupt, keeping a backup and starting fresh:', e.message);
      fs.copyFileSync(DATA_FILE, DATA_FILE + '.corrupt-' + Date.now());
    }
  }
  return { sweets: seedSweets, orders: [], settings: { ...defaultSettings }, nextSweetId: 1000, nextOrderId: 1001 };
}
function save() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
db = load();
save();

const round2 = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- admin auth
const tokens = new Map(); // token -> expiry
const attempts = new Map(); // ip -> { count, resetAt }

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const exp = tokens.get(token);
  if (!exp || exp < Date.now()) {
    tokens.delete(token);
    return res.status(401).json({ error: 'Please log in as the owner.' });
  }
  next();
}

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip;
  const rec = attempts.get(ip);
  if (rec && rec.resetAt > Date.now() && rec.count >= 8) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  }
  if (!safeEqual(req.body?.password ?? '', ADMIN_PASSWORD)) {
    const cur = rec && rec.resetAt > Date.now() ? rec : { count: 0, resetAt: Date.now() + 5 * 60 * 1000 };
    cur.count += 1;
    attempts.set(ip, cur);
    return res.status(401).json({ error: 'Wrong password.' });
  }
  attempts.delete(ip);
  const token = crypto.randomBytes(24).toString('hex');
  tokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
  res.json({ token });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  tokens.delete((req.headers.authorization || '').replace(/^Bearer /, ''));
  res.json({ ok: true });
});

app.get('/api/admin/check', requireAdmin, (req, res) => res.json({ ok: true }));

// ---------------------------------------------------------------- settings
app.get('/api/settings', (req, res) => res.json(db.settings));

app.put('/api/settings', requireAdmin, (req, res) => {
  const b = req.body || {};
  const str = (v, max) => String(v ?? '').trim().slice(0, max);
  const num = (v, def) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : def);
  const categories = (Array.isArray(b.categories) ? b.categories : String(b.categories ?? '').split(','))
    .map((c) => String(c).trim().slice(0, 30))
    .filter(Boolean);
  if (!str(b.shopName, 60)) return res.status(400).json({ error: 'Shop name is required.' });
  db.settings = {
    shopName: str(b.shopName, 60),
    tagline: str(b.tagline, 200),
    phone: str(b.phone, 30),
    address: str(b.address, 200),
    announcement: str(b.announcement, 200),
    deliveryCharge: num(b.deliveryCharge, db.settings.deliveryCharge),
    freeDeliveryAbove: num(b.freeDeliveryAbove, db.settings.freeDeliveryAbove),
    isOpen: !!b.isOpen,
    categories: [...new Set(categories)].length ? [...new Set(categories)] : db.settings.categories,
  };
  save();
  res.json(db.settings);
});

// ---------------------------------------------------------------- sweets
function cleanSweet(input) {
  const errors = [];
  const name = String(input.name ?? '').trim();
  if (!name || name.length > 80) errors.push('Name is required (max 80 characters).');
  const price = Number(input.price);
  if (!(price > 0 && price <= 100000)) errors.push('Price must be between 1 and 100000.');
  const unit = input.unit === undefined ? 'kg' : input.unit;
  if (!UNITS.includes(unit)) errors.push('Unit must be "kg" or "piece".');
  const stock = Number(input.stock ?? 0);
  if (!(stock >= 0 && stock <= 100000)) errors.push('Stock must be 0 or more.');
  if (unit === 'piece' && !Number.isInteger(stock)) errors.push('Stock for per-piece sweets must be a whole number.');
  const img = String(input.img ?? '').trim();
  if (img && !/^\/uploads\/[\w.-]+$/.test(img) && !/^https?:\/\/\S+$/.test(img)) errors.push('Invalid image.');
  return {
    errors,
    value: {
      name,
      price: round2(price),
      unit,
      stock: round2(stock),
      category: String(input.category ?? '').trim().slice(0, 30) || 'Other',
      description: String(input.description ?? '').trim().slice(0, 300),
      img,
      featured: !!input.featured,
      available: input.available === undefined ? true : !!input.available,
    },
  };
}

app.get('/api/sweets', (req, res) => res.json(db.sweets));

app.post('/api/sweets', requireAdmin, (req, res) => {
  const { errors, value } = cleanSweet(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });
  const sweet = { id: db.nextSweetId++, ...value };
  db.sweets.push(sweet);
  save();
  res.status(201).json(sweet);
});

app.put('/api/sweets/:id', requireAdmin, (req, res) => {
  const sweet = db.sweets.find((s) => s.id === Number(req.params.id));
  if (!sweet) return res.status(404).json({ error: 'Sweet not found.' });
  const { errors, value } = cleanSweet({ ...sweet, ...(req.body || {}) });
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });
  Object.assign(sweet, value);
  save();
  res.json(sweet);
});

app.delete('/api/sweets/:id', requireAdmin, (req, res) => {
  const idx = db.sweets.findIndex((s) => s.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Sweet not found.' });
  db.sweets.splice(idx, 1);
  save();
  res.json({ ok: true });
});

// ---------------------------------------------------------------- image upload
app.post('/api/upload', requireAdmin, (req, res) => {
  const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(req.body?.dataUrl || '');
  if (!m) return res.status(400).json({ error: 'Please upload a PNG, JPG, WEBP or GIF image.' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 5 * 1024 * 1024) return res.status(413).json({ error: 'Image is larger than 5 MB.' });
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const file = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
  res.status(201).json({ url: `/uploads/${file}` });
});

// ---------------------------------------------------------------- orders
const digits = (s) => String(s || '').replace(/\D/g, '');

app.post('/api/orders', (req, res) => {
  if (!db.settings.isOpen) return res.status(409).json({ error: 'The shop is closed right now. Please order later.' });
  const b = req.body || {};
  const name = String(b.name ?? '').trim().slice(0, 80);
  const phone = String(b.phone ?? '').trim();
  const address = String(b.address ?? '').trim().slice(0, 300);
  const note = String(b.note ?? '').trim().slice(0, 200);
  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (digits(phone).length < 10 || digits(phone).length > 13 || !/^[0-9+\-\s()]+$/.test(phone)) {
    return res.status(400).json({ error: 'Please enter a valid phone number.' });
  }
  if (address.length < 5) return res.status(400).json({ error: 'Please enter your delivery address.' });
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  // Merge duplicates, then validate against live stock. Prices always come from the server.
  const wanted = new Map();
  for (const it of b.items) {
    const qty = Number(it.qty);
    if (!Number.isFinite(qty) || qty <= 0) return res.status(400).json({ error: 'Invalid quantity in cart.' });
    wanted.set(Number(it.id), round2((wanted.get(Number(it.id)) || 0) + qty));
  }
  const lines = [];
  for (const [id, qty] of wanted) {
    const s = db.sweets.find((x) => x.id === id);
    if (!s || !s.available) return res.status(409).json({ error: `Sorry, "${s ? s.name : 'an item'}" is no longer available.` });
    // kg sweets sell in 250 g steps, per-piece sweets in whole pieces.
    const steps = qty / stepFor(s.unit);
    if (qty > maxQtyFor(s.unit) || Math.abs(steps - Math.round(steps)) > 1e-9) {
      return res.status(400).json({ error: `Invalid quantity for ${s.name}.` });
    }
    if (s.stock < qty) {
      return res.status(409).json({ error: `Only ${s.stock} ${unitLabel(s.unit, s.stock)} of ${s.name} left. Please reduce the quantity.` });
    }
    lines.push({ sweet: s, qty });
  }

  const subtotal = round2(lines.reduce((t, l) => t + l.sweet.price * l.qty, 0));
  const delivery = subtotal >= db.settings.freeDeliveryAbove ? 0 : db.settings.deliveryCharge;
  const now = new Date().toISOString();
  const order = {
    id: db.nextOrderId++,
    customer: { name, phone, address, note },
    items: lines.map((l) => ({ id: l.sweet.id, name: l.sweet.name, price: l.sweet.price, unit: l.sweet.unit, qty: l.qty, img: l.sweet.img })),
    subtotal,
    delivery,
    total: round2(subtotal + delivery),
    status: 'Pending',
    payment: 'Cash on delivery',
    createdAt: now,
    history: [{ status: 'Pending', at: now }],
  };
  lines.forEach((l) => (l.sweet.stock = round2(l.sweet.stock - l.qty)));
  db.orders.push(order);
  save();
  console.log(`New order #${order.id} from ${name} — ₹${order.total}`);
  res.status(201).json(order);
});

// Customer order tracking: needs both order number and the phone used for the order.
app.get('/api/orders/:id/track', (req, res) => {
  const order = db.orders.find((o) => o.id === Number(req.params.id));
  const p = digits(req.query.phone);
  if (!order || p.length < 10 || digits(order.customer.phone).slice(-10) !== p.slice(-10)) {
    return res.status(404).json({ error: 'No order found with that number and phone.' });
  }
  const { customer, ...rest } = order;
  res.json({ ...rest, customerName: customer.name });
});

app.get('/api/orders', requireAdmin, (req, res) => res.json([...db.orders].reverse()));

app.patch('/api/orders/:id', requireAdmin, (req, res) => {
  const order = db.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  if (order.status === status) return res.json(order);
  if (order.status === 'Cancelled' || order.status === 'Completed') {
    return res.status(409).json({ error: `A ${order.status.toLowerCase()} order can't be changed.` });
  }
  if (status === 'Cancelled') {
    // Put the sweets back on the shelf.
    order.items.forEach((it) => {
      const s = db.sweets.find((x) => x.id === it.id);
      if (s) s.stock = round2(s.stock + it.qty);
    });
  }
  order.status = status;
  order.history.push({ status, at: new Date().toISOString() });
  save();
  res.json(order);
});

// ---------------------------------------------------------------- stats
app.get('/api/stats', requireAdmin, (req, res) => {
  const day = (d) => new Date(d).toLocaleDateString('en-CA');
  const active = db.orders.filter((o) => o.status !== 'Cancelled');
  const today = day(Date.now());

  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = day(d);
    const dayOrders = active.filter((o) => day(o.createdAt) === key);
    last7.push({
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      revenue: round2(dayOrders.reduce((t, o) => t + o.total, 0)),
      orders: dayOrders.length,
    });
  }

  const sold = new Map();
  active.forEach((o) =>
    o.items.forEach((it) => {
      const cur = sold.get(it.id) || { id: it.id, name: it.name, unit: it.unit, qty: 0, revenue: 0 };
      cur.qty = round2(cur.qty + it.qty);
      cur.revenue = round2(cur.revenue + it.qty * it.price);
      sold.set(it.id, cur);
    }),
  );

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, db.orders.filter((o) => o.status === s).length]));
  res.json({
    revenueCompleted: round2(db.orders.filter((o) => o.status === 'Completed').reduce((t, o) => t + o.total, 0)),
    revenueOpen: round2(active.filter((o) => o.status !== 'Completed').reduce((t, o) => t + o.total, 0)),
    ordersTotal: db.orders.length,
    ordersToday: active.filter((o) => day(o.createdAt) === today).length,
    byStatus,
    last7,
    topSellers: [...sold.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    lowStock: db.sweets.filter((s) => s.stock <= lowStockLimit(s.unit)).sort((a, b) => a.stock - b.stock),
    sweetsTotal: db.sweets.length,
  });
});

// ---------------------------------------------------------------- errors
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Sweet Shop API running on http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSWORD) console.log('Owner password is the default "admin123" — set ADMIN_PASSWORD to change it.');
});
