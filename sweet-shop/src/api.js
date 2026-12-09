// Thin wrapper around the backend API. Vite proxies /api and /uploads to port 5000.
const TOKEN_KEY = 'sweetshop_admin_token';

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
};

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) headers.Authorization = `Bearer ${getToken()}`;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth) {
      setToken(null);
      window.dispatchEvent(new Event('admin-logout'));
    }
    const err = new Error(data.error || 'Something went wrong.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // public
  settings: () => request('/settings'),
  sweets: () => request('/sweets'),
  createOrder: (order) => request('/orders', { method: 'POST', body: order }),
  trackOrder: (id, phone) => request(`/orders/${encodeURIComponent(id)}/track?phone=${encodeURIComponent(phone)}`),
  // owner
  login: (password) => request('/admin/login', { method: 'POST', body: { password } }),
  logout: () => request('/admin/logout', { method: 'POST', auth: true }),
  check: () => request('/admin/check', { auth: true }),
  stats: () => request('/stats', { auth: true }),
  orders: () => request('/orders', { auth: true }),
  setOrderStatus: (id, status) => request(`/orders/${id}`, { method: 'PATCH', body: { status }, auth: true }),
  addSweet: (s) => request('/sweets', { method: 'POST', body: s, auth: true }),
  updateSweet: (id, s) => request(`/sweets/${id}`, { method: 'PUT', body: s, auth: true }),
  deleteSweet: (id) => request(`/sweets/${id}`, { method: 'DELETE', auth: true }),
  saveSettings: (s) => request('/settings', { method: 'PUT', body: s, auth: true }),
  upload: (dataUrl) => request('/upload', { method: 'POST', body: { dataUrl }, auth: true }),
};
