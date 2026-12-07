// server.js — Giridih Bazaar REST API + static host
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { db, init } = require('./db');

init();

const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS-friendly + static: serve PWA + customer + seller
// STATIC_DIR can be absolute (local sandbox) or relative (deploy).
// Default: try ../download relative to this file, then the sandbox absolute path.
let STATIC_DIR = process.env.STATIC_DIR;
if (!STATIC_DIR) {
  const rel = path.join(__dirname, '..', 'download');
  const sandboxAbs = '/home/z/my-project/download';
  const fs = require('fs');
  STATIC_DIR = fs.existsSync(rel) ? rel : (fs.existsSync(sandboxAbs) ? sandboxAbs : rel);
}
console.log('Static dir:', STATIC_DIR);
app.use(express.static(STATIC_DIR));

// ============ HELPERS ============
function rid(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function now() { return Math.floor(Date.now() / 1000); }

// Build a partial UPDATE dynamically (only sets fields present in body)
// fields: { column: {value, type?} }  type: 'int' | 'bool' | 'str'
function buildUpdate(table, fields, whereClause, whereParams) {
  const sets = [];
  const vals = [];
  for (const [col, spec] of Object.entries(fields)) {
    if (spec.value === undefined) continue;
    sets.push(`${col} = ?`);
    if (spec.type === 'int') vals.push(parseInt(spec.value));
    else if (spec.type === 'bool') vals.push(spec.value ? 1 : 0);
    else vals.push(spec.value);
  }
  if (!sets.length) return null;
  const sql = `UPDATE ${table} SET ${sets.join(', ')} ${whereClause}`;
  return { sql, vals: vals.concat(whereParams || []) };
}

// attach products to a shop row
function shopWithProducts(shop) {
  if (!shop) return null;
  const products = db.prepare('SELECT * FROM products WHERE shop_id = ?').all(shop.id);
  const offers = db.prepare('SELECT * FROM offers WHERE shop_id = ? OR shop_id IS NULL').all(shop.id);
  return { ...shop, products, offers };
}

// ============ CUSTOMER API ============

// list shops (with products)
app.get('/api/shops', (req, res) => {
  const shops = db.prepare('SELECT * FROM shops ORDER BY rating DESC').all();
  const withProds = shops.map(s => shopWithProducts(s));
  res.json({ shops: withProds });
});

// single shop
app.get('/api/shops/:id', (req, res) => {
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.id);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  res.json({ shop: shopWithProducts(shop) });
});

// offers for a shop
app.get('/api/offers/:shopId', (req, res) => {
  const offers = db.prepare('SELECT * FROM offers WHERE (shop_id = ? OR shop_id IS NULL) AND active = 1').all(req.params.shopId);
  res.json({ offers });
});

// validate coupon + compute discount
app.post('/api/coupon/validate', (req, res) => {
  const { code, shopId, itemTotal } = req.body || {};
  if (!code || !shopId || itemTotal == null) return res.status(400).json({ error: 'Missing fields' });
  const offer = db.prepare(`SELECT * FROM offers WHERE code = ? COLLATE NOCASE AND active = 1`).get(code.trim());
  if (!offer) return res.status(404).json({ error: 'Invalid coupon code' });
  if (offer.shop_id && offer.shop_id !== shopId) return res.status(400).json({ error: 'Coupon not valid for this shop' });
  if (itemTotal < offer.min_order) return res.status(400).json({ error: `Min order ₹${offer.min_order} chahiye is coupon ke liye` });
  let discount;
  if (offer.discount_type === 'percent') discount = Math.round(itemTotal * offer.discount_value / 100);
  else discount = offer.discount_value;
  res.json({ ok: true, code: offer.code, description: offer.description, discount, discount_type: offer.discount_type, discount_value: offer.discount_value });
});

// create / fetch customer (by phone)
app.post('/api/customers', (req, res) => {
  const { phone, name } = req.body || {};
  if (!phone) return res.status(400).json({ error: 'Phone required' });
  let cust = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
  if (!cust) {
    cust = { id: rid('c'), name: name || '', phone, created_at: now() };
    db.prepare('INSERT INTO customers (id,name,phone) VALUES (?,?,?)').run(cust.id, cust.name, cust.phone);
  }
  res.json({ customer: cust });
});

// saved addresses
app.get('/api/addresses/:customerId', (req, res) => {
  const rows = db.prepare('SELECT * FROM addresses WHERE customer_id = ? ORDER BY created_at DESC').all(req.params.customerId);
  res.json({ addresses: rows });
});
app.post('/api/addresses', (req, res) => {
  const { customer_id, label, full_address, lat, lng } = req.body || {};
  if (!customer_id || !full_address) return res.status(400).json({ error: 'Missing fields' });
  const addr = { id: rid('a'), customer_id, label: label || 'Home', full_address, lat: lat || 0, lng: lng || 0, created_at: now() };
  db.prepare('INSERT INTO addresses (id,customer_id,label,full_address,lat,lng,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(addr.id, addr.customer_id, addr.label, addr.full_address, addr.lat, addr.lng, addr.created_at);
  res.json({ address: addr });
});
app.delete('/api/addresses/:id', (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// place order
app.post('/api/orders', (req, res) => {
  const { shopId, customerName, customerPhone, customerId, address, lat, lng, items, offerCode } = req.body || {};
  if (!shopId || !address || !items || !items.length) return res.status(400).json({ error: 'Missing order fields' });
  if (!customerPhone || !/^[6-9]\d{9}$/.test(customerPhone)) return res.status(400).json({ error: 'Sahi 10-digit mobile likhein' });
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  if (!shop.open) return res.status(400).json({ error: 'Ye dukaan abhi band hai' });

  // validate items + stock, compute item total
  let itemTotal = 0;
  const enriched = [];
  const getItem = db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?');
  for (const it of items) {
    const p = getItem.get(it.id, shopId);
    if (!p) return res.status(400).json({ error: `Product ${it.id} not found` });
    if (!p.stock) return res.status(400).json({ error: `${p.name} ab out of stock hai` });
    const qty = Math.max(1, Math.min(99, parseInt(it.qty) || 1));
    const lineTotal = p.price * qty;
    itemTotal += lineTotal;
    enriched.push({ id: p.id, name: p.name, price: p.price, qty, emoji: p.emoji, veg: p.veg });
  }
  if (shop.min_order > 0 && itemTotal < shop.min_order)
    return res.status(400).json({ error: `Min order ₹${shop.min_order} chahiye` });

  // delivery fee (Swiggy-style: free above threshold else shop's fee)
  const FREE_ABOVE = 299;
  let deliveryFee = itemTotal >= FREE_ABOVE ? 0 : shop.delivery_fee;

  // discount
  let discount = 0;
  if (offerCode) {
    const offer = db.prepare('SELECT * FROM offers WHERE code = ? COLLATE NOCASE AND active = 1').get(offerCode.trim());
    if (offer) {
      if (offer.shop_id && offer.shop_id !== shopId) return res.status(400).json({ error: 'Coupon not valid for this shop' });
      if (itemTotal < offer.min_order) return res.status(400).json({ error: `Min order ₹${offer.min_order} chahiye is coupon ke liye` });
      discount = offer.discount_type === 'percent' ? Math.round(itemTotal * offer.discount_value / 100) : offer.discount_value;
    }
  }
  const total = Math.max(0, itemTotal + deliveryFee - discount);
  const orderId = rid('ORD').toUpperCase().slice(0, 12);

  db.prepare(`INSERT INTO orders (id,shop_id,customer_id,customer_name,customer_phone,address,lat,lng,items_json,item_total,delivery_fee,discount,total,offer_code,payment,status,eta_minutes,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    orderId, shopId, customerId || null, customerName || '', customerPhone, address, lat || 0, lng || 0,
    JSON.stringify(enriched), itemTotal, deliveryFee, discount, total, offerCode || null, 'COD', 'placed', 30, now(), now()
  );
  db.prepare('INSERT INTO order_timeline (order_id,status,ts) VALUES (?,?,?)').run(orderId, 'placed', now());

  res.json({ ok: true, orderId, status: 'placed', itemTotal, deliveryFee, discount, total, eta: 30 });
});

// get order (for customer tracking)
app.get('/api/orders/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  const timeline = db.prepare('SELECT status, ts FROM order_timeline WHERE order_id = ? ORDER BY ts ASC').all(o.id);
  const shop = db.prepare('SELECT id,name,emoji,area,address,lat,lng FROM shops WHERE id = ?').get(o.shop_id);
  res.json({ order: { ...o, items: JSON.parse(o.items_json), timeline }, shop });
});

// customer's order history
app.get('/api/orders/by-phone/:phone', (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC').all(req.params.phone);
  const out = orders.map(o => ({ ...o, items: JSON.parse(o.items_json) }));
  res.json({ orders: out });
});

// ============ SHOP REGISTRATION (new dukaandaar) ============
// Koi bhi naya dukaandaar apni dukaan khud yahan se bana sakta hai.
// Backend ek unique shop ID banata hai, PIN save hota hai, aur seedha login token deta hai.
app.post('/api/shops/register', (req, res) => {
  const { name, area, address, description, delivery_fee, min_order, delivery_time, owner_pin, phone } = req.body || {};
  if (!name || !area || !address) return res.status(400).json({ error: 'Dukaan ka naam, ilaaka aur address zaroori hai' });
  if (!owner_pin || String(owner_pin).length < 4) return res.status(400).json({ error: 'PIN kam se kam 4 digit ka hona chahiye' });
  if (phone && !/^[6-9]\d{9}$/.test(String(phone))) return res.status(400).json({ error: 'Sahi 10-digit mobile likhein (ya khali chhodein)' });

  const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const shop = {
    id,
    name: String(name).trim().slice(0, 60),
    emoji: '🏪',
    area: String(area).trim().slice(0, 80),
    address: String(address).trim().slice(0, 200),
    rating: 4.0,
    delivery_time: delivery_time || '20-30 min',
    min_order: parseInt(min_order) || 0,
    delivery_fee: parseInt(delivery_fee) || 0,
    open: 1,
    description: (description || 'Nayi dukaan — abhi join hui. Products jaldi add karein!').slice(0, 300),
    lat: 0,
    lng: 0,
    owner_pin: String(owner_pin),
    phone: phone ? String(phone) : null,
  };
  db.prepare(`INSERT INTO shops (id,name,emoji,area,address,rating,delivery_time,min_order,delivery_fee,open,description,lat,lng,owner_pin)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    shop.id, shop.name, shop.emoji, shop.area, shop.address, shop.rating, shop.delivery_time,
    shop.min_order, shop.delivery_fee, shop.open, shop.description, shop.lat, shop.lng, shop.owner_pin
  );
  // phone column may not exist in older schemas — ignore failure silently
  try { db.prepare('UPDATE shops SET phone = ? WHERE id = ?').run(shop.phone, shop.id); } catch (_) {}

  const token = crypto.createHash('sha256').update(shop.id + ':' + shop.owner_pin + ':' + (process.env.SECRET || 'giridih')).digest('hex').slice(0, 24);
  res.json({ ok: true, shopId: shop.id, token, shop: shopWithProducts(shop) });
});

// ============ SELLER API ============

// seller login (shopId + owner pin)
app.post('/api/seller/login', (req, res) => {
  const { shopId, pin } = req.body || {};
  if (!shopId || !pin) return res.status(400).json({ error: 'Shop aur PIN chahiye' });
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId);
  if (!shop) return res.status(404).json({ error: 'Dukaan nahi mili' });
  if (String(pin).length < 4) return res.status(400).json({ error: 'PIN kam se kam 4 digit ka hona chahiye' });
  // PIN match — registered shops ke liye exact PIN chahiye, seed shops ka PIN 1234 hai
  if (String(pin) !== String(shop.owner_pin)) return res.status(401).json({ error: 'Galat PIN — phir se try karein' });
  const token = crypto.createHash('sha256').update(shopId + ':' + pin + ':' + (process.env.SECRET || 'giridih')).digest('hex').slice(0, 24);
  res.json({ ok: true, shopId, token, shop: shopWithProducts(shop) });
});

// shop full detail (products + offers)
app.get('/api/seller/:shopId', (req, res) => {
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  res.json({ shop: shopWithProducts(shop) });
});

// update shop settings (open/closed, delivery fee, min order, rating-ish)
app.put('/api/seller/:shopId', (req, res) => {
  const { open, delivery_fee, min_order, delivery_time, name, description, address, lat, lng, rating } = req.body || {};
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  const u = buildUpdate('shops', {
    open: { value: open, type: 'bool' },
    delivery_fee: { value: delivery_fee, type: 'int' },
    min_order: { value: min_order, type: 'int' },
    delivery_time: { value: delivery_time },
    name: { value: name },
    description: { value: description },
    address: { value: address },
    lat: { value: lat, type: 'int' },
    lng: { value: lng, type: 'int' },
    rating: { value: rating, type: 'int' },
  }, 'WHERE id = ?', [req.params.shopId]);
  if (u) db.prepare(u.sql).run(...u.vals);
  res.json({ ok: true, shop: shopWithProducts(db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.shopId)) });
});

// add product
app.post('/api/seller/:shopId/products', (req, res) => {
  const { name, description, price, mrp, veg, category, emoji, stock } = req.body || {};
  if (!name || price == null) return res.status(400).json({ error: 'Name aur price chahiye' });
  const p = { id: rid('p'), shop_id: req.params.shopId, name, description: description || '', price: parseInt(price), mrp: parseInt(mrp) || parseInt(price), veg: veg ? 1 : 0, category: category || 'veggies', emoji: emoji || '🛒', stock: stock === false ? 0 : 1 };
  db.prepare('INSERT INTO products (id,shop_id,name,description,price,mrp,veg,category,emoji,stock) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(p.id, p.shop_id, p.name, p.description, p.price, p.mrp, p.veg, p.category, p.emoji, p.stock);
  res.json({ ok: true, product: p });
});

// update product (price, mrp, stock, name, etc.)
app.put('/api/seller/:shopId/products/:pid', (req, res) => {
  const { name, description, price, mrp, veg, category, emoji, stock } = req.body || {};
  const existing = db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(req.params.pid, req.params.shopId);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  const u = buildUpdate('products', {
    name: { value: name },
    description: { value: description },
    price: { value: price, type: 'int' },
    mrp: { value: mrp, type: 'int' },
    veg: { value: veg, type: 'bool' },
    category: { value: category },
    emoji: { value: emoji },
    stock: { value: stock, type: 'bool' },
  }, 'WHERE id = ?', [req.params.pid]);
  if (u) db.prepare(u.sql).run(...u.vals);
  res.json({ ok: true });
});

// delete product
app.delete('/api/seller/:shopId/products/:pid', (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ? AND shop_id = ?').run(req.params.pid, req.params.shopId);
  res.json({ ok: true });
});

// list shop's orders
app.get('/api/seller/:shopId/orders', (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE shop_id = ? ORDER BY created_at DESC').all(req.params.shopId);
  const out = orders.map(o => ({ ...o, items: JSON.parse(o.items_json) }));
  res.json({ orders: out });
});

// update order status
app.put('/api/seller/:shopId/orders/:orderId/status', (req, res) => {
  const { status } = req.body || {};
  const valid = ['placed','accepted','packing','out','delivered','rejected'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const o = db.prepare('SELECT * FROM orders WHERE id = ? AND shop_id = ?').get(req.params.orderId, req.params.shopId);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now(), o.id);
  db.prepare('INSERT INTO order_timeline (order_id,status,ts) VALUES (?,?,?)').run(o.id, status, now());
  res.json({ ok: true, status });
});

// offers management
app.get('/api/seller/:shopId/offers', (req, res) => {
  const offers = db.prepare('SELECT * FROM offers WHERE shop_id = ? OR shop_id IS NULL').all(req.params.shopId);
  res.json({ offers });
});
app.post('/api/seller/:shopId/offers', (req, res) => {
  const { code, description, discount_type, discount_value, min_order, active } = req.body || {};
  if (!code || discount_value == null) return res.status(400).json({ error: 'Code aur discount chahiye' });
  const o = { id: rid('o'), shop_id: req.params.shopId, code: code.toUpperCase().trim(), description: description || '', discount_type: discount_type || 'flat', discount_value: parseInt(discount_value), min_order: parseInt(min_order) || 0, active: active === false ? 0 : 1 };
  db.prepare('INSERT INTO offers (id,shop_id,code,description,discount_type,discount_value,min_order,active) VALUES (?,?,?,?,?,?,?,?)')
    .run(o.id, o.shop_id, o.code, o.description, o.discount_type, o.discount_value, o.min_order, o.active);
  res.json({ ok: true, offer: o });
});
app.put('/api/seller/:shopId/offers/:oid', (req, res) => {
  const { active, discount_value, min_order, description } = req.body || {};
  const u = buildUpdate('offers', {
    active: { value: active, type: 'bool' },
    discount_value: { value: discount_value, type: 'int' },
    min_order: { value: min_order, type: 'int' },
    description: { value: description },
  }, 'WHERE id = ? AND shop_id = ?', [req.params.oid, req.params.shopId]);
  if (u) db.prepare(u.sql).run(...u.vals);
  res.json({ ok: true });
});
app.delete('/api/seller/:shopId/offers/:oid', (req, res) => {
  db.prepare('DELETE FROM offers WHERE id = ? AND shop_id = ?').run(req.params.oid, req.params.shopId);
  res.json({ ok: true });
});

// seller dashboard stats
app.get('/api/seller/:shopId/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) c FROM orders WHERE shop_id = ?').get(req.params.shopId).c;
  const active = db.prepare("SELECT COUNT(*) c FROM orders WHERE shop_id = ? AND status IN ('placed','accepted','packing','out')").get(req.params.shopId).c;
  const delivered = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(total),0) s FROM orders WHERE shop_id = ? AND status = 'delivered'").get(req.params.shopId);
  const rejected = db.prepare("SELECT COUNT(*) c FROM orders WHERE shop_id = ? AND status = 'rejected'").get(req.params.shopId).c;
  res.json({ total, active, delivered: delivered.c, earnings: delivered.s, rejected });
});

// health
app.get('/api/health', (req, res) => res.json({ ok: true, ts: now() }));

// SPA fallback (PWA)
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(STATIC_DIR, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🛒 Giridih Bazaar server running on http://0.0.0.0:${PORT}`);
  console.log(`   Static dir: ${STATIC_DIR}`);
  console.log(`   API: /api/*`);
});

// graceful shutdown
process.on('SIGINT', () => { db.close(); process.exit(0); });
process.on('SIGTERM', () => { db.close(); process.exit(0); });
