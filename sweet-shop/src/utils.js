import { useEffect, useState } from 'react';

// ---- units: sweets are sold either per kg (250 g steps) or per piece (whole pieces)
export const stepFor = (unit) => (unit === 'piece' ? 1 : 0.25);
export const quickOptions = (unit) => (unit === 'piece' ? [1, 2, 6, 12] : [0.25, 0.5, 1, 2]);
export const unitWord = (unit) => (unit === 'piece' ? 'piece' : 'kg');
export const lowStockLimit = (unit) => (unit === 'piece' ? 20 : 5);

export function fmtQty(qty, unit) {
  if (unit === 'piece') return `${qty} ${qty === 1 ? 'piece' : 'pieces'}`;
  return qty < 1 ? `${Math.round(qty * 1000)} g` : `${+qty.toFixed(2)} kg`;
}

// Largest amount we may sell: the stock, snapped down to a valid step.
export function clampQty(qty, sweet) {
  const step = stepFor(sweet.unit);
  const max = Math.floor(sweet.stock / step + 1e-9) * step;
  const q = Math.min(qty, max);
  return Math.round(q / step) * step;
}

export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const fmtDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---- placeholder artwork for sweets that have no photo yet
const EMOJI = { Milk: '🥛', Dry: '🥜', Bengali: '🍥', Fried: '🍩', Ladoo: '🟠' };
export const emojiFor = (category) => EMOJI[category] || '🍬';
const GRADIENTS = [
  'linear-gradient(135deg,#ffd29d,#ff9a5a)',
  'linear-gradient(135deg,#ffe29f,#ffa99f)',
  'linear-gradient(135deg,#f6d365,#fda085)',
  'linear-gradient(135deg,#fbc2eb,#f6a5a5)',
  'linear-gradient(135deg,#d4fc79,#96e6a1)',
  'linear-gradient(135deg,#fccb90,#d57eeb)',
];
export const gradientFor = (name = '') => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
};

// ---- state that survives a page refresh
export function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [key, value]);
  return [value, setValue];
}

// Write straight to storage (for values saved right before a component unmounts).
export function writeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

// Shrink a photo in the browser before uploading (phone photos are huge).
export function resizeImage(file, max = 900) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return reject(new Error('Please choose a PNG, JPG, WEBP or GIF image.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
}
