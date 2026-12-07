# 🛒 Giridih Bazaar — Local Kirana Delivery App (Production v2)

Zomato/Swiggy jaisa **dual-app system** Giridih (Jharkhand) ke local kirana dukaano ke liye.
Ab **real database backend** (Node + Express + SQLite) + **PWA** (phone pe installable) + **Swiggy-jaisi saari features**.

Customer ghar baithe order karta hai, dukaandaar apni dukaan se deliver karta hai — **Cash on Delivery** model.

---

## 📦 Kya kya bana hai

```
my-project/
├── server/                    # 🔧 Backend (Node + Express + SQLite)
│   ├── server.js              # REST API + static host (port 3000)
│   ├── db.js                  # SQLite schema + seed data
│   ├── giridih_bazaar.db      # SQLite database (auto-created)
│   └── package.json           # express dependency
└── download/                  # 📱 Frontend (PWA)
    ├── index.html             # Launcher (PWA install, demo guide)
    ├── customer.html          # Customer app (API-driven)
    ├── seller.html            # Seller app (API-driven)
    ├── manifest.json          # PWA manifest
    ├── sw.js                  # Service worker (offline caching)
    ├── icon-192.png           # PWA icons (192/512/180/32)
    ├── icon-512.png
    ├── icon-180.png
    ├── icon-32.png
    ├── apple-touch-icon.png
    ├── start.sh               # Old static server (use `node server/server.js` now)
    └── README.md              # Ye file
```

### Tech stack
- **Backend:** Node.js v24, Express 5, `node:sqlite` (built-in, no install!)
- **Database:** SQLite (WAL mode) — single file `giridih_bazaar.db`
- **Frontend:** Vanilla HTML/CSS/JS (no framework, no build step)
- **PWA:** manifest + service worker + icons (offline-ready, installable)
- **Maps:** Google Maps deep links (shop location + delivery route)

---

## 🚀 Local me kaise chalana hai

### 1. Backend start (required)

```bash
cd /home/z/my-project/server
npm install            # sirf pehli baar (express install karega)
node server.js         # http://localhost:3000
```

Server start hote hi:
- SQLite DB auto-create hoti hai (giridih_bazaar.db)
- 4 shops + 35 products + 4 offers seed ho jaate hain
- Static files + API dono port 3000 pe serve hote hain

### 2. Browser me kholo

Browser me ek hi URL se sab kuch:
```
http://localhost:3000/
```

Ye launcher khulega jisme do buttons honge:
- **Customer App Kholein** → `/customer.html`
- **Seller App Kholein** → `/seller.html`

> ✅ Dono apps same server se chalte hain, real SQLite DB share karte hain.
> Customer ek tab me, seller dusre tab me — sab live sync hota hai (polling 4 sec).

---

## 📱 PWA: Phone pe "App" jaisa install karna hai

Ye PWA hai — phone/laptop pe app ki tarah install ho jata hai (Play Store ki zaroorat nahi):

### Android (Chrome)
1. Chrome me `http://localhost:3000/` kholo (ya deploy ke baad public URL)
2. Menu (⋮) → **"Add to Home screen"** ya **"Install app"**
3. Home screen pe 🛒 icon aayega — tap karke app khulta hai (full-screen, no address bar)

### iPhone (Safari)
1. Safari me URL kholo
2. Share button → **"Add to Home Screen"**
3. Home screen pe icon aayega

### Desktop (Chrome/Edge)
- Address bar me install icon (⊕) dikhega, ya launcher pe "Install" button

> 💡 PWA = Progressive Web App. Offline bhi cache se khulta hai, push notifications support karta hai, aur app-jaisa experience deta hai — bina Play Store/App Store ke.

---

## 🧪 Demo flow (2 minute me test karo)

**Customer side (order karna):**
1. **Customer App** kholo → Sharma Kirana Store pe click karo
2. Items ADD karo (Aloo, Toor Dal, Aata)
3. Cart kholo → coupon **FIRST50** lagaao (₹50 off, min ₹199)
4. Address + 10-digit mobile likho → **Order Place Karein**
5. Tracking page khulega (5-step timeline + ETA + Maps link)

**Seller side (existing dukaan chalana):**
6. **Seller App** alag tab me kholo → Sharma select karke PIN **1234** → Login
7. Orders tab me aapka order live dikh raha hai → **Accept** dabao
8. **Customer tab** wapas jao — 4 sec me status "Accepted" ho gaya! 🎉
9. Seller: Accept → Packing → Out → Delivered. "Out" pe Maps delivery route khulta hai.

**Naya dukaandaar (nayi dukaan register karna):**
1. **Seller App** kholo → neeche **"🏪 Apni Nayi Dukaan Shuru Karo →"** button dabao
2. Form bharo: dukaan ka naam (e.g. "Kumar Provision), ilaaka, address, delivery fee, **PIN (4-6 digit)**
3. **Register Karein** dabao → seedha login! Aapki dukaan ab list me aa gayi
4. **Products tab** me products add karo
5. Customer app kholo → aapki nayi dukaan wahan dikh rahi hai → customer order karega → aap accept karein

---

## ✨ Features (Swiggy-style, chote scale par)

### Customer App
- 🛍️ 4 local shops, category-wise filter, search
- 🛒 Cart (single shop, multi-shop block like Swiggy)
- 🎟️ Coupons/offers (FIRST50, WELCOME, etc. — seller banata hai)
- 💰 Delivery fee + FREE above ₹299 (auto)
- 💵 Cash on Delivery (COD)
- 📍 Saved addresses (phone login se)
- 📦 Live order tracking (5-step timeline, 4-sec polling)
- 🗺️ Google Maps: shop location + delivery route (out/delivered pe)
- ⭐ Ratings, veg/non-veg markers, MRP strike + % off
- 📋 Order history (phone number se)
- ⏱️ ETA display
- 🌐 Hindi + English UI

### Seller App
- 🔐 PIN login (demo shops: 1234; naye dukaandaar jo PIN register karte hain wahi)
- 🆕 **Apni Nayi Dukaan Register** — koi bhi dukaandaar khud account bana sakta hai (naam, address, delivery fee, PIN) → seedha login
- 📦 Incoming orders (live, auto-refresh 4 sec)
- ✅ Accept / ❌ Reject
- 🔄 Status flow: Accept → Packing → Out → Delivered
- 💰 **Pricing edit**: delivery fee, min order, delivery time
- 🏪 Shop info edit: name, address, description, location (lat/lng)
- 🎟️ **Coupons create/edit**: code, flat/percent discount, min order, on/off toggle
- ➕ Product add/edit/delete: name, price, MRP, category, emoji, veg/non-veg
- 🟢🔴 Stock toggle (in/out) per product
- 📊 Live stats: total orders, active, earnings, rejected
- 🗺️ Shop location Google Maps link

### Backend (production-grade)
- REST API (Express 5)
- SQLite database (WAL mode, foreign keys)
- Tables: shops, products, offers, customers, addresses, orders, order_timeline
- Coupon validation (per-shop + global, min order, flat/percent)
- Order validation (stock check, min order, COD, phone regex)
- Order timeline tracking
- Seller stats endpoint
- Health check endpoint
- SPA fallback routing

---

## 🚀 Online deploy karna hai (free — Render)

> **Ye sabse important section hai.** Local me app sirf is computer pe chalti hai. Real phones (tumhara, customer ka, dusre dukaandaar ka) se chalane ke liye backend ko internet pe host karna padega. Ye steps bilkul basic se follow karo.

### Step 1: GitHub pe code daalo (free)

GitHub = tumhare code ka **online folder**. Pehle wahan daalo, phir Render wahan se uthayega.

1. **GitHub.com pe jao** → login (ya free account banao, 2 minute ka kaam)
2. Right side **`+` icon** → **"New repository"**
3. Repository naam: `giridih-bazaar` → **Public** → **"Create repository"**
4. Ab tumhare computer me ye folder hai: `/home/z/my-project/`
   Iske andar 2 cheezein hain jo upload karni hain: `server/` folder aur `download/` folder.
5. Upload karne ke 2 tareeke hain:

   **A) Easy (browser se):** GitHub page pe **"uploading an existing file"** link click karo → `server/` aur `download/` ke saare files ko drag-drop kar do (sub-folders ke saath). "**Commit changes**" dabao.

   **B) Proper (git se — recommended):** Computer pe terminal kholo:
   ```bash
   cd /home/z/my-project
   git init
   git add .
   git commit -m "Giridih Bazaar app"
   git branch -M main
   git remote add origin https://github.com/<tumhara-username>/giridih-bazaar.git
   git push -u origin main
   ```

> ⚠️ `.env` file me koi secret mat likho jo upload ho jaye. `.gitignore` me `*.db`, `.env` etc. already hain.

### Step 2: Render.com pe "online" karo (free, 5 minute)

Render = ek service jo tumhare GitHub code ko internet pe chala deti hai.

1. **https://render.com pe jao** → **"Get Started"** → **GitHub se sign up** (GitHub wala hi account use karo)
2. Dashboard pe **"New +"** (top right) → **"Web Service"**
3. **"Build and deploy from a Git repository"** → apna `giridih-bazaar` repo select karo → **"Connect"**
4. Ye fields bharo (baaki sab default):

   | Field | Value |
   |-------|-------|
   | **Name** | `giridih-bazaar` (koi bhi naam) |
   | **Region** | `Mumbai (ap-south-1)` ya `Singapore` |
   | **Root Directory** | `server` ⚠️ zaroori |
   | **Runtime** | `Node` |
   | **Build Command** | `npm install` |
   | **Start Command** | `node server.js` |
   | **Instance Type** | `Free` |

5. **"Environment Variables"** section me ye 2 add karo (manual):

   | Key | Value |
   |-----|-------|
   | `STATIC_DIR` | `/opt/render/project/src/download` |
   | `SECRET` | `koi-bhi-random-string-yahan-likho` |

   > **STATIC_DIR** ka matlab: tumhara `download/` folder (PWA files: customer.html, seller.html etc.) Render pe kahan rakha hai. Default path upar likha hai.

6. Niche scroll → **"Create Web Service"** dabao.
7. Render ab deploy karega (pehli baar 2-3 minute lagte hain, log yahan dikhte hain).
8. Jab "Live" ho jaye, top me ek **public URL** milega jaisa:
   ```
   https://giridih-bazaar.onrender.com
   ```

**🎉 Bas! Tumhari app ab internet pe live hai.** Ye link kisi ko bhi bhej do — phone, laptop, kisi pe bhi kahi se bhi khulega.

### Step 3: Phone pe "app" jaisa install karo

1. Uss public URL ko **phone ke Chrome** me kholo
2. Menu (⋮) → **"Add to Home Screen"** ya **"Install app"**
3. Phone ke home pe 🛒 icon aayega — tap karke app khulegi (full-screen, app-jaisi)
4. **Customer link bhejo** customer ko, **Seller link bhejo** dukaandaar ko

> ⚠️ **Free tier ki ek problem:** 15 minute tak koi na kholo to app so jaati hai (sleep). Phir jab koi khega, 30-40 sec lagega jaagne me. Real dukaan ke liye (jaise din bhar chalni hai) ₹250/month ka paid plan lo — fir kabhi sleep nahi hoga aur data bhi persistent rahega.

### Step 4: Persistent data (zaroori — warna data udega)

Free tier me jab Render app restart karta hai (har kuch din me), **SQLite DB udati hai** — tumhare saare orders, naye dukaandaar, products sab gayab. Ye fix karne ke 2 options:

**Option A: Free me — external DB use karo (recommended)**
1. https://turso.tech (SQLite-compatible, free 9 GB) ya https://supabase.com (PostgreSQL, free)
2. Wahan DB banao → connection string lo
3. `db.js` me `DB_PATH` ki jagah turso/supabase client use karo (thoda code change)
4. Render me environment variable me DB URL daalo

**Option B: Paid Render disk**
1. Render dashboard me app pe jao → **"Disks"** → **"Add Disk"**
2. Mount path: `/data`, size: 1 GB (~$0.25/month)
3. Environment me `DB_PATH=/data/giridih_bazaar.db` daalo

> 💡 Demo/testing ke liye free tier (data udega) OK hai. Real dukaan ke liye Option A ya B zaroori hai.

### Quick deploy checklist ✅

- [ ] GitHub repo bana (`giridih-bazaar`, public)
- [ ] `server/` + `download/` dono push kar
- [ ] Render.com → New Web Service → repo connect
- [ ] Root = `server`, Build = `npm install`, Start = `node server.js`
- [ ] Env vars: `STATIC_DIR=/opt/render/project/src/download`, `SECRET=<random>`
- [ ] Create → wait 3 min → public URL mila
- [ ] URL phone me kholo → "Add to Home Screen"
- [ ] Customer link bhejo customer ko, seller link dukaandaar ko
- [ ] (Production) Persistent DB setup — Turso/Supabase ya Render Disk

---

## 🔐 Production hardening (zaroori steps)

Deploy se pehle ye change karo:

1. **PIN recover system** — abhi PIN bhul gaye to admin hi DB edit karke reset kar sakta hai. Email/OTP-based reset add karo for real use.
2. **PIN hashing** — abhi PIN plain DB me store hoti hai. `bcrypt` use karke hash karo (sirch compare ke liye, retrieve nahi).
3. **Seller token real banao** — abhi token simple hash hai; JWT use karo with expiry.
4. **Rate limiting** — `express-rate-limit` add karo (spam orders + brute-force PIN attacks prevent karo).
5. **HTTPS** — Render/Railway auto HTTPS deta hai; VPS pe Let's Encrypt.
6. **Input sanitization** — XSS prevent ke liye (HTML escape on display).
7. **DB backup** — daily cron se `giridih_bazaar.db` ka backup.
8. **Environment variables** — `SECRET`, DB path kabhi code me mat likho.
9. **Persistent DB** — free Render me DB udegi restart pe; Turso/Supabase ya paid disk use karo (upar "Step 4" dekho).

---

## 🤖 APK banana hai (asli Android app)

PWA phone pe app ki tarah chalta hai, lekin agar **.apk file** chahiye (Play Store / direct install):

### Method 1: Bubblewrap (Google recommended, TWA)
```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://your-app-url.com/manifest.json
bubblewrap build    # → app-release-signed.apk milega
```
Ye Trusted Web Activity use karta hai — PWA ko APK me wrap karta hai. Play Store me publish kar sakte ho.

### Method 2: PWABuilder (no-code)
1. https://www.pwabuilder.com pe jao
2. Apna deployed URL daalo
3. "Android" → "Generate Package" → APK/AAB download
4. Play Store pe upload kar sakte ho

### Method 3: Capacitor (more native control)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init GiridihBazaar com.giridih.bazaar --web-dir=download
npx cap add android
npx cap sync
npx cap open android   # Android Studio kholega → Build APK
```

> 💡 PWA + TWA (Bubblewrap) sabse easy hai. Capacitor tab use karo jab push notifications, camera, ya native features chahiye.

---

## 🔮 Next-level features (baad me add kar sakte ho)

- [ ] **Delivery boy app** (3rd app) — agar shop khud deliver nahi karta
- [ ] **UPI/Razorpay payment** — online payment (abhi sirf COD)
- [ ] **Push notifications** — order status updates (Firebase Cloud Messaging)
- [ ] **WhatsApp/SMS notifications** — Twilio se
- [ ] **Live GPS tracking** — delivery boy ka real-time location (Socket.io + Maps)
- [ ] **Admin dashboard** — saare shops/orders manage
- [ ] **Multi-language** — Hindi/English/Bengali toggle
- [ ] **Reviews & ratings** — customer feedback on shops
- [ ] **Loyalty points** — repeat customers ke liye
- [ ] **Inventory analytics** — seller ke liye sales reports

---

## 🗂️ API endpoints (backend reference)

### Public (customer + new seller)
| Method | Path | Use |
|--------|------|-----|
| GET | `/api/shops` | Saare shops (with products + offers) |
| GET | `/api/shops/:id` | Single shop detail |
| GET | `/api/offers/:shopId` | Shop ke active offers |
| POST | `/api/coupon/validate` | Coupon check (code, shopId, itemTotal) |
| POST | `/api/customers` | Customer create/fetch (by phone) |
| GET | `/api/addresses/:customerId` | Saved addresses |
| POST | `/api/addresses` | Save address |
| DELETE | `/api/addresses/:id` | Delete address |
| POST | `/api/orders` | Place order |
| GET | `/api/orders/:id` | Order detail (tracking) |
| GET | `/api/orders/by-phone/:phone` | Customer ki order history |
| **POST** | **`/api/shops/register`** | **🆕 Nayi dukaan register (naam, area, address, fee, PIN, phone) → seedha login token** |

### Seller (protected by shopId in URL)
| Method | Path | Use |
|--------|------|-----|
| POST | `/api/seller/login` | Login (shopId + pin) |
| GET | `/api/seller/:shopId` | Shop full detail |
| PUT | `/api/seller/:shopId` | Update shop settings (fee, min_order, open, etc.) |
| POST | `/api/seller/:shopId/products` | Add product |
| PUT | `/api/seller/:shopId/products/:pid` | Edit product |
| DELETE | `/api/seller/:shopId/products/:pid` | Delete product |
| GET | `/api/seller/:shopId/orders` | Shop ke orders |
| PUT | `/api/seller/:shopId/orders/:orderId/status` | Update order status |
| GET/POST/PUT/DELETE | `/api/seller/:shopId/offers[/:oid]` | Offers management |
| GET | `/api/seller/:shopId/stats` | Dashboard stats |
| GET | `/api/health` | Health check |

---

## 🏪 Default shops (seed data)

| ID | Naam | Area | Delivery | Min | PIN |
|----|------|------|---------|-----|-----|
| s1 | Sharma Kirana Store | Main Road | ₹15 | — | 1234 |
| s2 | Gupta Provision Store | Court Road | ₹20 | ₹99 | 1234 |
| s3 | Singh Super Bazaar | Tower Chowk | ₹25 | ₹49 | 1234 |
| s4 | Verma Grocery & General | Pachamba Road | ₹30 | — | 1234 |

Default coupons: `FIRST50` (₹50 off, min ₹199), `WELCOME` (₹25 off, min ₹99), `SAVE10` (10%, min ₹299), `GIRIDIH20` (₹20, min ₹149).

---

## ⚠️ Known limitations (v2)

- Seller PIN ab **real match** hota hai (registered shops ke liye) — par PIN bhul jaane ka **recover/reset option nahi** (abhi admin se hi reset karna padega DB direct edit karke)
- Customer auth sirf phone number hai (no OTP)
- COD only (UPI/Razorpay add karna padega)
- Live polling (4 sec) hai, WebSocket nahi (Socket.io add kar sakte ho)
- No push notifications
- No delivery boy app (shop khud deliver karta hai)
- SQLite single-file (bahut bade scale ke liye PostgreSQL/Turso pe migrate karo)
- Free Render tier me app sleep hoti hai + DB restart pe udati hai (persistent disk ya external DB zaroori)

---

## 📞 Support

Local me chalane me problem ho to:
1. `cd /home/z/my-project/server && node server.js` chalao
2. Server log check karo
3. `http://localhost:3000/api/health` se check karo API chal raha ya nahi
4. Browser console (F12) me errors dekho

Deploy me problem ho to Render/Railway ke docs dekho, ya VPS wala option try karo.

---

Bana gaya ❤️ se, Giridih ke local bazaar ke liye.
**v2 = real database + PWA + Swiggy features. Phone pe install karke ready.**
