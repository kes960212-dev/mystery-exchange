import { db, LOCAL_MODE } from './db.js';
import * as G from './game.js';
import { $, $$, esc, toast, fmtTime, localBanner, roomFromURL } from './ui.js';
import { hintsHTML, mathHintHTML, historyHTML } from './views.js';

localBanner(LOCAL_MODE);
const app = $('#app');
const params = new URLSearchParams(location.search);
let room = roomFromURL() || localStorage.getItem('mx_stu_room') || '';
let me = params.get('pid') || '';
let D = null, unsub = null;
let showHints = false, estDraft = '', phaseKey = '';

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

function render() {
  if (!D) return;
  if (!me || !D.players?.[me]) { if (document.activeElement?.id === 'nm') return; return nameScreen(); }
  const p = D.players[me];
  if (!p.joined) db.update(`rooms/${room}/players/${me}`, { joined: true, seen: db.now() });
  const key = `${st().phase}|${st().round}`;
  if (key !== phaseKey) { phaseKey = key; estDraft = ''; }
  if (document.activeElement?.id === 'est') return;   // 입력 중 보호

  const team = S().mode === 'team';
  const uid = G.unitOf(D, me);
  const unit = G.units(D).find((u) => u.id === uid);
  const phase = st().phase;
  const myPick = D.picks?.[RK()]?.[uid];
  let main = '';

  if (phase === 'lobby') {
    main = `<div class="info big">곧 시작합니다</div>
      ${team ? `<div class="info">${unit?.name}: ${esc(unit?.members.join(', ') || '')}</div>` : ''}
      <div class="info" style="text-align:left;line-height:1.8">🔎 <b>관찰</b> — 10라운드 동안 회사의 오름·내림을 살펴봅니다<br>🧩 <b>추리</b> — 초성 힌트와 수학 힌트로 규칙을 찾습니다<br>💰 <b>투자</b> — 라운드마다 회사 1곳을 골라 투자합니다</div>`;
  } else if (phase === 'hint') {
    main = `<div class="info big">🧩 초성 힌트를 해독합니다</div><p class="muted small" style="text-align:center">${team ? '모둠 친구와 함께' : '혼자서'} 각 회사의 규칙을 찾습니다. 몇 코인 변하는지는 선생님이 알려 주지 않습니다.</p>
      ${hintsHTML(!!st().decoded)}${S().math !== 'sheet' ? `<h3 style="margin-top:14px">🍎 사과농장 수학 힌트</h3>${mathHintHTML(S().math)}` : '<p class="muted small">🍎 사과농장 수학 문제는 학습지에 있습니다.</p>'}`;
  } else if (phase === 'choose') {
    const left = st().deadline ? (st().deadline - db.now()) / 1000 : null;
    main = `<div class="info"><b>${st().round}라운드</b> — ${team ? '모둠이 의논해서' : ''} 투자할 회사 <b>1곳</b>을 고릅니다.${team ? '<br><span class="muted small">모둠 안에서 누가 눌러도 모둠의 선택이 됩니다. 마감 전까지 바꿀 수 있습니다.</span>' : ''}
      ${left !== null ? `<div class="timer ${left <= 10 ? 'warn' : ''}" id="s-timer" style="font-size:2.4rem;margin-top:6px">${fmtTime(left)}</div>` : ''}</div>
      <div class="cgrid">${G.COMPANIES.map((c) => `<div class="cbox pick ${myPick?.company === c.id ? 'mine' : ''}" style="--cc:${c.color}" data-c="${c.id}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="cc">${c.cho}</span>${myPick?.company === c.id ? `<span class="who">✅ ${team ? esc(myPick.by || '') + ' 선택' : '선택함'}</span>` : ''}</div>`).join('')}</div>`;
  } else if (phase === 'reveal') {
    const r = st().round;
    const c = myPick ? G.companyOf(myPick.company) : null;
    const v = c ? G.changeOf(c.id, r) : null;
    const myEst = D.ests?.[RK()]?.[uid];
    main = `<div class="info big">${r}라운드 선생님 발표</div>
      ${c ? `<div class="panel" style="text-align:center"><div style="font-size:3rem">${c.emoji}</div><div style="font-weight:900;font-size:1.4rem">${team ? '우리 모둠이' : '내가'} 산 ${c.name}</div>
        <div class="dirbig d-${G.dir(v)}">${S().reveal === 'num' ? G.signed(v) + ' 코인' : G.DIR_LABEL[G.dir(v)]}</div></div>
        <div class="dealer"><h3>🧮 몇 코인 변했을까요?</h3><p class="muted small">힌트로 알아낸 변동 코인을 적습니다 (오르면 +, 내리면 −).</p>
          <div class="row"><input id="est" class="price-in" inputmode="numeric" placeholder="예: +3 또는 -2" value="${esc(estDraft || (myEst ?? ''))}" style="flex:1"><button class="btn primary big" id="est-ok">적기</button></div>
          ${myEst !== undefined && myEst !== null ? `<p style="text-align:center;margin-top:8px">✅ ${G.signed(Number(myEst))} 코인으로 적었습니다</p>` : ''}</div>`
        : `<div class="info">이번 라운드에는 회사를 고르지 않았습니다 (0코인)</div>`}
      <h3>지금까지의 기록</h3>${historyHTML(D, r, S().reveal === 'num', uid)}<p class="muted small">노란 칸 = ${team ? '우리 모둠이' : '내가'} 고른 회사</p>`;
  } else if (phase === 'final') {
    const rk = G.ranking(D);
    const mine = rk.find((x) => x.id === uid);
    let estSum = 0;
    for (let r = 1; r <= G.ROUNDS; r++) { const e = D.ests?.[G.rk(r)]?.[uid]; if (e !== undefined && e !== null) estSum += Number(e); }
    main = (st().step || 0) >= 1
      ? `<div class="info big">🏆 ${team ? unit?.name : '나'} ${mine?.rank}위 · ${mine?.total}코인</div>
        <div class="info">오른 코인 ${mine?.up} − 내린 코인 ${mine?.down} = <b>${mine?.total}</b> (만점 ${G.MAX_SCORE})<br><span class="muted small">우리가 적은 변동 코인 합계: ${estSum}</span></div>`
      : `<div class="info big">10라운드 끝! 변동 코인을 확인합니다</div>`;
    main += `<h3>전체 변동표</h3>${historyHTML(D, G.ROUNDS, true, uid)}<h3 style="margin-top:12px">초성 힌트 해독</h3>${hintsHTML(true)}`;
  }

  const canHint = ['choose', 'reveal'].includes(phase);
  app.innerHTML = `<div class="stu-page">
    <div class="stu-head"><div class="who">${esc(p.name)}${team && unit ? ` <span class="tag">${unit.name}</span>` : ''}</div>
      <div class="row">${st().round ? `<span class="tag red">${st().round}/${G.ROUNDS}R</span>` : ''}${canHint ? `<button class="btn ${showHints ? 'gold' : ''}" id="hint-btn">🧩 힌트</button>` : ''}</div></div>
    ${canHint && showHints ? `<div class="panel">${hintsHTML(!!st().decoded)}${S().math !== 'sheet' ? `<details style="margin-top:10px"><summary>🍎 사과농장 수학 힌트</summary>${mathHintHTML(S().math)}</details>` : ''}</div>` : ''}
    ${main}</div>`;
  bind(uid);
}

function bind(uid) {
  const hb = $('#hint-btn'); if (hb) hb.onclick = () => { showHints = !showHints; render(); };
  $$('.cbox.pick').forEach((b) => b.onclick = async () => {
    if (st().phase !== 'choose' || !open()) return toast('지금은 고를 수 없습니다');
    if (!uid) return toast('모둠이 정해지지 않았습니다');
    await db.set(`rooms/${room}/picks/${RK()}/${uid}`, { company: b.dataset.c, by: D.players[me].name, ts: db.now() });
  });
  const ei = $('#est'); if (ei) ei.oninput = () => { estDraft = ei.value; };
  const eo = $('#est-ok');
  if (eo) eo.onclick = async () => {
    const raw = ($('#est').value || '').replace(/\s/g, '').replace('−', '-');
    if (!/^[+-]?\d{1,3}$/.test(raw)) return toast('숫자로 적습니다 (예: +3, -2, 0)');
    estDraft = '';
    await db.set(`rooms/${room}/ests/${RK()}/${uid}`, Number(raw));
    document.activeElement?.blur(); render();
  };
}

setInterval(() => {
  if (!D || st().phase !== 'choose' || !st().deadline) return;
  const el = $('#s-timer'); const left = (st().deadline - db.now()) / 1000;
  if (el) { el.textContent = fmtTime(left); el.classList.toggle('warn', left <= 10); }
}, 500);

boot();
