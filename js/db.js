// Firebase Realtime Database / 체험 모드(localStorage) 공통 어댑터
import { firebaseConfig } from './firebase-config.js';

const params = new URLSearchParams(location.search);
export const LOCAL_MODE = params.get('local') === '1' || !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('YOUR_');

let api;
const ROOT = 'auctionBingo/mystery/';  // 이미 열어 둔 Firebase 규칙 경로 안에 따로 저장
const P = (path) => ROOT + String(path).replace(/^\/+/, '');

if (!LOCAL_MODE) {
  const V = '10.12.2';
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const fdb = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const app = initializeApp(firebaseConfig);
  const db = fdb.getDatabase(app);
  let offset = 0;
  fdb.onValue(fdb.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  api = {
    listen(path, cb) { return fdb.onValue(fdb.ref(db, P(path)), (s) => cb(s.val())); },
    async get(path) { return (await fdb.get(fdb.ref(db, P(path)))).val(); },
    set(path, v) { return fdb.set(fdb.ref(db, P(path)), v); },
    update(path, obj) { return fdb.update(fdb.ref(db, P(path)), obj); },
    remove(path) { return fdb.remove(fdb.ref(db, P(path))); },
    now() { return Date.now() + offset; },
    onConnection(cb) { return fdb.onValue(fdb.ref(db, '.info/connected'), (s) => cb(!!s.val())); },
  };
} else {
  const KEY = 'mysteryLocalDB';
  const listeners = new Set();
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const parts = (p) => String(p).split('/').filter(Boolean);
  const getAt = (root, p) => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), root);
  const clean = (o) => {
    if (o && typeof o === 'object') {
      Object.keys(o).forEach((k) => { o[k] = clean(o[k]); if (o[k] === null || o[k] === undefined || (typeof o[k] === 'object' && Object.keys(o[k]).length === 0)) delete o[k]; });
    }
    return o;
  };
  const setAt = (root, p, v) => {
    const ks = parts(p);
    if (!ks.length) return v;
    let o = root;
    ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; });
    o[ks[ks.length - 1]] = v === undefined ? null : JSON.parse(JSON.stringify(v));
    return root;
  };
  const write = (root) => { clean(root); localStorage.setItem(KEY, JSON.stringify(root)); emit(); };
  const emit = () => { const root = read(); listeners.forEach((l) => l.cb(nullify(getAt(root, l.path)))); };
  const nullify = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });
  api = {
    listen(path, cb) { path = P(path); const l = { path, cb }; listeners.add(l); setTimeout(() => cb(nullify(getAt(read(), path))), 0); return () => listeners.delete(l); },
    async get(path) { return nullify(getAt(read(), P(path))); },
    async set(path, v) { write(setAt(read(), P(path), v)); },
    async update(path, obj) { let root = read(); Object.entries(obj).forEach(([k, v]) => { root = setAt(root, parts(P(path)).concat(parts(k)).join('/'), v); }); write(root); },
    async remove(path) { write(setAt(read(), P(path), null)); },
    now() { return Date.now(); },
    onConnection(cb) { cb(true); },
  };
}

export const db = api;
