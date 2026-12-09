# Sweet Shop Management System 🍬

A full-stack web application that digitises a traditional Indian sweet shop. Customers browse and order sweets (by the kg **or by the piece**); the shopkeeper manages stock, orders and the website itself from a password-protected owner panel.

![Shop home](screenshots/01-shop-home.png)

## 📖 Table of Contents
- [Problem Statement](#-problem-statement)
- [Objectives](#-objectives)
- [Screenshots](#-screenshots)
- [Technologies Used](#-technologies-used)
- [Features](#-features)
- [Folder Structure](#-folder-structure)
- [Installation & Setup](#-installation--setup)
- [Owner Login](#-owner-login)
- [API Overview](#-api-overview)
- [Future Scope](#-future-scope)

---

## 🚩 Problem Statement
Traditional sweet shops often rely on manual methods for billing and inventory management. This leads to:
1. **Calculation Errors:** Manual billing is prone to mistakes.
2. **Inventory Issues:** Shop owners don't know when stock runs low.
3. **Slow Service:** Physical queues and manual order taking consume time.
4. **No Digital Presence:** Customers cannot view the catalog remotely.

## 🎯 Objectives
* A friendly, responsive storefront where customers browse sweets by category and order online.
* A shopping cart with automatic totals, delivery charges and stock-aware quantities.
* An owner panel to manage products, stock, orders and shop settings without touching code.
* A backend API that keeps everything in sync in real time.
* To eliminate manual paperwork and improve shop efficiency.

---

## 📸 Screenshots

### Customer shop
| Menu | Cart (per kg + per piece) |
|---|---|
| ![Menu](screenshots/02-shop-menu.png) | ![Cart](screenshots/03-cart.png) |

| Checkout | Dark mode |
|---|---|
| ![Checkout](screenshots/04-checkout.png) | ![Dark mode](screenshots/07-dark-mode.png) |

### On a phone
<p>
  <img src="screenshots/05-mobile-home.png" width="260" alt="Mobile home" />
  <img src="screenshots/06-mobile-menu.png" width="260" alt="Mobile menu" />
</p>

### Owner panel
| Login | Dashboard |
|---|---|
| ![Login](screenshots/09-admin-login.png) | ![Dashboard](screenshots/10-admin-dashboard.png) |

| Orders | Sweets (inventory) |
|---|---|
| ![Orders](screenshots/11-admin-orders.png) | ![Sweets](screenshots/12-admin-sweets.png) |

| Add a sweet | Shop settings |
|---|---|
| ![Add sweet](screenshots/13-admin-add-sweet.png) | ![Settings](screenshots/14-admin-settings.png) |

<p>
  <img src="screenshots/15-mobile-admin-dashboard.png" width="260" alt="Mobile owner dashboard" />
  <img src="screenshots/16-mobile-admin-orders.png" width="260" alt="Mobile owner orders" />
</p>

### Logo
The mark is a *kaju-katli* diamond holding a lotus.

![Logo](screenshots/08-logo.png)

---

## 💻 Technologies Used

### Frontend
* **React 18 + Vite** – fast, component-based UI.
* **Plain CSS** – custom design system with light/dark themes, fully responsive.
* **Lucide-React** – icons.

### Backend
* **Node.js + Express 5** – REST API.
* **JSON-file storage** (`backend/data.json`) – no database to install; data survives restarts.
* **CORS** – enabled for local development.

---

## 🚀 Features

### Customer
* **Catalogue** with photos, descriptions, bestseller badges, sold-out and "only X left" labels.
* **Sold per kg or per piece** – kg items go up in 250 g steps, piece items in whole pieces.
* **Search, category chips, "per kg / per piece" filter and sorting.**
* **Cart** that survives a refresh, with free-delivery progress bar and live stock checks.
* **Checkout** (cash on delivery) and **order tracking** by order number + phone.
* **Dark mode**, mobile cart bar, live-refreshing stock.

### Owner (shopkeeper)
* **Dashboard** – revenue, today's orders, 7-day sales chart, best sellers, low-stock alerts.
* **Orders** – move orders through *Pending → Preparing → Out for delivery → Completed*, cancel (stock is returned), print a bill, export CSV. Auto-refreshes and announces new orders.
* **Sweets** – add / edit / delete, upload photos, edit stock inline, hide items, mark bestsellers.
* **Settings** – shop name, tagline, announcement banner, delivery rules, categories, and an open/closed switch – all reflected on the website instantly.

### Safety
* Prices and totals are always computed on the server; the browser cannot change them.
* Quantities are validated against the unit and live stock; orders can't oversell.
* Owner routes require a login token; login attempts are rate-limited.

---

## 📂 Folder Structure

```text
Sweet-Shop-Management-System/
├── backend/
│   ├── server.js            # Express API + JSON storage
│   ├── uploads/             # Sweet photos (seed images + owner uploads)
│   └── package.json
├── sweet-shop/              # React frontend (Vite)
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── App.jsx          # Routing: shop (/) and owner panel (#/admin)
│   │   ├── Storefront.jsx   # Customer experience
│   │   ├── Admin.jsx        # Owner panel
│   │   ├── ui.jsx           # Modal, toasts, logo, shared components
│   │   ├── api.js           # API client
│   │   ├── utils.js         # Units, formatting, helpers
│   │   ├── App.css / index.css
│   └── vite.config.js       # Proxies /api and /uploads to the backend
├── screenshots/
└── README.md
```

---

## ⚙️ Installation & Setup

You need [Node.js](https://nodejs.org) 18 or newer.

**1. Start the backend** (port 5000)
```bash
cd backend
npm install
npm start
```

**2. Start the frontend** (port 5173) in a second terminal
```bash
cd sweet-shop
npm install
npm run dev
```

**3. Open the site**
* Customer shop: <http://localhost:5173>
* Owner panel: <http://localhost:5173/#/admin>

On first start the backend creates `backend/data.json` with sample sweets.

### Common problems
| Problem | Fix |
|---|---|
| "Cannot reach the server" on the page | The backend isn't running – start it with `npm start` in `backend/`. |
| Port already in use | Stop the other process, or set `PORT=5001` for the backend (and update the proxy in `sweet-shop/vite.config.js`). |
| Want to reset all data | Stop the backend, delete `backend/data.json`, start it again. |

---

## 🔐 Owner Login

The default owner password is **`admin123`**. Change it before using the shop for real by starting the backend with an environment variable:

```bash
# macOS / Linux
ADMIN_PASSWORD=your-secret npm start

# Windows PowerShell
$env:ADMIN_PASSWORD = 'your-secret'; npm start
```

---

## 🔌 API Overview

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/api/sweets` | public | List sweets |
| GET | `/api/settings` | public | Shop settings |
| POST | `/api/orders` | public | Place an order |
| GET | `/api/orders/:id/track?phone=` | public | Track an order |
| POST | `/api/admin/login` | public | Get an owner token |
| POST / PUT / DELETE | `/api/sweets[/:id]` | owner | Manage sweets |
| POST | `/api/upload` | owner | Upload a sweet photo |
| GET / PATCH | `/api/orders[/:id]` | owner | List orders / change status |
| GET | `/api/stats` | owner | Dashboard numbers |
| PUT | `/api/settings` | owner | Update shop settings |

---

## 🔭 Future Scope
* Online payments (UPI / cards).
* SMS / WhatsApp order updates.
* A real database (MongoDB / PostgreSQL) and per-user owner accounts.
* Customer accounts and order history.
* Discount codes and festival gift boxes.
