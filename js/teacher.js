import { db, LOCAL_MODE } from './db.js';
import { TEACHER_PIN } from './firebase-config.js';
import * as G from './game.js';
import { $, $$, esc, toast, withParams, fmtTime, localBanner, pinGate, roomFromURL, studentURL, qrSVG } from './ui.js';
import { PHASES, historyHTML, chartSVG, mathOf } from './views.js';

localBanner(LOCAL_MODE);
await pinGate(TEACHER_PIN);

const app = $('#app');
let room = roomFromURL() || localStorage.getItem('mx_teacher_room') || '';
let D = null, unsub = null, lastKey = '', busy = false;

app.innerHTML = `<div class="wrap">
  <div class="row" style="margin-bottom:14px">
    <h1 class="title-logo grow" style="margin:0">미스터리 <span>거래소</span> · 교사</h1>
    <span id="roomtag" class="tag gold"></span>
    <a class="btn" id="open-board" target="_blank">🖥️ 진행용 대시보드</a>
    <a class="btn" id="open-sheet" target="_blank">🖨️ 활동지</a>
    <button class="btn ghost" id="change-room">방 바꾸기</button>
  </div>
  <p class="muted small">⚠️ 이 화면에는 변동 코인 정답이 보입니다. TV에는 진행용 대시보드만 띄웁니다.</p>
  <div id="room-panel"></div><div id="main"></div></div>`;

$('#change-room').onclick = () => { room = ''; localStorage.removeItem('mx_teacher_room'); if (unsub) unsub(); D = null; lastKey = ''; boot(); };

const S = () => D?.settings || {};
const ST = () => D?.state || { phase: 'lobby', round: 0 };
const R = () => G.rk(ST().round);

function boot() {
  $('#roomtag').textContent = room ? `방 코드 ${room}` : '';
  $('#open-board').style.display = room ? '' : 'none';
  if (room) $('#open-board').href = withParams('board.html', room);
  $('#open-sheet').style.display = room ? '' : 'none';
  if (!room) {
    $('#main').innerHTML = '';
    $('#room-panel').innerHTML = `
      <div class="panel"><h2>방 만들기</h2>
        <div class="grid2">
          <label class="f">학생 수<input type="number" id="c-n" min="2" max="40" value="23"></label>
          <label class="f">진행 방식<select id="c-mode"><option value="team" selected>모둠전 (추천)</option><option value="solo">개인전</option></select></label>
          <label class="f">모둠 수<input type="number" id="c-teams" min="2" max="8" value="${G.teamsFor(23)}"></label>
          <label class="f">난이도 (힌트 버전)<select id="c-ver">${Object.entries(G.VERSIONS).map(([k, v]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${v.label} — ${v.desc}</option>`).join('')}</select></label>
          <label class="f">처음 코인<input type="number" id="c-start" min="10" max="200" step="5" value="50"></label>
          <label class="f">사과농장 수학 힌트<select id="c-math"><option value="4">4학년 문제</option><option value="5">5학년 문제</option><option value="6" selected>6학년 문제</option><option value="sheet">학습지 문제 사용 (앱에 안 보임)</option></select></label>
          <label class="f">회사 고르기 시간(초, 0=무제한)<input type="number" id="c-sec" min="0" max="600" step="10" value="60"></label>
        </div>
        <p class="muted small" id="c-note"></p>
        <div class="row" style="margin-top:12px"><button class="btn primary big" id="new-room">방 만들기</button><a class="btn" id="sheet-link" target="_blank">🖨️ 활동지 열기</a></div>
      </div>
      <div class="panel"><h2>만든 방 다시 열기</h2><div class="row">
        <input id="code-in" placeholder="방 코드" maxlength="6" style="width:140px;text-transform:uppercase"><button class="btn" id="open-room">열기</button></div></div>`;
    const note = () => {
      const n = Number($('#c-n').value) || 23, t = Number($('#c-teams').value) || 2;
      $('#c-note').textContent = $('#c-mode').value === 'team' ? `모둠 ${t}개 · 모둠마다 약 ${(n / t).toFixed(1)}명 · 모둠 안에서 한 명이 골라도 모둠 전체의 선택이 됩니다.` : `학생 ${n}명이 각자 회사를 고릅니다.`;
      $('#c-teams').disabled = $('#c-mode').value !== 'team';
    };
    $('#c-n').oninput = () => { $('#c-teams').value = G.teamsFor(Number($('#c-n').value) || 23); note(); };
    const sl = () => { $('#sheet-link').href = `sheet.html?v=${$('#c-ver').value}&g=${$('#c-math').value}&m=${$('#c-mode').value}&s=${$('#c-start').value}`; };
    $('#c-teams').oninput = note; $('#c-mode').onchange = () => { note(); sl(); }; note();
    ['#c-ver', '#c-math', '#c-start'].forEach((q) => { $(q).oninput = sl; $(q).onchange = sl; }); sl();
    $('#new-room').onclick = () => guard(createRoom);
    $('#open-room').onclick = async () => {
      const c = $('#code-in').value.trim().toUpperCase(); if (!c) return;
      if (!(await db.get(`rooms/${c}/state`))) return toast('그 코드의 방이 없습니다');
      room = c; localStorage.setItem('mx_teacher_room', room); boot();
    };
    return;
  }
  $('#room-panel').innerHTML = '';
  unsub = db.listen(`rooms/${room}`, (v) => { D = v; render(); });
}

async function createRoom() {
  const settings = {
    studentCount: Math.max(2, Math.min(40, Number($('#c-n').value) || 23)),
    mode: $('#c-mode').value,
    teams: Math.max(2, Math.min(8, Number($('#c-teams').value) || 2)),
    reveal: 'num',
    version: $('#c-ver').value,
    startCoins: Math.max(10, Math.min(200, Number($('#c-start').value) || 50)),
    math: $('#c-math').value,
    chooseSeconds: Math.max(0, Number($('#c-sec').value) || 0),
  };
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  for (let t = 0; t < 10; t++) {
    code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    if (!(await db.get(`rooms/${code}/state`))) break;
  }
  await db.set(`rooms/${code}`, { meta: { createdAt: db.now() }, settings, state: { phase: 'lobby', round: 0 } });
  room = code; localStorage.setItem('mx_teacher_room', room); boot();
}

async function guard(fn) {
  if (busy) return; busy = true;
  try { await fn(); } catch (e) { console.error(e); toast('오류: ' + e.message); } finally { busy = false; }
}

function render() {
  if (!D) { $('#main').innerHTML = '<div class="panel">방을 불러오는 중입니다…</div>'; return; }
  const st = ST();
  const s0 = S();
  $('#open-sheet').href = `sheet.html?v=${s0.version || 'easy'}&g=${s0.math || '6'}&m=${s0.mode || 'team'}&s=${s0.startCoins ?? 50}`;
  const key = `${st.phase}|${st.round}|${st.step || 0}|${st.decoded ? 1 : 0}|${st.ans || 0}`;
  if (key !== lastKey) { lastKey = key; renderStructure(); }
  renderLive();
}

function renderStructure() {
  const st = ST(), s = S(), m = $('#main');
  const rt = st.round ? `<span class="tag red">${st.round} / ${G.ROUNDS} 라운드</span>` : '';
  let ctrl = '';
  if (st.phase === 'lobby') {
    const url = studentURL(room);
    ctrl = `<div class="row" style="gap:28px;align-items:center">
        <div class="qr" style="width:230px;height:230px">${qrSVG(url)}</div>
        <div class="grow"><div class="muted">학생 접속 코드</div><div class="code" style="font-size:5.5rem">${room}</div>
          <div class="small" style="word-break:break-all"><a href="${esc(url)}" target="_blank">${esc(url)}</a></div>
          <p>QR을 찍고 <b>자기 이름</b>을 적은 뒤${s.mode === 'team' ? ' <b>자기 모둠</b>을 고릅니다' : ' 들어옵니다'}. <b id="jcount"></b></p></div></div>
      <div id="jnames" style="margin:12px 0"></div>
      <div class="ctrl"><button class="btn primary big" id="go-hint">게임 시작 · 초성 힌트 공개</button></div>`;
  } else if (st.phase === 'hint') {
    ctrl = `<p>대시보드에 초성 힌트${s.math !== 'sheet' ? `와 사과농장 수학 문제(${s.math === 'app' ? 4 : s.math}학년)가` : '가'} 나옵니다. ${s.mode === 'team' ? '모둠별로' : '각자'} 해독할 시간을 줍니다.${s.math !== 'sheet' ? ` <span class="muted small">(수학 문제 정답: ${mathOf(s.version).answer})</span>` : ''}</p>
      <div class="ctrl"><button class="btn primary big" id="start-round">1라운드 · 회사 고르기</button></div>`;
  } else if (st.phase === 'choose') {
    ctrl = `<div class="row">${rt}<b class="grow" id="cnt"></b><span class="timer" id="t-timer" style="font-size:2.2rem"></span></div>
      <p class="muted small">시간이 끝나면 자동으로 마감되고 결과가 발표됩니다. 고르지 않은 ${s.mode === 'team' ? '모둠' : '학생'}은 이번 라운드 0코인입니다.</p>
      <div class="ctrl">${st.deadline ? '<button class="btn" id="add-time">+30초</button>' : ''}<button class="btn gold big" id="reveal">마감 · 선생님 발표</button></div>`;
  } else if (st.phase === 'reveal') {
    const last = st.round >= G.ROUNDS;
    const hid = Object.entries(D.secrets || {}).filter(([, x]) => x.round === st.round).map(([uid, x]) => `${esc(G.units(D).find((u) => u.id === uid)?.name || '')} → ${G.companyOf(x.company)?.name}`).join(', ');
    ctrl = `<p>${rt} 대시보드에 회사별 변동 코인·새 주가와 주가 그래프가 발표되었습니다.${hid ? `<br>🔒 이번 라운드 시크릿: ${hid}` : ''}</p>
      <div class="ctrl">${last ? '<button class="btn primary big" id="final">🏆 10라운드 끝 · 결과 확인</button>' : `<button class="btn primary big" id="start-round">${st.round + 1}라운드 · 회사 고르기</button>`}</div>`;
  } else if (st.phase === 'final') {
    const sp = st.step || 0, an = st.ans || 0;
    ctrl = `<h2>🏆 결과 확인</h2><div class="ctrl" style="margin-bottom:10px">${sp === 0 ? '<button class="btn gold big" id="step">▶ 순위 발표</button>'
      : sp === 1 ? '<button class="btn ghost" id="step-back">◀ 변동표 화면으로</button><button class="btn gold big" id="go-ans">▶ 초성 정답 맞추어 보기</button>'
      : `<button class="btn ghost" id="ans-back">◀ 순위 화면으로</button>${an < 6 ? `<button class="btn gold big" id="ans-next">▶ 다음 정답 (${an + 1} / 6 ${G.COMPANIES[an].emoji} ${G.COMPANIES[an].name})</button><button class="btn" id="ans-all">한꺼번에 모두 공개</button>` : '<span class="tag gold">6개 정답을 모두 공개했습니다</span>'}`}</div>`;
  }
  const decodeBtn = ['hint', 'choose', 'reveal'].includes(st.phase) ? `<button class="btn ${st.decoded ? 'gold' : 'ghost'}" id="decode">${st.decoded ? '해독문 숨기기' : '초성 해독문 대시보드에 공개'}</button>` : '';
  const bar = `<div class="phase-bar">${PHASES.map(([k, l]) => `<span class="tag ${k === st.phase ? 'now' : ''}">${l}</span>`).join('')}</div>`;
  m.innerHTML = bar + `<div class="panel">${ctrl}${decodeBtn ? `<div class="ctrl" style="margin-top:10px">${decodeBtn}</div>` : ''}</div>
    <div class="panel"><h2>${s.mode === 'team' ? '모둠' : '학생'}별 선택과 점수 (교사만)</h2><div id="live" style="overflow:auto"></div></div>
    <div class="panel"><h2>교사용 정답표 <span class="tag">${G.ver(D).label}</span></h2>${historyHTML(D, G.ROUNDS, true, null, '*')}${chartSVG(D, '*', G.ROUNDS, true)}<p class="muted small">시작 주가 1주 ${G.START_PRICE}코인 · 처음 ${s.startCoins ?? 50}코인 · 번 코인 = 주식 수 × 주가 변동</p></div>
    <div class="panel"><div class="ctrl"><button class="btn ghost" id="reset-game">처음부터 다시 (학생 유지)</button><span class="muted small">선택·점수가 모두 지워집니다.</span></div></div>`;
  bind();
}

function bind() {
  const on = (id, fn) => { const el = $('#' + id); if (el) el.onclick = () => guard(fn); };
  on('go-hint', async () => {
    const k = Object.keys(D.players || {}).length;
    if (k < 1) return toast('학생이 들어와야 시작할 수 있습니다');
    if (k < S().studentCount && !confirm(`${S().studentCount}명 중 ${k}명이 들어왔습니다. 이대로 시작할까요?`)) return;
    await db.update(`rooms/${room}/state`, { phase: 'hint', round: 0 });
  });
  on('start-round', async () => {
    const r = (ST().round || 0) + 1;
    await db.update(`rooms/${room}/state`, { phase: 'choose', round: r, deadline: S().chooseSeconds ? db.now() + S().chooseSeconds * 1000 : null });
  });
  on('add-time', () => db.update(`rooms/${room}/state`, { deadline: Math.max(db.now(), ST().deadline || 0) + 30000 }));
  on('reveal', reveal);
  on('final', () => db.update(`rooms/${room}/state`, { phase: 'final', step: 0, deadline: null }));
  on('step', () => db.update(`rooms/${room}/state`, { step: 1 }));
  on('step-back', () => db.update(`rooms/${room}/state`, { step: 0 }));
  on('go-ans', () => db.update(`rooms/${room}/state`, { step: 2, ans: 0 }));
  on('ans-back', () => db.update(`rooms/${room}/state`, { step: 1 }));
  on('ans-next', () => db.update(`rooms/${room}/state`, { ans: Math.min(6, (ST().ans || 0) + 1) }));
  on('ans-all', () => db.update(`rooms/${room}/state`, { ans: 6 }));
  on('decode', () => db.update(`rooms/${room}/state`, { decoded: !ST().decoded }));
  on('reset-game', async () => { if (confirm('처음부터 다시 할까요? 선택·점수가 모두 지워집니다.')) await db.update(`rooms/${room}`, { picks: null, ests: null, secrets: null, state: { phase: 'lobby', round: 0 } }); });
}

async function reveal() {
  if (ST().phase !== 'choose') return;
  await db.update(`rooms/${room}/state`, { phase: 'reveal', deadline: null });
}

function renderLive() {
  const st = ST(), s = S();
  const players = D.players || {};
  const ids = Object.keys(players).sort((a, b) => (players[a].no || 0) - (players[b].no || 0));
  const us = G.units(D);
  const jn = $('#jnames');
  if (jn) {
    const chip = (id) => `<span class="jn"><i class="dot ${players[id].joined ? 'on' : ''}"></i>${esc(players[id].name)}<button data-kick="${id}" title="내보내기">✕</button></span>`;
    jn.innerHTML = s.mode === 'team'
      ? us.map((u) => `<div class="row" style="margin-bottom:6px"><b style="width:70px">${u.name}</b><div class="joined-names">${ids.filter((id) => players[id].team === u.id).map(chip).join('') || '<span class="muted small">아직 없음</span>'}</div></div>`).join('')
      : `<div class="joined-names">${ids.map(chip).join('') || '<span class="muted">아직 들어온 학생이 없습니다</span>'}</div>`;
    $$('[data-kick]', jn).forEach((b) => b.onclick = () => { if (confirm(`${players[b.dataset.kick].name} 학생을 내보낼까요?`)) db.remove(`rooms/${room}/players/${b.dataset.kick}`); });
    const jc = $('#jcount'); if (jc) jc.textContent = `지금 ${ids.length} / ${s.studentCount}명`;
  }
  const picks = D.picks?.[R()] || {};
  const cnt = $('#cnt'); if (cnt) cnt.textContent = `주식을 산 ${s.mode === 'team' ? '모둠' : '사람'} ${us.filter((u) => G.totalShares(G.holdingsOf(picks[u.id])) > 0).length} / ${us.length}${s.mode === 'team' ? '모둠' : '명'}`;
  const live = $('#live'); if (!live) return;
  const upTo = st.phase === 'final' ? G.ROUNDS : Math.max(0, (st.phase === 'reveal' ? st.round : st.round - 1));
  live.innerHTML = `<table class="t"><tr><th class="l">${s.mode === 'team' ? '모둠' : '이름'}</th>${Array.from({ length: G.ROUNDS }, (_, i) => `<th>${i + 1}R</th>`).join('')}<th>시크릿</th><th>변동</th><th>코인</th></tr>
    ${us.map((u) => {
      const sc = G.scoreOf(D, u.id, upTo);
      const sec = G.secretOf(D, u.id);
      const cells = Array.from({ length: G.ROUNDS }, (_, i) => {
        const p = D.picks?.[G.rk(i + 1)]?.[u.id];
        const h = G.holdingsOf(p);
        if (!G.totalShares(h)) return '<td class="muted">·</td>';
        const v = Object.entries(h).reduce((a, [c, q]) => a + G.changeOf(D, c, i + 1) * q, 0);
        const shown = i + 1 < st.round || st.phase !== 'choose';
        return `<td title="${esc(p.by || '')}" class="small">${Object.entries(h).map(([c, q]) => `${G.companyOf(c).emoji}${q}`).join(' ')}<br><span class="d-${G.dir(v)}">${shown ? G.signed(v) : ''}</span></td>`;
      }).join('');
      return `<tr><td class="l"><b>${esc(u.name)}</b>${s.mode === 'team' ? `<br><span class="muted small">${esc(u.members.join(', '))}</span>` : ''}</td>${cells}<td>${sec ? `${sec.round}R ${G.companyOf(sec.company)?.emoji}` : '-'}</td><td class="d-${G.dir(sc.total)}">${G.signed(sc.total)}</td><td><b>${sc.coins}</b></td></tr>`;
    }).join('')}</table><p class="muted small">코인 = 처음 코인 + (산 주식 수 × 주가 변동)의 합 (${upTo}라운드까지). 학생은 자기 ${s.mode === 'team' ? '모둠' : ''} 코인만 봅니다.</p>`;
}

setInterval(() => {
  const st = ST(); const el = $('#t-timer');
  if (st.phase === 'choose' && st.deadline) {
    const left = (st.deadline - db.now()) / 1000;
    if (el) { el.textContent = fmtTime(left); el.classList.toggle('warn', left <= 10); }
    if (left <= 0) guard(reveal);
  } else if (el) { el.textContent = st.phase === 'choose' ? '시간 제한 없음' : ''; el.style.fontSize = '1.2rem'; }
}, 500);

boot();
