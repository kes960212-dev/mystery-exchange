import { db, LOCAL_MODE } from './db.js';
import * as G from './game.js';
import { $, $$, esc, toast, fmtTime, localBanner, roomFromURL } from './ui.js';
import { hintsHTML, mathHintHTML, historyHTML, chartSVG, answersHTML } from './views.js';

localBanner(LOCAL_MODE);
const app = $('#app');
const params = new URLSearchParams(location.search);
let room = roomFromURL() || localStorage.getItem('mx_stu_room') || '';
let me = params.get('pid') || '';
let D = null, unsub = null;
let showHints = false;

const idKey = () => 'mx_stu_' + room;
function loadId() { if (!me) me = sessionStorage.getItem(idKey()) || localStorage.getItem(idKey()) || ''; }
function saveId(id) { me = id; sessionStorage.setItem(idKey(), id); localStorage.setItem(idKey(), id); }

function boot() {
  if (unsub) { unsub(); unsub = null; }
  if (!room) return joinScreen();
  loadId();
  unsub = db.listen(`rooms/${room}`, (v) => {
    D = v;
    if (!v || !v.state) { localStorage.removeItem('mx_stu_room'); room = ''; return joinScreen('방을 찾을 수 없습니다'); }
    render();
  });
}

function joinScreen(msg = '') {
  app.innerHTML = `<div class="stu-page" style="padding-top:12vh;text-align:center">
    <h1 class="title-logo" style="font-size:2.5rem">미스터리 <span>거래소</span></h1>
    <p class="muted">선생님이 알려 준 방 코드를 입력합니다</p>
    <input id="code" maxlength="6" style="font-size:2rem;text-align:center;width:220px;text-transform:uppercase;letter-spacing:.2em" placeholder="코드">
    <div style="margin-top:14px"><button class="btn primary big" id="go">입장</button></div>
    <p style="color:#ff9aac">${esc(msg)}</p></div>`;
  const go = async () => {
    const c = $('#code').value.trim().toUpperCase(); if (!c) return;
    if (!(await db.get(`rooms/${c}/state`))) return toast('그 코드의 방이 없습니다');
    room = c; localStorage.setItem('mx_stu_room', room); boot();
  };
  $('#go').onclick = go; $('#code').onkeydown = (e) => { if (e.key === 'Enter') go(); };
}

function nameScreen(msg = '') {
  const lobby = st().phase === 'lobby';
  const team = S().mode === 'team';
  app.innerHTML = `<div class="stu-page" style="padding-top:8vh;text-align:center">
    <h1 class="title-logo" style="font-size:2.3rem">미스터리 <span>거래소</span></h1>
    <span class="tag gold">방 ${room}</span>
    <p style="font-size:1.2rem;margin-top:20px">${lobby ? `내 이름을 적${team ? '고 우리 모둠을 고릅' : '고 들어갑'}니다` : '게임이 이미 시작되었습니다. 처음에 적었던 이름을 그대로 적습니다'}</p>
    <input id="nm" maxlength="10" placeholder="이름" style="font-size:1.8rem;text-align:center;width:260px" autocomplete="off">
    ${team && lobby ? `<div class="teamgrid" style="margin-top:16px">${Array.from({ length: S().teams }, (_, i) => `<button class="btn" data-team="t${i + 1}">${i + 1}모둠</button>`).join('')}</div>` : '<div style="margin-top:14px"><button class="btn primary big" id="join">들어가기</button></div>'}
    <p style="color:#ff9aac">${esc(msg)}</p>
    <button class="btn ghost" id="leave">다른 방 코드 입력</button></div>`;
  const go = async (teamId) => {
    const nm = $('#nm').value.trim().replace(/\s+/g, ' ');
    if (!nm) return toast('이름을 먼저 적습니다');
    const players = D.players || {};
    const found = Object.entries(players).find(([, p]) => p.name === nm);
    if (found) {
      if (!confirm(`'${nm}' 이름이 이미 있습니다. 본인이 맞나요?`)) return;
      saveId(found[0]); await db.update(`rooms/${room}/players/${me}`, { joined: true, seen: db.now() }); return;
    }
    if (st().phase !== 'lobby') return nameScreen('그 이름은 없습니다. 처음에 적은 이름을 확인합니다');
    if (Object.keys(players).length >= (S().studentCount || 40)) return nameScreen('인원이 다 찼습니다. 선생님께 말씀드립니다');
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const no = Math.max(0, ...Object.values(players).map((p) => p.no || 0)) + 1;
    saveId(id);
    await db.set(`rooms/${room}/players/${id}`, { no, name: nm, team: teamId || null, joined: true, seen: db.now() });
  };
  $$('[data-team]').forEach((b) => b.onclick = () => go(b.dataset.team));
  const j = $('#join'); if (j) j.onclick = () => go(null);
  $('#nm').onkeydown = (e) => { if (e.key === 'Enter' && j) go(null); };
  setTimeout(() => $('#nm')?.focus(), 50);
  $('#leave').onclick = () => { localStorage.removeItem('mx_stu_room'); room = ''; boot(); };
}

const st = () => D.state || {};
const S = () => D.settings || {};
const RK = () => G.rk(st().round);
const open = () => !st().deadline || db.now() <= st().deadline;

function myCoinHTML(uid, upTo, label) {
  const sc = G.scoreOf(D, uid, upTo);
  return `<div class="panel"><h3>🔐 ${label} 코인 <span class="muted small">(${S().mode === 'team' ? '우리 모둠만' : '나만'} 볼 수 있습니다)</span></h3>
    <div class="mycoin"><div>처음 코인<b>${sc.start}</b></div><div>변동<b class="d-${G.dir(sc.total)}">${G.signed(sc.total)}</b></div><div>지금 코인<b style="color:var(--gold)">${sc.coins}</b></div></div></div>`;
}

function buyHTML(uid) {
  const r = st().round, h = G.holdingsAt(D, uid, r);
  const coins = G.scoreOf(D, uid, r - 1).coins, cost = G.costOf(D, h, r), ok = open();
  const cards = G.COMPANIES.map((c) => {
    const q = h[c.id] || 0, price = G.priceAt(D, c.id, r - 1), max = G.maxShares(D, uid, r, c.id);
    return `<div class="cbox buyc ${q ? 'mine' : ''}" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="price">1주 <b>${price}</b>코인</span>
      <div class="mini"><button class="btn" data-c="${c.id}" data-q="${q - 1}" ${q <= 0 || !ok ? 'disabled' : ''}>−</button><b>${q}주</b><button class="btn" data-c="${c.id}" data-q="${q + 1}" ${q >= max || !ok ? 'disabled' : ''}>+</button></div>
      <button class="btn ghost small" data-c="${c.id}" data-q="${max}" ${!ok || q >= max ? 'disabled' : ''}>최대 ${max}주</button></div>`;
  }).join('');
  const lines = Object.entries(h).map(([c, q]) => `${G.companyOf(c).emoji} ${q}주 × ${G.priceAt(D, c, r - 1)}`).join(' + ');
  return `<div class="cgrid">${cards}</div>
    <div class="panel buy"><div class="buyline">${lines ? `${lines} = <b>${cost}코인</b> 사용` : '아직 산 주식이 없습니다'}</div>
      <div class="mycoin" style="margin-top:6px"><div>가진 코인<b>${coins}</b></div><div>쓴 코인<b>${cost}</b></div><div>남는 코인<b style="color:var(--gold)">${coins - cost}</b></div></div></div>`;
}

function secretHTML(uid, team) {
  const sec = G.secretOf(D, uid), r = st().round;
  if (sec && sec.round !== r) return `<div class="secret"><h3>🔒 시크릿</h3>${sec.round}라운드에 <b>${G.companyOf(sec.company)?.name}</b>에 썼습니다. (한 번만 쓸 수 있습니다)</div>`;
  const canUse = open();
  return `<div class="secret"><h3>🔒 시크릿 <span class="muted small">${team ? '모둠마다' : '한 사람마다'} 10라운드 동안 딱 1번</span></h3>
    <div class="small">시크릿을 건 회사는 이번 라운드 발표 때 주가 변동이 다른 ${team ? '모둠' : '친구'}에게 보이지 않습니다.</div>
    ${sec ? `<p>✅ 이번 라운드 <b>${G.companyOf(sec.company)?.name}</b>에 시크릿을 걸었습니다${sec.by && team ? ` (${esc(sec.by)})` : ''}.</p>` : ''}
    <div class="opts">${G.COMPANIES.map((c) => `<button class="btn ${sec?.company === c.id ? 'on' : ''}" data-sec="${c.id}" ${canUse ? '' : 'disabled'}>${c.emoji} ${c.name}</button>`).join('')}</div>
    ${sec ? `<div class="ctrl" style="margin-top:8px"><button class="btn ghost" id="sec-cancel" ${canUse ? '' : 'disabled'}>시크릿 취소</button></div>` : ''}</div>`;
}

function render() {
  if (!D) return;
  if (!me || !D.players?.[me]) { if (document.activeElement?.id === 'nm') return; return nameScreen(); }
  const p = D.players[me];
  if (!p.joined) db.update(`rooms/${room}/players/${me}`, { joined: true, seen: db.now() });

  const team = S().mode === 'team';
  const uid = G.unitOf(D, me);
  const unit = G.units(D).find((u) => u.id === uid);
  const phase = st().phase;
  const myPick = D.picks?.[RK()]?.[uid];
  const nums = true;
  const who = team ? '우리 모둠이' : '내가';
  let main = '';

  if (phase === 'lobby') {
    main = `<div class="info big">곧 시작합니다</div>
      ${team ? `<div class="info">${unit?.name}: ${esc(unit?.members.join(', ') || '')}</div>` : ''}
      ${myCoinHTML(uid, 0, team ? '우리 모둠' : '내')}
      <div class="info" style="text-align:left;line-height:1.8">🔎 <b>관찰</b> — 10라운드 동안 회사의 주가 그래프를 살펴봅니다<br>🧩 <b>추리</b> — 초성 힌트와 수학 힌트로 규칙을 찾습니다<br>💰 <b>투자</b> — 라운드마다 가진 코인 안에서 여러 회사 주식을 원하는 만큼(1주, 2주 …) 삽니다. 모든 회사는 1주 ${G.START_PRICE}코인에서 시작합니다<br>🔒 <b>시크릿</b> — 한 번, 그 라운드 발표 때 회사 1곳의 변동을 다른 ${team ? '모둠' : '친구'}에게 가립니다</div>`;
  } else if (phase === 'hint') {
    main = `<div class="info big">🧩 초성 힌트를 해독합니다</div><p class="muted small" style="text-align:center">${team ? '모둠 친구와 함께' : '혼자서'} 각 회사의 규칙을 찾습니다. <span class="tag">${G.ver(D).label}</span></p>
      ${hintsHTML(D, !!st().decoded)}${S().math !== 'sheet' ? `<h3 style="margin-top:14px">🍎 사과농장 수학 힌트</h3>${mathHintHTML(S().math, S().version)}` : '<p class="muted small">🍎 사과농장 수학 문제는 활동지에 있습니다.</p>'}`;
  } else if (phase === 'choose') {
    const left = st().deadline ? (st().deadline - db.now()) / 1000 : null;
    main = `<div class="info"><b>${st().round}라운드</b> — ${team ? '모둠이 의논해서' : ''} 가진 코인 안에서 <b>여러 회사</b>의 주식을 원하는 만큼 삽니다.${team ? '<br><span class="muted small">모둠 안에서 누가 눌러도 모둠의 주문이 됩니다. 마감 전까지 바꿀 수 있습니다.</span>' : ''}
      ${left !== null ? `<div class="timer ${left <= 10 ? 'warn' : ''}" id="s-timer" style="font-size:2.4rem;margin-top:6px">${fmtTime(left)}</div>` : ''}</div>
      ${buyHTML(uid)}
      ${secretHTML(uid, team)}
      ${st().round > 1 ? `<h3>지금까지의 주가</h3>${chartSVG(D, uid, st().round - 1, nums)}` : ''}
      ${myCoinHTML(uid, st().round - 1, team ? '우리 모둠' : '내')}`;
  } else if (phase === 'reveal') {
    const r = st().round;
    const h = G.holdingsAt(D, uid, r);
    const sum = Object.entries(h).reduce((a, [c, q]) => a + G.changeOf(D, c, r) * q, 0);
    main = `<div class="info big">${r}라운드 결과</div>
      ${G.totalShares(h) ? `<div class="panel"><h3 style="text-align:center">${who} 산 주식</h3>
        <table class="t"><tr><th class="l">회사</th><th>주식 수</th><th>1주 주가</th><th>번 코인</th></tr>
        ${Object.entries(h).map(([cid, q]) => { const c = G.companyOf(cid), v = G.changeOf(D, cid, r); return `<tr><td class="l">${c.emoji} ${c.name}</td><td>${q}주</td><td>${G.priceAt(D, cid, r - 1)} → <b>${G.priceAt(D, cid, r)}</b> <span class="d-${G.dir(v)}">(${G.signed(v)})</span></td><td class="d-${G.dir(q * v)}"><b>${G.signed(q * v)}</b></td></tr>`; }).join('')}</table>
        <div class="dirbig d-${G.dir(sum)}" style="text-align:center">합계 ${G.signed(sum)} 코인</div><div class="muted small" style="text-align:center">산 주식은 바뀐 주가로 자동으로 팝니다 · 이 결과는 ${team ? '우리 모둠만' : '나만'} 봅니다</div></div>`
        : `<div class="info">이번 라운드에는 회사를 고르지 않았습니다 (0코인)</div>`}
      ${myCoinHTML(uid, r, team ? '우리 모둠' : '내')}
      <h3>주가 그래프</h3>${chartSVG(D, uid, r, nums)}
      <h3>지금까지의 기록</h3>${historyHTML(D, r, nums, uid, uid)}<p class="muted small">노란 칸 = ${who} 고른 회사 · 🔒 = 다른 ${team ? '모둠' : '친구'}의 시크릿</p>`;
  } else if (phase === 'final') {
    const rk = G.ranking(D);
    const mine = rk.find((x) => x.id === uid);
    main = (st().step || 0) >= 1
      ? `<div class="info big">🏆 ${team ? unit?.name : '나'} ${mine?.rank}위 · ${mine?.coins}코인</div>
        <div class="info">처음 ${mine?.start} + 번 코인 ${mine?.up} − 잃은 코인 ${mine?.down} = <b>${mine?.coins}</b></div>`
      : `<div class="info big">10라운드 끝! 시크릿까지 모두 공개합니다</div>${myCoinHTML(uid, G.ROUNDS, team ? '우리 모둠' : '내')}`;
    if ((st().step || 0) >= 2) main = `<div class="info big">🧩 초성 정답 맞추어 보기 · ${Math.min(st().ans || 0, 6)} / 6</div><p class="muted small" style="text-align:center">활동지에 적은 해독 문장과 맞추어 봅니다</p>${answersHTML(D, st().ans || 0)}` + main.replace('info big', 'info');
    main += `<h3>주가 그래프</h3>${chartSVG(D, uid, G.ROUNDS, true)}<h3>전체 변동표</h3>${historyHTML(D, G.ROUNDS, true, uid, uid)}`;
  }

  const canHint = ['choose', 'reveal'].includes(phase);
  app.innerHTML = `<div class="stu-page">
    <div class="stu-head"><div class="who">${esc(p.name)}${team && unit ? ` <span class="tag">${unit.name}</span>` : ''}</div>
      <div class="row">${st().round ? `<span class="tag red">${st().round}/${G.ROUNDS}R</span>` : ''}${canHint ? `<button class="btn ${showHints ? 'gold' : ''}" id="hint-btn">🧩 힌트</button>` : ''}</div></div>
    ${canHint && showHints ? `<div class="panel">${hintsHTML(D, !!st().decoded)}${S().math !== 'sheet' ? `<details style="margin-top:10px"><summary>🍎 사과농장 수학 힌트</summary>${mathHintHTML(S().math, S().version)}</details>` : ''}</div>` : ''}
    ${main}</div>`;
  bind(uid);
}

function bind(uid) {
  const hb = $('#hint-btn'); if (hb) hb.onclick = () => { showHints = !showHints; render(); };
  $$('[data-q]').forEach((b) => b.onclick = async () => {
    if (st().phase !== 'choose' || !open()) return toast('지금은 살 수 없습니다');
    if (!uid) return toast('모둠이 정해지지 않았습니다');
    const cid = b.dataset.c, max = G.maxShares(D, uid, st().round, cid);
    const qty = Math.max(0, Math.min(max, Number(b.dataset.q)));
    if (Number(b.dataset.q) > max) return toast('코인이 모자랍니다');
    await db.update(`rooms/${room}/picks/${RK()}/${uid}`, { ['h/' + cid]: qty || null, by: D.players[me].name, ts: db.now() });
  });
  $$('[data-sec]').forEach((b) => b.onclick = async () => {
    if (st().phase !== 'choose' || !open()) return toast('지금은 시크릿을 쓸 수 없습니다');
    const sec = G.secretOf(D, uid);
    if (sec && sec.round !== st().round) return toast('시크릿은 이미 썼습니다');
    const c = G.companyOf(b.dataset.sec);
    if (!sec && !confirm(`이번 라운드 ${c.name}에 시크릿을 걸까요? 10라운드 동안 한 번만 쓸 수 있습니다.`)) return;
    await db.set(`rooms/${room}/secrets/${uid}`, { round: st().round, company: c.id, by: D.players[me].name });
  });
  const sc = $('#sec-cancel');
  if (sc) sc.onclick = async () => {
    if (st().phase !== 'choose' || !open()) return;
    await db.remove(`rooms/${room}/secrets/${uid}`);
  };
}

setInterval(() => {
  if (!D || st().phase !== 'choose' || !st().deadline) return;
  const el = $('#s-timer'); const left = (st().deadline - db.now()) / 1000;
  if (el) { el.textContent = fmtTime(left); el.classList.toggle('warn', left <= 10); }
}, 500);

boot();
