import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, Hourglass, ChefHat, Truck, Ban } from 'lucide-react';
import { emojiFor, gradientFor } from './utils';

// ------------------------------------------------------------ toasts + confirm dialog
const UIContext = createContext(null);
export const useUI = () => useContext(UIContext);

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const idRef = useRef(0);

  const toast = useCallback((message, type = 'info') => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const confirm = useCallback(
    (opts) => new Promise((resolve) => setConfirmState({ ...opts, resolve })),
    [],
  );
  const answer = (v) => {
    confirmState.resolve(v);
    setConfirmState(null);
  };

  const icons = { success: <CheckCircle2 size={18} />, error: <AlertTriangle size={18} />, info: <Info size={18} /> };

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {icons[t.type]}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
      {confirmState && (
        <Modal title={confirmState.title || 'Are you sure?'} onClose={() => answer(false)} small>
          <p className="muted">{confirmState.message}</p>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => answer(false)}>Keep it</button>
            <button className={`btn ${confirmState.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => answer(true)}>
              {confirmState.confirmText || 'Yes, continue'}
            </button>
          </div>
        </Modal>
      )}
    </UIContext.Provider>
  );
}

// ------------------------------------------------------------ modal / drawer
export function Modal({ title, onClose, children, small, drawer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className={`overlay ${drawer ? 'overlay-drawer' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${small ? 'modal-small' : ''} ${drawer ? 'drawer' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ sweet picture (photo or colourful placeholder)
export function SweetImage({ sweet, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [sweet.img]);
  if (sweet.img && !failed) {
    return <img className={`sweet-img ${className}`} src={sweet.img} alt={sweet.name} loading="lazy" onError={() => setFailed(true)} />;
  }
  return (
    <div className={`sweet-img sweet-ph ${className}`} style={{ background: gradientFor(sweet.name) }} role="img" aria-label={sweet.name}>
      <span>{emojiFor(sweet.category)}</span>
    </div>
  );
}

// ------------------------------------------------------------ brand: logo, wordmark, ornaments
// Mark = a kaju-katli diamond (the classic cut of the sweet) holding a lotus.
export function Logo({ size = 44, className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`logo ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Shop logo">
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b02a57" /><stop offset="1" stopColor="#6b1230" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#f0a020" /></linearGradient>
      </defs>
      <rect x="12" y="12" width="40" height="40" rx="9" transform="rotate(45 32 32)" fill={`url(#${id}m)`} />
      <rect x="17.5" y="17.5" width="29" height="29" rx="5" transform="rotate(45 32 32)" fill="none" stroke={`url(#${id}g)`} strokeWidth="1.4" opacity=".9" />
      <g transform="translate(32 34) scale(.88) translate(-32 -34)">
        <path d="M32 40C25.5 35.5 25.5 27.5 32 20C38.5 27.5 38.5 35.5 32 40Z" fill="#fff4dc" />
        <path d="M32 40C24 38.5 20.5 32.5 21.5 27C27.5 28 31 33 32 40Z" fill={`url(#${id}g)`} />
        <path d="M32 40C40 38.5 43.5 32.5 42.5 27C36.5 28 33 33 32 40Z" fill={`url(#${id}g)`} />
        <path d="M23 42.5Q32 47.5 41 42.5" stroke={`url(#${id}g)`} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </g>
      <circle cx="32" cy="15.5" r="1.6" fill={`url(#${id}g)`} />
    </svg>
  );
}

// "Mithai Wala" -> big italic "Mithai" over spaced-out "WALA"; a one-word name gets "SWEETS & MITHAI".
export function Wordmark({ name = '' }) {
  const words = name.trim().split(/\s+/);
  const sub = words.length > 1 ? words.pop() : 'Sweets & Mithai';
  return (
    <span className="wordmark">
      <span className="wm-main">{words.join(' ')}</span>
      <span className="wm-sub"><i />{sub}<i /></span>
    </span>
  );
}

export function BrandLockup({ name, size = 54 }) {
  return (
    <span className="lockup">
      <Logo size={size} />
      <Wordmark name={name} />
    </span>
  );
}

export function Ornament() {
  return (
    <svg className="ornament" viewBox="0 0 220 20" aria-hidden="true">
      <path d="M0 10H88M132 10H220" stroke="currentColor" strokeWidth="1.2" />
      <path d="M110 1L119 10L110 19L101 10Z" fill="currentColor" />
      <path d="M92 10L97 5.5L102 10L97 14.5ZM118 10L123 5.5L128 10L123 14.5Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function Seal() {
  return (
    <svg className="seal" viewBox="0 0 120 120" aria-hidden="true">
      <defs><path id="sealRing" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0" /></defs>
      <circle cx="60" cy="60" r="58" className="seal-bg" />
      <circle cx="60" cy="60" r="54" fill="none" className="seal-line" strokeDasharray="2 4" />
      <g className="seal-ring">
        <text className="seal-text"><textPath href="#sealRing" textLength="262" lengthAdjust="spacing">PURE GHEE ✦ HANDMADE ✦ FRESH DAILY ✦</textPath></text>
      </g>
      <path d="M60 40L74 60L60 80L46 60Z" className="seal-gem" />
      <path d="M60 48C55 54 55 62 60 70C65 62 65 54 60 48Z" className="seal-petal" />
    </svg>
  );
}

// ------------------------------------------------------------ order status
export const STATUS_FLOW = ['Pending', 'Preparing', 'Out for delivery', 'Completed'];
export const STATUS_ICON = {
  Pending: Hourglass,
  Preparing: ChefHat,
  'Out for delivery': Truck,
  Completed: CheckCircle2,
  Cancelled: Ban,
};

export function StatusBadge({ status }) {
  const Icon = STATUS_ICON[status] || Info;
  return (
    <span className={`status status-${status.toLowerCase().replace(/\s+/g, '-')}`}>
      <Icon size={14} /> {status}
    </span>
  );
}
