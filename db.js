// db.js — SQLite database layer (uses Node's built-in node:sqlite)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'giridih_bazaar.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function init() {
  // ===== SHOPS =====
    db.exec(`
    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      emoji TEXT DEFAULT '🏪',
      area TEXT NOT NULL,
      address TEXT DEFAULT '',
      rating REAL DEFAULT 4.0,
      delivery_time TEXT DEFAULT '20-30 min',
      min_order INTEGER DEFAULT 0,
      delivery_fee INTEGER DEFAULT 0,
      open INTEGER DEFAULT 1,
      description TEXT DEFAULT '',
      lat REAL DEFAULT 0,
      lng REAL DEFAULT 0,
      owner_pin TEXT DEFAULT '1234',
      phone TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    );
  `);
  // Older DBs (jisme phone column nahi) — safe migration
  try {
    const cols = db.prepare("PRAGMA table_info(shops)").all().map(c => c.name);
    if (!cols.includes('phone')) db.exec('ALTER TABLE shops ADD COLUMN phone TEXT');
  } catch (_) {}

  // ===== PRODUCTS =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      price INTEGER NOT NULL,
      mrp INTEGER DEFAULT 0,
      veg INTEGER DEFAULT 1,
      category TEXT DEFAULT 'veggies',
      emoji TEXT DEFAULT '🛒',
      stock INTEGER DEFAULT 1,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
    );
  `);

  // ===== OFFERS / COUPONS =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS offers (
      id TEXT PRIMARY KEY,
      shop_id TEXT,
      code TEXT NOT NULL,
      description TEXT,
      discount_type TEXT DEFAULT 'flat',  -- 'flat' | 'percent'
      discount_value INTEGER DEFAULT 0,
      min_order INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
    );
  `);

  // ===== CUSTOMERS =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT,
      phone TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    );
  `);

  // ===== SAVED ADDRESSES =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS addresses (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      label TEXT DEFAULT 'Home',
      full_address TEXT NOT NULL,
      lat REAL DEFAULT 0,
      lng REAL DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );
  `);

  // ===== ORDERS =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      customer_id TEXT,
      customer_name TEXT,
      customer_phone TEXT,
      address TEXT NOT NULL,
      lat REAL DEFAULT 0,
      lng REAL DEFAULT 0,
      items_json TEXT NOT NULL,           -- JSON array
      item_total INTEGER NOT NULL,
      delivery_fee INTEGER DEFAULT 0,
      discount INTEGER DEFAULT 0,
      total INTEGER NOT NULL,
      offer_code TEXT,
      payment TEXT DEFAULT 'COD',
      status TEXT DEFAULT 'placed',        -- placed, accepted, packing, out, delivered, rejected
      eta_minutes INTEGER DEFAULT 30,
      created_at INTEGER DEFAULT (unixepoch()),
      updated_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
    );
  `);

  // ===== ORDER TIMELINE =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS order_timeline (
      order_id TEXT NOT NULL,
      status TEXT NOT NULL,
      ts INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `);

  seedIfEmpty();
}

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) as c FROM shops').get().c;
  if (count > 0) return;

  const shops = [
    { id:'s1', name:'Sharma Kirana Store', emoji:'🏪', area:'Main Road, Giridih', address:'Main Road, near Hanuman Mandir, Giridih - 815301', rating:4.3, delivery_time:'20-30 min', min_order:0, delivery_fee:15, open:1, description:'Fresh sabzi, atta, dal — sab kuch ek hi jagah. 1995 se sewa me.', lat:24.1854, lng:86.3008, owner_pin:'1234' },
    { id:'s2', name:'Gupta Provision Store', emoji:'🏬', area:'Court Road, Giridih', address:'Court Road, near District Court, Giridih - 815301', rating:4.5, delivery_time:'25-35 min', min_order:99, delivery_fee:20, open:1, description:'Branded groceries, oil, ghee aur daily use items. Bulk orders welcome.', lat:24.1880, lng:86.2980, owner_pin:'1234' },
    { id:'s3', name:'Singh Super Bazaar', emoji:'🛒', area:'Tower Chowk, Giridih', address:'Tower Chowk, Giridih - 815301', rating:4.1, delivery_time:'30-40 min', min_order:49, delivery_fee:25, open:1, description:'Sab kuch milega — dairy, sabzi, masale aur grocery. Local favourite.', lat:24.1830, lng:86.3025, owner_pin:'1234' },
    { id:'s4', name:'Verma Grocery & General', emoji:'🏪', area:'Pachamba Road, Giridih', address:'Pachamba Road, Giridih - 815301', rating:4.0, delivery_time:'35-45 min', min_order:0, delivery_fee:30, open:0, description:'Roz ki zaroorat ka saaman. Fresh stock daily.', lat:24.1900, lng:86.2950, owner_pin:'1234' },
  ];
  const insShop = db.prepare(`INSERT INTO shops (id,name,emoji,area,address,rating,delivery_time,min_order,delivery_fee,open,description,lat,lng,owner_pin)
    VALUES (@id,@name,@emoji,@area,@address,@rating,@delivery_time,@min_order,@delivery_fee,@open,@description,@lat,@lng,@owner_pin)`);
  for (const s of shops) insShop.run(s);

  const products = [
    // Sharma s1
    {id:'p1',shop_id:'s1',name:'Aloo (Potato)',description:'Local aloo, per kg',price:28,mrp:35,veg:1,category:'veggies',emoji:'🥔',stock:1},
    {id:'p2',shop_id:'s1',name:'Pyaz (Onion)',description:'Per kg',price:35,mrp:40,veg:1,category:'veggies',emoji:'🧅',stock:1},
    {id:'p3',shop_id:'s1',name:'Tamatar (Tomato)',description:'Per kg',price:30,mrp:30,veg:1,category:'veggies',emoji:'🍅',stock:1},
    {id:'p4',shop_id:'s1',name:'Aata (Wheat Flour)',description:'Pillsbury, 5 kg pack',price:245,mrp:265,veg:1,category:'atta_rice',emoji:'🌾',stock:1},
    {id:'p5',shop_id:'s1',name:'Basmati Chawal',description:'India Gate, 1 kg',price:95,mrp:110,veg:1,category:'atta_rice',emoji:'🍚',stock:1},
    {id:'p6',shop_id:'s1',name:'Sona Masoori Rice',description:'Loose, per kg',price:58,mrp:58,veg:1,category:'atta_rice',emoji:'🍚',stock:1},
    {id:'p7',shop_id:'s1',name:'Toor Dal',description:'Tata Sampann, 1 kg',price:145,mrp:160,veg:1,category:'dal',emoji:'🫘',stock:1},
    {id:'p8',shop_id:'s1',name:'Moong Dal',description:'Yellow, 500 g',price:75,mrp:85,veg:1,category:'dal',emoji:'🫘',stock:1},
    {id:'p9',shop_id:'s1',name:'Chana Dal',description:'500 g',price:65,mrp:70,veg:1,category:'dal',emoji:'🫘',stock:0},
    // Gupta s2
    {id:'p10',shop_id:'s2',name:'Fortune Refined Oil',description:'1 litre pouch',price:135,mrp:145,veg:1,category:'oil_ghee',emoji:'🫒',stock:1},
    {id:'p11',shop_id:'s2',name:'Mustard Oil (Sarso)',description:'P Mark, 1 litre',price:165,mrp:175,veg:1,category:'oil_ghee',emoji:'🫒',stock:1},
    {id:'p12',shop_id:'s2',name:'Aashirvaad Ghee',description:'500 g tub',price:315,mrp:330,veg:1,category:'oil_ghee',emoji:'🧈',stock:1},
    {id:'p13',shop_id:'s2',name:'Tata Tea Gold',description:'500 g pack',price:270,mrp:285,veg:1,category:'tea',emoji:'🍵',stock:1},
    {id:'p14',shop_id:'s2',name:'Boost',description:'500 g jar',price:240,mrp:255,veg:1,category:'tea',emoji:'🍫',stock:1},
    {id:'p15',shop_id:'s2',name:'Parle-G Biscuit',description:'Big pack',price:20,mrp:25,veg:1,category:'snacks',emoji:'🍪',stock:1},
    {id:'p16',shop_id:'s2',name:'Haldiram Aloo Bhujia',description:'200 g',price:55,mrp:60,veg:1,category:'snacks',emoji:'🍪',stock:1},
    {id:'p17',shop_id:'s2',name:'Surf Excel Soap',description:'5 bars pack',price:160,mrp:175,veg:1,category:'household',emoji:'🧼',stock:1},
    {id:'p18',shop_id:'s2',name:'Colgate Toothpaste',description:'150 g',price:95,mrp:105,veg:1,category:'household',emoji:'🪥',stock:1},
    {id:'p19',shop_id:'s2',name:'Lays Chips',description:'Mixed flavours',price:30,mrp:30,veg:1,category:'snacks',emoji:'🍟',stock:1},
    // Singh s3
    {id:'p20',shop_id:'s3',name:'Amul Taaza Milk',description:'500 ml pouch',price:27,mrp:30,veg:1,category:'dairy',emoji:'🥛',stock:1},
    {id:'p21',shop_id:'s3',name:'Amul Butter',description:'100 g',price:58,mrp:60,veg:1,category:'dairy',emoji:'🧈',stock:1},
    {id:'p22',shop_id:'s3',name:'Paneer',description:'Fresh, per 250 g',price:90,mrp:100,veg:1,category:'dairy',emoji:'🧀',stock:1},
    {id:'p23',shop_id:'s3',name:'Anda (Egg)',description:'6 pieces tray',price:75,mrp:80,veg:0,category:'dairy',emoji:'🥚',stock:1},
    {id:'p24',shop_id:'s3',name:'MDH Haldi Powder',description:'200 g',price:58,mrp:65,veg:1,category:'masala',emoji:'🧂',stock:1},
    {id:'p25',shop_id:'s3',name:'MDH Mirch Powder',description:'200 g',price:55,mrp:60,veg:1,category:'masala',emoji:'🌶️',stock:1},
    {id:'p26',shop_id:'s3',name:'Catch Garam Masala',description:'100 g',price:85,mrp:95,veg:1,category:'masala',emoji:'🧂',stock:1},
    {id:'p27',shop_id:'s3',name:'Dhania Powder',description:'100 g',price:42,mrp:45,veg:1,category:'masala',emoji:'🧂',stock:1},
    {id:'p28',shop_id:'s3',name:'Poha',description:'500 g',price:40,mrp:45,veg:1,category:'atta_rice',emoji:'🍚',stock:1},
    {id:'p29',shop_id:'s3',name:'Besan',description:'500 g',price:55,mrp:60,veg:1,category:'atta_rice',emoji:'🌾',stock:1},
    // Verma s4
    {id:'p30',shop_id:'s4',name:'Sugar (Chini)',description:'Madhur, 1 kg',price:48,mrp:50,veg:1,category:'tea',emoji:'🍬',stock:1},
    {id:'p31',shop_id:'s4',name:'Salt (Namak)',description:'Tata, 1 kg',price:25,mrp:25,veg:1,category:'masala',emoji:'🧂',stock:1},
    {id:'p32',shop_id:'s4',name:'Maggi Noodles',description:'4 pack',price:56,mrp:60,veg:1,category:'snacks',emoji:'🍜',stock:1},
    {id:'p33',shop_id:'s4',name:'Bourbon Biscuit',description:'Chocolate, 150 g',price:45,mrp:50,veg:1,category:'snacks',emoji:'🍫',stock:1},
    {id:'p34',shop_id:'s4',name:'Lifebuoy Soap',description:'4 bars',price:115,mrp:125,veg:1,category:'household',emoji:'🧼',stock:1},
    {id:'p35',shop_id:'s4',name:'Dettol Handwash',description:'200 ml',price:99,mrp:110,veg:1,category:'household',emoji:'🧴',stock:1},
  ];
  const insProd = db.prepare(`INSERT INTO products (id,shop_id,name,description,price,mrp,veg,category,emoji,stock)
    VALUES (@id,@shop_id,@name,@description,@price,@mrp,@veg,@category,@emoji,@stock)`);
  for (const p of products) insProd.run(p);

  // Sample offers
  const offers = [
    {id:'o1', shop_id:'s1', code:'FIRST50', description:'First order par ₹50 off', discount_type:'flat', discount_value:50, min_order:199, active:1},
    {id:'o2', shop_id:'s2', code:'SAVE10', description:'10% off above ₹299', discount_type:'percent', discount_value:10, min_order:299, active:1},
    {id:'o3', shop_id:'s3', code:'GIRIDIH20', description:'₹20 off above ₹149', discount_type:'flat', discount_value:20, min_order:149, active:1},
    {id:'o4', shop_id:null, code:'WELCOME', description:'New customer ₹25 off', discount_type:'flat', discount_value:25, min_order:99, active:1},
  ];
  const insOffer = db.prepare(`INSERT INTO offers (id,shop_id,code,description,discount_type,discount_value,min_order,active)
    VALUES (@id,@shop_id,@code,@description,@discount_type,@discount_value,@min_order,@active)`);
  for (const o of offers) insOffer.run(o);
}

module.exports = { db, init };
