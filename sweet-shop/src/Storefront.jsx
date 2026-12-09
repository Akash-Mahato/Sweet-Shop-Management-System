import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, ShoppingCart, Moon, Sun, Plus, Minus, Trash2, Phone, MapPin, PackageSearch,
  Star, ArrowRight, CheckCircle2, Truck, ShieldCheck, Leaf, Lock, RefreshCw,
} from 'lucide-react';
import { api } from './api';
import { Modal, SweetImage, StatusBadge, STATUS_FLOW, STATUS_ICON, useUI, BrandLockup, Logo, Ornament, Seal } from './ui.jsx';
import { clampQty, fmtDate, fmtQty, lowStockLimit, money, quickOptions, stepFor, unitWord, useLocalStorage, writeLocal } from './utils';

export default function Storefront({ theme, toggleTheme }) {
  const { toast } = useUI();
  const [settings, setSettings] = useState(null);
  const [sweets, setSweets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cart, setCart] = useLocalStorage('sweetshop_cart', []); // [{ id, qty }]
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [placed, setPlaced] = useState(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [unit, setUnit] = useState('all');
  const [sort, setSort] = useState('featured');

  // ---- live data: loaded on start and refreshed every 30 s so stock is never stale
  const refresh = useCallback(async () => {
    try {
      const [s, st] = await Promise.all([api.sweets(), api.settings()]);
      setSweets(s);
      setSettings(st);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    if (settings) document.title = `${settings.shopName} | Sweet Shop`;
  }, [settings]);

  // ---- keep the saved cart in line with the shop (removed items, lower stock, changed prices)
  const byId = useMemo(() => Object.fromEntries(sweets.map((s) => [s.id, s])), [sweets]);
  useEffect(() => {
    if (!sweets.length) return;
    setCart((c) => {
      const next = c
        .map((i) => {
          const s = byId[i.id];
          if (!s || !s.available) return null;
          const qty = clampQty(i.qty, s);
          return qty > 0 ? { id: i.id, qty } : null;
        })
        .filter(Boolean);
      return JSON.stringify(next) === JSON.stringify(c) ? c : next;
    });
  }, [sweets, byId, setCart]);

  const lines = cart.map((i) => ({ sweet: byId[i.id], qty: i.qty })).filter((l) => l.sweet);
  const itemCount = lines.length;
  const subtotal = lines.reduce((t, l) => t + l.sweet.price * l.qty, 0);
  const delivery = !settings || !subtotal || subtotal >= settings.freeDeliveryAbove ? 0 : settings.deliveryCharge;
  const total = subtotal + delivery;
  const closed = settings && !settings.isOpen;

  const addToCart = (sweet, qty) => {
    if (closed) return toast('The shop is closed right now.', 'error');
    const existing = cart.find((i) => i.id === sweet.id);
    const wanted = (existing?.qty || 0) + qty;
    const allowed = clampQty(wanted, sweet);
    if (allowed <= (existing?.qty || 0)) return toast(`Only ${fmtQty(sweet.stock, sweet.unit)} of ${sweet.name} in stock.`, 'error');
    if (allowed < wanted) toast(`Only ${fmtQty(sweet.stock, sweet.unit)} of ${sweet.name} in stock — added the maximum.`, 'info');
    else toast(`${fmtQty(qty, sweet.unit)} of ${sweet.name} added to cart`, 'success');
    setCart(existing ? cart.map((i) => (i.id === sweet.id ? { ...i, qty: allowed } : i)) : [...cart, { id: sweet.id, qty: allowed }]);
  };

  const changeQty = (sweet, dir) => {
    const step = stepFor(sweet.unit) * dir;
    const cur = cart.find((i) => i.id === sweet.id)?.qty || 0;
    const next = Math.round((cur + step) * 100) / 100;
    if (next <= 0) return setCart(cart.filter((i) => i.id !== sweet.id));
    if (next > clampQty(next, sweet)) return toast(`Only ${fmtQty(sweet.stock, sweet.unit)} of ${sweet.name} in stock.`, 'error');
    setCart(cart.map((i) => (i.id === sweet.id ? { ...i, qty: next } : i)));
  };

  // ---- catalogue filtering
  const categories = useMemo(() => {
    const all = new Set([...(settings?.categories || []), ...sweets.map((s) => s.category)]);
    return ['All', ...all];
  }, [settings, sweets]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sweets.filter(
      (s) =>
        (category === 'All' || s.category === category) &&
        (unit === 'all' || s.unit === unit) &&
        (!q || s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q)),
    );
    const soldOut = (s) => (!s.available || s.stock <= 0 ? 1 : 0);
    const sorters = {
      featured: (a, b) => soldOut(a) - soldOut(b) || Number(b.featured) - Number(a.featured),
      low: (a, b) => a.price - b.price,
      high: (a, b) => b.price - a.price,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return [...list].sort(sorters[sort]);
  }, [sweets, search, category, unit, sort]);

  const heroPics = useMemo(
    () => [...sweets].filter((s) => s.img && s.available).sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 3),
    [sweets],
  );

  const clearFilters = () => { setSearch(''); setCategory('All'); setUnit('all'); };

  if (loading) return <div className="splash"><Logo size={72} /><p>Warming up the kitchen…</p></div>;
  if (error && !settings) {
    return (
      <div className="splash">
        <p className="error-text">{error}</p>
        <button className="btn btn-primary" onClick={refresh}><RefreshCw size={16} /> Try again</button>
      </div>
    );
  }

  return (
    <div className="shop">
      {settings.announcement && <div className="announce">{settings.announcement}</div>}
      <div className="toran" aria-hidden="true" />

      <header className="topbar">
        <a className="brand" href="#/" aria-label={`${settings.shopName} home`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <BrandLockup name={settings.shopName} />
        </a>

        <label className="search">
          <Search size={18} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search sweets…" aria-label="Search sweets" />
        </label>

        <nav className="top-actions">
          <button className="icon-btn" onClick={() => setTrackOpen(true)} title="Track your order" aria-label="Track your order"><PackageSearch size={20} /></button>
          <button className="icon-btn" onClick={toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode">
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button className="btn btn-cart" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${itemCount} items`}>
            <ShoppingCart size={18} />
            <span className="hide-sm">Cart</span>
            {itemCount > 0 && <span className="badge">{itemCount}</span>}
          </button>
        </nav>
      </header>

      <div className="hero-wrap">
      <section className="hero">
        <div className="hero-text">
          <span className={`pill ${closed ? 'pill-closed' : 'pill-open'}`}>{closed ? 'Closed right now' : 'Open for orders'}</span>
          <h1>Sweetness, <em>made fresh</em> every morning.</h1>
          <p>{settings.tagline}</p>
          <div className="hero-cta">
            <a className="btn btn-primary btn-lg" href="#menu">Order sweets <ArrowRight size={18} /></a>
            <button className="btn btn-ghost btn-lg" onClick={() => setTrackOpen(true)}>Track order</button>
          </div>
          <ul className="perks">
            <li><Leaf size={16} /> Pure ghee</li>
            <li><Truck size={16} /> Free delivery above {money(settings.freeDeliveryAbove)}</li>
            <li><ShieldCheck size={16} /> Cash on delivery</li>
          </ul>
        </div>
        <div className="hero-art" aria-hidden="true">
          {heroPics.length ? (
            heroPics.map((s, i) => <img key={s.id} src={s.img} alt="" className={`hero-pic hero-pic-${i + 1}`} />)
          ) : (
            <div className="hero-emoji"><Logo size={200} /></div>
          )}
          <Seal />
        </div>
      </section>
      </div>

      {sweets.length > 0 && (
        <div className="ribbon" aria-hidden="true">
          <div className="ribbon-track">
            {[0, 1].map((g) => (
              <div className="ribbon-group" key={g}>
                {[...sweets, ...sweets].map((s, i) => (
                  <span key={`${g}-${i}`}>{s.name}<b>✦</b></span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <main id="menu" className="menu">
        <div className="menu-head">
          <span className="kicker">Fresh from our kitchen</span>
          <h2>Our sweets</h2>
          <Ornament />
          <span className="muted">{visible.length} {visible.length === 1 ? 'item' : 'items'}</span>
        </div>

        <div className="toolbar">
          <div className="chips" role="tablist" aria-label="Categories">
            {categories.map((c) => (
              <button key={c} role="tab" aria-selected={category === c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
          <div className="toolbar-right">
            <div className="segmented" role="group" aria-label="Sold by">
              {[['all', 'All'], ['kg', 'Per kg'], ['piece', 'Per piece']].map(([v, label]) => (
                <button key={v} className={unit === v ? 'active' : ''} onClick={() => setUnit(v)}>{label}</button>
              ))}
            </div>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort sweets">
              <option value="featured">Sort: Popular</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty">
            <p>😕 No sweets match your search.</p>
            <button className="btn btn-primary" onClick={clearFilters}>Clear filters</button>
          </div>
        ) : (
          <div className="grid">
            {visible.map((s) => (
              <SweetCard key={s.id} sweet={s} closed={closed} onAdd={addToCart} />
            ))}
          </div>
        )}
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <BrandLockup name={settings.shopName} size={52} />
          <p className="muted">{settings.tagline}</p>
        </div>
        <div className="footer-contact">
          {settings.address && <p><MapPin size={16} /> {settings.address}</p>}
          {settings.phone && <p><Phone size={16} /> {settings.phone}</p>}
        </div>
        <a className="owner-link" href="#/admin"><Lock size={14} /> Owner login</a>
      </footer>

      {itemCount > 0 && !cartOpen && (
        <button className="cart-bar" onClick={() => setCartOpen(true)}>
          <span><ShoppingCart size={18} /> {itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
          <strong>{money(subtotal)} · View cart</strong>
        </button>
      )}

      {cartOpen && (
        <Modal title="Your cart" drawer onClose={() => setCartOpen(false)}>
          {lines.length === 0 ? (
            <div className="empty">
              <p>🛒 Your cart is empty.</p>
              <button className="btn btn-primary" onClick={() => setCartOpen(false)}>Browse sweets</button>
            </div>
          ) : (
            <>
              <ul className="cart-lines">
                {lines.map(({ sweet, qty }) => (
                  <li key={sweet.id} className="cart-line">
                    <SweetImage sweet={sweet} className="cart-thumb" />
                    <div className="cart-line-info">
                      <strong>{sweet.name}</strong>
                      <span className="muted">{money(sweet.price)} / {unitWord(sweet.unit)}</span>
                      <div className="stepper">
                        <button onClick={() => changeQty(sweet, -1)} aria-label="Decrease"><Minus size={14} /></button>
                        <span>{fmtQty(qty, sweet.unit)}</span>
                        <button onClick={() => changeQty(sweet, 1)} aria-label="Increase"><Plus size={14} /></button>
                      </div>
                    </div>
                    <div className="cart-line-end">
                      <strong>{money(sweet.price * qty)}</strong>
                      <button className="icon-btn danger" onClick={() => setCart(cart.filter((i) => i.id !== sweet.id))} aria-label={`Remove ${sweet.name}`}><Trash2 size={16} /></button>
                    </div>
                  </li>
                ))}
              </ul>

              {settings.freeDeliveryAbove > 0 && delivery > 0 && (
                <div className="free-ship">
                  <p>Add <strong>{money(settings.freeDeliveryAbove - subtotal)}</strong> more for free delivery 🚚</p>
                  <div className="bar"><span style={{ width: `${Math.min(100, (subtotal / settings.freeDeliveryAbove) * 100)}%` }} /></div>
                </div>
              )}
              {delivery === 0 && settings.freeDeliveryAbove > 0 && <p className="free-ship ok"><CheckCircle2 size={16} /> You get free delivery!</p>}

              <dl className="totals">
                <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
                <div><dt>Delivery</dt><dd>{delivery ? money(delivery) : 'Free'}</dd></div>
                <div className="grand"><dt>Total</dt><dd>{money(total)}</dd></div>
              </dl>
              <div className="modal-actions stack">
                <button className="btn btn-primary btn-lg" disabled={closed} onClick={() => { setCartOpen(false); setCheckoutOpen(true); }}>
                  {closed ? 'Shop is closed' : 'Checkout'}
                </button>
                <button className="btn btn-ghost" onClick={() => setCart([])}>Clear cart</button>
              </div>
            </>
          )}
        </Modal>
      )}

      {checkoutOpen && (
        <Checkout
          lines={lines}
          totals={{ subtotal, delivery, total }}
          onClose={() => setCheckoutOpen(false)}
          onPlaced={(order) => { setCheckoutOpen(false); setCart([]); setPlaced(order); refresh(); }}
          onProblem={() => { refresh(); }}
        />
      )}

      {placed && (
        <Modal title="Order placed 🎉" onClose={() => setPlaced(null)} small>
          <div className="success">
            <CheckCircle2 size={48} />
            <h3>Thank you, {placed.customer.name}!</h3>
            <p>Your order number is <strong>#{placed.id}</strong>. Total to pay on delivery: <strong>{money(placed.total)}</strong>.</p>
            <p className="muted">Use the order number and your phone number to track it anytime.</p>
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => { setPlaced(null); setTrackOpen(true); }}>Track order</button>
            <button className="btn btn-primary" onClick={() => setPlaced(null)}>Keep shopping</button>
          </div>
        </Modal>
      )}

      {trackOpen && <Track onClose={() => setTrackOpen(false)} />}
    </div>
  );
}

// ------------------------------------------------------------------ product card
function SweetCard({ sweet, closed, onAdd }) {
  const options = quickOptions(sweet.unit);
  const [qty, setQty] = useState(options[sweet.unit === 'piece' ? 2 : 1]); // 4 pieces / 500 g by default
  const soldOut = !sweet.available || sweet.stock <= 0;
  const low = !soldOut && sweet.stock <= lowStockLimit(sweet.unit);
  const choices = options.filter((o) => o <= sweet.stock);
  const chosen = choices.includes(qty) ? qty : choices[0];

  return (
    <article className={`card ${soldOut ? 'is-soldout' : ''}`}>
      <div className="card-media">
        <SweetImage sweet={sweet} />
        {sweet.featured && !soldOut && <span className="tag tag-star"><Star size={12} /> Bestseller</span>}
        <span className="tag tag-unit">{sweet.unit === 'piece' ? 'Per piece' : 'Per kg'}</span>
        {soldOut && <div className="soldout-cover"><span>Sold out</span></div>}
      </div>
      <div className="card-body">
        <div className="card-title">
          <h3>{sweet.name}</h3>
          <span className="cat">{sweet.category}</span>
        </div>
        {sweet.description && <p className="desc">{sweet.description}</p>}
        <div className="price-row">
          <span className="price">{money(sweet.price)}<small> / {unitWord(sweet.unit)}</small></span>
          {low && <span className="low">Only {fmtQty(sweet.stock, sweet.unit)} left</span>}
        </div>
        {!soldOut && (
          <>
            <div className="qty-chips" role="group" aria-label="Choose quantity">
              {choices.map((o) => (
                <button key={o} className={chosen === o ? 'active' : ''} onClick={() => setQty(o)}>
                  {sweet.unit === 'piece' ? o : o < 1 ? `${o * 1000}g` : `${o}kg`}
                </button>
              ))}
            </div>
            <button className="btn btn-primary btn-block" disabled={closed} onClick={() => onAdd(sweet, chosen)}>
              <Plus size={16} /> Add {fmtQty(chosen, sweet.unit)} · {money(sweet.price * chosen)}
            </button>
          </>
        )}
      </div>
    </article>
  );
}

// ------------------------------------------------------------------ checkout
function Checkout({ lines, totals, onClose, onPlaced, onProblem }) {
  const { toast } = useUI();
  const [saved] = useLocalStorage('sweetshop_customer', { name: '', phone: '', address: '' });
  const [form, setForm] = useState({ ...saved, note: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const order = await api.createOrder({
        ...form,
        items: lines.map((l) => ({ id: l.sweet.id, qty: l.qty })),
      });
      // Saved directly: this modal closes (unmounts) right after, before a hook's effect could run.
      writeLocal('sweetshop_customer', { name: form.name, phone: form.phone, address: form.address });
      writeLocal('sweetshop_last_order', { id: order.id, phone: form.phone });
      onPlaced(order);
    } catch (err) {
      toast(err.message, 'error');
      onProblem();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Delivery details" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Your name<input required value={form.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
        <label>Phone number<input required type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="10-digit mobile number" /></label>
        <label>Delivery address<textarea required rows={3} value={form.address} onChange={set('address')} autoComplete="street-address" maxLength={300} /></label>
        <label>Note for the shop <span className="muted">(optional)</span><input value={form.note} onChange={set('note')} maxLength={200} placeholder="e.g. gift box, less sweet…" /></label>

        <div className="summary-box">
          {lines.map((l) => (
            <div key={l.sweet.id}><span>{l.sweet.name} × {fmtQty(l.qty, l.sweet.unit)}</span><span>{money(l.sweet.price * l.qty)}</span></div>
          ))}
          <div><span>Delivery</span><span>{totals.delivery ? money(totals.delivery) : 'Free'}</span></div>
          <div className="grand"><span>Total (cash on delivery)</span><span>{money(totals.total)}</span></div>
        </div>

        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Placing order…' : `Place order · ${money(totals.total)}`}</button>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ order tracking
function Track({ onClose }) {
  const [last] = useLocalStorage('sweetshop_last_order', null);
  const [id, setId] = useState(last?.id ? String(last.id) : '');
  const [phone, setPhone] = useState(last?.phone || '');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const find = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      setOrder(await api.trackOrder(id.replace(/\D/g, ''), phone));
    } catch (err) {
      setOrder(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const reached = order ? STATUS_FLOW.indexOf(order.status) : -1;
  return (
    <Modal title="Track your order" onClose={onClose}>
      <form className="form inline-form" onSubmit={find}>
        <label>Order number<input required inputMode="numeric" value={id} onChange={(e) => setId(e.target.value)} placeholder="e.g. 1001" /></label>
        <label>Phone used for the order<input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Looking…' : 'Track'}</button>
      </form>
      {error && <p className="error-text">{error}</p>}

      {order && (
        <div className="track">
          <div className="track-head">
            <div><strong>Order #{order.id}</strong><span className="muted"> · {fmtDate(order.createdAt)}</span></div>
            <StatusBadge status={order.status} />
          </div>
          {order.status === 'Cancelled' ? (
            <p className="error-text">This order was cancelled.</p>
          ) : (
            <ol className="timeline">
              {STATUS_FLOW.map((s, i) => {
                const Icon = STATUS_ICON[s];
                return (
                  <li key={s} className={i <= reached ? 'done' : ''}>
                    <span className="dot"><Icon size={16} /></span>
                    <span>{s}</span>
                  </li>
                );
              })}
            </ol>
          )}
          <ul className="track-items">
            {order.items.map((it) => (
              <li key={it.id}><span>{it.name} × {fmtQty(it.qty, it.unit)}</span><span>{money(it.price * it.qty)}</span></li>
            ))}
            <li className="grand"><span>Total</span><span>{money(order.total)}</span></li>
          </ul>
        </div>
      )}
    </Modal>
  );
}
