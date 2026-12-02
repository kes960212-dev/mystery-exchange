
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg, ms = 2200) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

export function roomFromURL() {
  return (new URLSearchParams(location.search).get('room') || '').toUpperCase();
}

export function withParams(page, room) {
  const p = new URLSearchParams(location.search);
  const q = new URLSearchParams();
  if (room) q.set('room', room);
  if (p.get('local') === '1') q.set('local', '1');
  const s = q.toString();
  return page + (s ? '?' + s : '');
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function localBanner(LOCAL_MODE) {
  if (!LOCAL_MODE) return;
  const b = document.createElement('div');
  b.className = 'local-banner';
  b.textContent = '체험 모드 — Firebase 설정 전이라 이 컴퓨터의 탭끼리만 연결됩니다';
  document.body.prepend(b);
}

export function pinGate(PIN, key = 'mx_pin_ok') {
  return new Promise((resolve) => {
    if (sessionStorage.getItem(key) === PIN) return resolve();
    const wrap = document.createElement('div');
    wrap.className = 'pin-gate';
    wrap.innerHTML = `<div class="pin-box"><h2>교사 PIN</h2><input type="password" inputmode="numeric" maxlength="8" placeholder="PIN" autofocus><button class="btn primary">확인</button><p class="muted small"></p></div>`;
    document.body.appendChild(wrap);
    const inp = $('input', wrap), msg = $('p', wrap);
    const go = () => { if (inp.value === PIN) { sessionStorage.setItem(key, PIN); wrap.remove(); resolve(); } else { msg.textContent = 'PIN이 맞지 않습니다'; inp.value = ''; } };
    $('button', wrap).onclick = go;
    inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    setTimeout(() => inp.focus(), 50);
  });
}

// 학생 접속 주소 (같은 폴더의 student.html)
export function studentURL(room) {
  const base = location.origin + location.pathname.replace(/[^/]*$/, '');
  const local = new URLSearchParams(location.search).get('local') === '1' ? '&local=1' : '';
  return `${base}student.html?room=${encodeURIComponent(room)}${local}`;
}
export function qrSVG(text, cell = 6) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
