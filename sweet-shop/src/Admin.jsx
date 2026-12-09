import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, ClipboardList, Boxes, Settings as SettingsIcon, LogOut, Store, Moon, Sun, Plus, Pencil, Trash2,
  Printer, Download, Star, ImagePlus, Eye, EyeOff, AlertTriangle, IndianRupee, Search, Phone, MapPin,
  RefreshCw, TrendingUp, ShoppingBag, X,
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import { Modal, SweetImage, StatusBadge, useUI, Logo } from './ui.jsx';
import { escapeHtml, fmtDate, fmtQty, lowStockLimit, money, resizeImage, stepFor, unitWord } from './utils';

const STATUSES = ['Pending', 'Preparing', 'Out for delivery', 'Completed', 'Cancelled'];
const NEXT = {
  Pending: ['Preparing', 'Start preparing'],
  Preparing: ['Out for delivery', 'Out for delivery'],
  'Out for delivery': ['Completed', 'Mark delivered'],
};

export default function Admin({ theme, toggleTheme }) {
  const [state, setState] = useState('checking'); // checking | login | ready

  useEffect(() => {
    if (!getToken()) { setState('login'); return; }
    api.check().then(() => setState('ready')).catch(() => setState('login'));
  }, []);

  useEffect(() => {
    const out = () => setState('login');
    window.addEventListener('admin-logout', out);
    return () => window.removeEventListener('admin-logout', out);
  }, []);

  useEffect(() => { document.title = 'Owner panel | Sweet Shop'; }, []);

  if (state === 'checking') return <div className="splash"><Logo size={72} /><p>Checking your login…</p></div>;
  if (state === 'login') return <Login onDone={() => setState('ready')} theme={theme} toggleTheme={toggleTheme} />;
  return (
    <Panel
      theme={theme}
      toggleTheme={toggleTheme}
      onLogout={async () => {
        try { await api.logout(); } catch { /* token may already be gone */ }
        setToken(null);
        setState('login');
      }}
    />
  );
}

// ------------------------------------------------------------------ login
function Login({ onDone, theme, toggleTheme }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.login(password);
      setToken(token);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <button className="icon-btn login-theme" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}</button>
      <form className="login-card" onSubmit={submit}>
        <Logo size={84} className="login-logo" />
        <h1>Owner login</h1>
        <p className="muted">Manage your sweets, orders and shop settings.</p>
        <label className="pw">
          Password
          <div className="pw-field">
            <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required autoComplete="current-password" />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </label>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
        <a className="back-link" href="#/">← Back to the shop</a>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ panel shell
function Panel({ theme, toggleTheme, onLogout }) {
  const { toast } = useUI();
  const [tab, setTab] = useState('dashboard');
  const [sweets, setSweets] = useState(null);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const knownMax = useRef(null);

  const load = useCallback(async () => {
    try {
      const [s, o, st, se] = await Promise.all([api.sweets(), api.orders(), api.stats(), api.settings()]);
      setSweets(s); setOrders(o); setStats(st); setSettings(se);
      const maxId = o.reduce((m, x) => Math.max(m, x.id), 0);
      if (knownMax.current !== null && maxId > knownMax.current) {
        const fresh = o.find((x) => x.id > knownMax.current);
        toast(`🔔 New order #${fresh.id} from ${fresh.customer.name} — ${money(fresh.total)}`, 'success');
      }
      knownMax.current = maxId;
    } catch (e) {
      if (e.status !== 401) toast(e.message, 'error');
    }
  }, [toast]);

  // The panel refreshes itself every 15 s, so new orders show up without reloading.
  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const pending = orders.filter((o) => o.status === 'Pending').length;
  const tabs = [
    ['dashboard', 'Dashboard', LayoutDashboard],
    ['orders', 'Orders', ClipboardList, pending],
    ['inventory', 'Sweets', Boxes],
    ['settings', 'Settings', SettingsIcon],
  ];

  return (
    <div className="admin">
      <aside className="side">
        <div className="side-brand">
          <Logo size={42} />
          <div><strong>{settings?.shopName || 'Sweet Shop'}</strong><small>Owner panel</small></div>
        </div>
        <nav className="side-nav">
          {tabs.map(([id, label, Icon, badge]) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
              <Icon size={20} /><span>{label}</span>
              {badge > 0 && <em className="badge">{badge}</em>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <a href="#/" className="side-link"><Store size={18} /><span>View shop</span></a>
          <button onClick={toggleTheme} className="side-link">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}<span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span></button>
          <button onClick={onLogout} className="side-link"><LogOut size={18} /><span>Log out</span></button>
        </div>
      </aside>

      <section className="admin-main">
        {!stats || !sweets || !settings ? (
          <div className="splash inline"><p>Loading your shop…</p></div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard stats={stats} orders={orders} goto={setTab} />}
            {tab === 'orders' && <Orders orders={orders} settings={settings} reload={load} />}
            {tab === 'inventory' && <Inventory sweets={sweets} settings={settings} reload={load} />}
            {tab === 'settings' && <Settings settings={settings} reload={load} />}
          </>
        )}
      </section>
    </div>
  );
}

const PageHead = ({ title, children, sub }) => (
  <div className="page-head">
    <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    <div className="page-actions">{children}</div>
  </div>
);

// ------------------------------------------------------------------ dashboard
function Dashboard({ stats, orders, goto }) {
  const max = Math.max(1, ...stats.last7.map((d) => d.revenue));
  const cards = [
    ['Revenue (delivered)', money(stats.revenueCompleted), IndianRupee, 'green'],
    ['Open orders value', money(stats.revenueOpen), TrendingUp, 'orange'],
    ['Orders today', stats.ordersToday, ShoppingBag, 'blue'],
    ['Running low', stats.lowStock.length, AlertTriangle, stats.lowStock.length ? 'red' : 'green'],
  ];

  return (
    <>
      <PageHead title="Dashboard" sub="A quick look at how the shop is doing." />
      <div className="stat-grid">
        {cards.map(([label, value, Icon, tone]) => (
          <div key={label} className={`stat stat-${tone}`}>
            <span className="stat-icon"><Icon size={22} /></span>
            <div><small>{label}</small><strong>{value}</strong></div>
          </div>
        ))}
      </div>

      <div className="panel-grid">
        <section className="panel">
          <h2>Sales — last 7 days</h2>
          <div className="chart" role="img" aria-label="Revenue per day for the last 7 days">
            {stats.last7.map((d) => (
              <div key={d.date} className="bar-col" title={`${d.label}: ${money(d.revenue)} · ${d.orders} orders`}>
                <span className="bar-val">{d.revenue ? money(d.revenue) : ''}</span>
                <div className="bar-track"><div className="bar" style={{ height: d.revenue ? `${Math.max(4, (d.revenue / max) * 100)}%` : 0 }} /></div>
                <span className="bar-label">{d.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Orders by status</h2>
          <ul className="status-list">
            {STATUSES.map((s) => (
              <li key={s}><StatusBadge status={s} /><strong>{stats.byStatus[s]}</strong></li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Best sellers</h2>
          {stats.topSellers.length === 0 ? <p className="muted">No sales yet.</p> : (
            <ol className="rank">
              {stats.topSellers.map((t) => (
                <li key={t.id}><span>{t.name}</span><span className="muted">{fmtQty(t.qty, t.unit)} · {money(t.revenue)}</span></li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <h2>Stock alerts</h2>
          {stats.lowStock.length === 0 ? <p className="muted">✅ Everything is well stocked.</p> : (
            <ul className="rank">
              {stats.lowStock.map((s) => (
                <li key={s.id}>
                  <span>{s.name}</span>
                  <span className={s.stock === 0 ? 'low-red' : 'low-orange'}>{s.stock === 0 ? 'Out of stock' : `${fmtQty(s.stock, s.unit)} left`}</span>
                </li>
              ))}
            </ul>
          )}
          {stats.lowStock.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => goto('inventory')}>Restock</button>}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head"><h2>Recent orders</h2><button className="btn btn-ghost btn-sm" onClick={() => goto('orders')}>See all</button></div>
        {orders.length === 0 ? <p className="muted">No orders yet — they will appear here automatically.</p> : (
          <ul className="recent">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id}>
                <strong>#{o.id}</strong><span>{o.customer.name}</span><span className="muted hide-sm">{fmtDate(o.createdAt)}</span>
                <StatusBadge status={o.status} /><strong>{money(o.total)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// ------------------------------------------------------------------ orders
function printBill(order, settings, toast) {
  const w = window.open('', '_blank', 'width=460,height=720');
  if (!w) return toast('Please allow pop-ups to print the bill.', 'error');
  const rows = order.items
    .map((i) => `<tr><td>${escapeHtml(i.name)}<br><small>${escapeHtml(fmtQty(i.qty, i.unit))} × ${money(i.price)}</small></td><td class="r">${money(i.price * i.qty)}</td></tr>`)
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Bill #${order.id}</title>
<style>body{font-family:Arial,sans-serif;max-width:380px;margin:20px auto;color:#222;font-size:14px}
h1{margin:0;text-align:center;font-size:22px}p{margin:2px 0}.c{text-align:center;color:#666}
table{width:100%;border-collapse:collapse;margin:12px 0}td{padding:6px 0;border-bottom:1px dashed #ccc;vertical-align:top}
.r{text-align:right}small{color:#666}.t td{border:0;font-weight:bold}hr{border:0;border-top:2px solid #222}</style></head><body>
<h1>${escapeHtml(settings.shopName)}</h1><p class="c">${escapeHtml(settings.address)}<br>${escapeHtml(settings.phone)}</p><hr>
<p><b>Bill #${order.id}</b> · ${escapeHtml(fmtDate(order.createdAt))}</p>
<p>${escapeHtml(order.customer.name)} · ${escapeHtml(order.customer.phone)}</p><p>${escapeHtml(order.customer.address)}</p>
<table>${rows}<tr><td>Subtotal</td><td class="r">${money(order.subtotal)}</td></tr>
<tr><td>Delivery</td><td class="r">${order.delivery ? money(order.delivery) : 'Free'}</td></tr>
<tr class="t"><td>Total (${escapeHtml(order.payment)})</td><td class="r">${money(order.total)}</td></tr></table>
<p class="c">Thank you for shopping with us! 🍬</p></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

function exportCsv(orders) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Order', 'Date', 'Customer', 'Phone', 'Address', 'Items', 'Subtotal', 'Delivery', 'Total', 'Status'];
  const rows = orders.map((o) => [
    o.id, new Date(o.createdAt).toLocaleString('en-IN'), o.customer.name, o.customer.phone, o.customer.address,
    o.items.map((i) => `${i.name} x ${fmtQty(i.qty, i.unit)}`).join('; '), o.subtotal, o.delivery, o.total, o.status,
  ]);
  const csv = [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `orders-${new Date().toLocaleDateString('en-CA')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function Orders({ orders, settings, reload }) {
  const { toast, confirm } = useUI();
  const [filter, setFilter] = useState('Active');
  const [q, setQ] = useState('');

  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length])), [orders]);
  const active = counts.Pending + counts.Preparing + counts['Out for delivery'];
  const shown = orders.filter((o) => {
    const inFilter = filter === 'All' ? true : filter === 'Active' ? !['Completed', 'Cancelled'].includes(o.status) : o.status === filter;
    const text = `${o.id} ${o.customer.name} ${o.customer.phone}`.toLowerCase();
    return inFilter && (!q.trim() || text.includes(q.trim().toLowerCase()));
  });

  const setStatus = async (o, status) => {
    if (status === 'Cancelled') {
      const ok = await confirm({
        title: `Cancel order #${o.id}?`,
        message: 'The sweets in this order go back into stock. This can’t be undone.',
        confirmText: 'Cancel order',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await api.setOrderStatus(o.id, status);
      toast(`Order #${o.id} → ${status}`, 'success');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHead title="Orders" sub={`${active} active · ${orders.length} in total`}>
        <button className="btn btn-ghost" onClick={reload}><RefreshCw size={16} /> Refresh</button>
        <button className="btn btn-ghost" disabled={!orders.length} onClick={() => exportCsv(orders)}><Download size={16} /> Export CSV</button>
      </PageHead>

      <div className="toolbar">
        <div className="chips">
          {[['Active', active], ['All', orders.length], ...STATUSES.map((s) => [s, counts[s]])].map(([s, n]) => (
            <button key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s} <span className="count">{n}</span></button>
          ))}
        </div>
        <label className="search small"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order #, name or phone" /></label>
      </div>

      {shown.length === 0 ? <div className="empty"><p>No orders here.</p></div> : (
        <div className="order-list">
          {shown.map((o) => {
            const next = NEXT[o.status];
            const open = !['Completed', 'Cancelled'].includes(o.status);
            return (
              <article key={o.id} className="order">
                <header>
                  <div><strong>Order #{o.id}</strong><span className="muted"> · {fmtDate(o.createdAt)}</span></div>
                  <StatusBadge status={o.status} />
                </header>
                <div className="order-grid">
                  <div className="order-cust">
                    <p><strong>{o.customer.name}</strong></p>
                    <p><Phone size={14} /> <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></p>
                    <p><MapPin size={14} /> {o.customer.address}</p>
                    {o.customer.note && <p className="note">“{o.customer.note}”</p>}
                  </div>
                  <ul className="order-items">
                    {o.items.map((i) => (
                      <li key={i.id}><span>{i.name} × {fmtQty(i.qty, i.unit)}</span><span>{money(i.price * i.qty)}</span></li>
                    ))}
                    <li className="muted"><span>Delivery</span><span>{o.delivery ? money(o.delivery) : 'Free'}</span></li>
                    <li className="grand"><span>Total · {o.payment}</span><span>{money(o.total)}</span></li>
                  </ul>
                </div>
                <footer>
                  <button className="btn btn-ghost btn-sm" onClick={() => printBill(o, settings, toast)}><Printer size={15} /> Print bill</button>
                  {open && <button className="btn btn-ghost btn-sm danger-text" onClick={() => setStatus(o, 'Cancelled')}><X size={15} /> Cancel</button>}
                  {next && <button className="btn btn-primary btn-sm" onClick={() => setStatus(o, next[0])}>{next[1]}</button>}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------ inventory
function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><span /></button>
  );
}

function StockInput({ sweet, onSave }) {
  const [v, setV] = useState(String(sweet.stock));
  useEffect(() => setV(String(sweet.stock)), [sweet.stock]);
  const commit = async () => {
    const n = Number(v);
    if (v === '' || !Number.isFinite(n) || n < 0) return setV(String(sweet.stock));
    if (n === sweet.stock) return;
    try { await onSave(n); } catch { setV(String(sweet.stock)); }
  };
  return (
    <div className="stock-input">
      <input type="number" min="0" step={stepFor(sweet.unit)} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label={`Stock of ${sweet.name}`} />
      <span>{sweet.unit === 'piece' ? 'pcs' : 'kg'}</span>
    </div>
  );
}

function Inventory({ sweets, settings, reload }) {
  const { toast, confirm } = useUI();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [editing, setEditing] = useState(null); // sweet | {} for new

  const cats = ['All', ...new Set([...settings.categories, ...sweets.map((s) => s.category)])];
  const shown = sweets.filter((s) => (cat === 'All' || s.category === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase()));

  const patch = async (sweet, changes, okMsg) => {
    try {
      await api.updateSweet(sweet.id, changes);
      if (okMsg) toast(okMsg, 'success');
      reload();
    } catch (e) {
      toast(e.message, 'error');
      throw e;
    }
  };

  const remove = async (s) => {
    const ok = await confirm({ title: `Delete ${s.name}?`, message: 'It will disappear from the shop. Past orders are not affected.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteSweet(s.id); toast(`${s.name} deleted`, 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Sweets" sub={`${sweets.length} products · edit stock right in the list`}>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> Add sweet</button>
      </PageHead>

      <div className="toolbar">
        <div className="chips">
          {cats.map((c) => <button key={c} className={`chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <label className="search small"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sweets" /></label>
      </div>

      {shown.length === 0 ? <div className="empty"><p>No sweets found.</p></div> : (
        <div className="inv">
          <div className="inv-head">
            <span>Sweet</span><span>Price</span><span>Stock</span><span>In shop</span><span>Popular</span><span />
          </div>
          {shown.map((s) => {
            const low = s.stock <= lowStockLimit(s.unit);
            return (
              <div key={s.id} className={`inv-row ${s.available ? '' : 'off'}`}>
                <div className="inv-name">
                  <SweetImage sweet={s} className="inv-thumb" />
                  <div><strong>{s.name}</strong><small>{s.category} · by {unitWord(s.unit)}</small></div>
                </div>
                <div className="inv-cell" data-label="Price">{money(s.price)}<small> / {unitWord(s.unit)}</small></div>
                <div className="inv-cell" data-label="Stock">
                  <StockInput sweet={s} onSave={(n) => patch(s, { stock: n })} />
                  {low && <small className={s.stock === 0 ? 'low-red' : 'low-orange'}>{s.stock === 0 ? 'Out of stock' : 'Running low'}</small>}
                </div>
                <div className="inv-cell" data-label="In shop"><Switch checked={s.available} label={`${s.name} available`} onChange={(v) => patch(s, { available: v }, v ? `${s.name} is now on sale` : `${s.name} hidden from sale`)} /></div>
                <div className="inv-cell" data-label="Popular">
                  <button className={`icon-btn star ${s.featured ? 'on' : ''}`} aria-label="Toggle bestseller" aria-pressed={s.featured} onClick={() => patch(s, { featured: !s.featured })}><Star size={18} /></button>
                </div>
                <div className="inv-actions">
                  <button className="icon-btn" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}><Pencil size={17} /></button>
                  <button className="icon-btn danger" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 size={17} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && <SweetForm sweet={editing} categories={cats.filter((c) => c !== 'All')} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function SweetForm({ sweet, categories, onClose, onSaved }) {
  const { toast } = useUI();
  const isNew = !sweet.id;
  const [f, setF] = useState({
    name: sweet.name || '', price: sweet.price ?? '', unit: sweet.unit || 'kg', stock: sweet.stock ?? '',
    category: sweet.category || categories[0] || '', description: sweet.description || '', img: sweet.img || '',
    featured: !!sweet.featured, available: sweet.available ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await api.upload(await resizeImage(file));
      setF((cur) => ({ ...cur, img: url }));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { ...f, price: Number(f.price), stock: Number(f.stock) };
    try {
      if (isNew) await api.addSweet(body); else await api.updateSweet(sweet.id, body);
      toast(isNew ? `${f.name} added to the shop` : `${f.name} updated`, 'success');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const per = f.unit === 'piece' ? 'piece' : 'kg';
  return (
    <Modal title={isNew ? 'Add a sweet' : `Edit ${sweet.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="upload">
          <SweetImage sweet={{ name: f.name || 'New sweet', category: f.category, img: f.img }} className="upload-preview" />
          <div>
            <label className="btn btn-ghost btn-sm file-btn">
              <ImagePlus size={16} /> {uploading ? 'Uploading…' : f.img ? 'Change photo' : 'Add photo'}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pickImage} hidden />
            </label>
            {f.img && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, img: '' })}>Remove</button>}
            <p className="muted small-text">Photos are resized automatically.</p>
          </div>
        </div>

        <label>Name<input required maxLength={80} value={f.name} onChange={set('name')} /></label>

        <div className="form-row">
          <label>Sold by
            <select value={f.unit} onChange={set('unit')}>
              <option value="kg">Per kg (250 g steps)</option>
              <option value="piece">Per piece</option>
            </select>
          </label>
          <label>Price per {per} (₹)<input required type="number" min="1" step="0.5" value={f.price} onChange={set('price')} /></label>
        </div>

        <div className="form-row">
          <label>Stock ({f.unit === 'piece' ? 'pieces' : 'kg'})<input required type="number" min="0" step={stepFor(f.unit)} value={f.stock} onChange={set('stock')} /></label>
          <label>Category
            <input required list="cat-list" maxLength={30} value={f.category} onChange={set('category')} />
            <datalist id="cat-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        </div>

        <label>Description<textarea rows={3} maxLength={300} value={f.description} onChange={set('description')} placeholder="A line or two to tempt customers…" /></label>

        <div className="form-row checks">
          <label className="check"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} /> Mark as bestseller</label>
          <label className="check"><input type="checkbox" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} /> Available for sale</label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || uploading}>{busy ? 'Saving…' : isNew ? 'Add sweet' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ settings
function Settings({ settings, reload }) {
  const { toast } = useUI();
  const [f, setF] = useState({ ...settings, categories: settings.categories.join(', ') });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.saveSettings({ ...f, deliveryCharge: Number(f.deliveryCharge), freeDeliveryAbove: Number(f.freeDeliveryAbove) });
      toast('Shop settings saved — the website is updated.', 'success');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead title="Shop settings" sub="Everything here shows up on your customer website." />
      <form className="panel form settings" onSubmit={submit}>
        <div className="open-toggle">
          <div>
            <strong>{f.isOpen ? 'Shop is open' : 'Shop is closed'}</strong>
            <p className="muted">When closed, customers can browse but can’t place orders.</p>
          </div>
          <Switch checked={f.isOpen} label="Shop open" onChange={(v) => setF({ ...f, isOpen: v })} />
        </div>

        <label>Shop name<input required maxLength={60} value={f.shopName} onChange={set('shopName')} /></label>
        <label>Tagline<textarea rows={2} maxLength={200} value={f.tagline} onChange={set('tagline')} /></label>
        <label>Announcement banner <span className="muted">(leave empty to hide)</span><input maxLength={200} value={f.announcement} onChange={set('announcement')} placeholder="🎉 Diwali special: 10% off boxes!" /></label>
        <div className="form-row">
          <label>Phone<input value={f.phone} maxLength={30} onChange={set('phone')} /></label>
          <label>Address<input value={f.address} maxLength={200} onChange={set('address')} /></label>
        </div>
        <div className="form-row">
          <label>Delivery charge (₹)<input type="number" min="0" value={f.deliveryCharge} onChange={set('deliveryCharge')} /></label>
          <label>Free delivery above (₹)<input type="number" min="0" value={f.freeDeliveryAbove} onChange={set('freeDeliveryAbove')} /></label>
        </div>
        <label>Categories <span className="muted">(comma separated)</span><input value={f.categories} onChange={set('categories')} placeholder="Milk, Dry, Bengali" /></label>
        <div className="modal-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </>
  );
}
