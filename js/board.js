import { db, LOCAL_MODE } from './db.js';
import * as G from './game.js';
import { $, esc, fmtTime, localBanner, roomFromURL, toast, studentURL, qrSVG } from './ui.js';
import { hintsHTML, mathHintHTML, historyHTML } from './views.js';

localBanner(LOCAL_MODE);
const app = $('#app');
let room = roomFromURL() || localStorage.getItem('mx_teacher_room') || '';
let D = null;

function ask() {
  app.innerHTML = `<div class="home"><h1 class="title-logo">미스터리 <span>거래소</span></h1>
    <div class="row"><input id="code" maxlength="6" placeholder="방 코드" style="font-size:1.6rem;width:200px;text-align:center;text-transform:uppercase"><button class="btn primary big" id="go">열기</button></div></div>`;
  $('#go').onclick = () => { room = $('#code').value.trim().toUpperCase(); if (room) start(); };
}
function start() { db.listen(`rooms/${room}`, (v) => { D = v; if (!v) { toast('방을 찾을 수 없습니다'); return ask(); } render(); }); }

const st = () => D.state || {};
const S = () => D.settings || {};
const RK = () => G.rk(st().round);

function render() {
  if (!D) return;
  const phase = st().phase, r = st().round, s = S();
  const players = D.players || {};
  const ids = Object.keys(players);
  const us = G.units(D);
  const head = `<div class="bhead"><h1 class="title-logo">미스터리 <span>거래소</span></h1>
    <div class="row"><span class="tag gold">방 ${room}</span>${r ? `<span class="bround">ROUND ${r} <span class="muted">/ ${G.ROUNDS}</span></span>` : ''}</div></div>`;
  const big = (t) => `<div class="big-msg" style="font-size:clamp(1.5rem,3.2vw,2.8rem)">${t}</div>`;
  let body = '';
  if (phase === 'lobby') {
    const url = studentURL(room);
    const names = s.mode === 'team'
      ? us.map((u) => `<span class="jn">${u.name} ${u.members.length}명</span>`).join('')
      : ids.sort((a, b) => (players[a].no || 0) - (players[b].no || 0)).map((id) => `<span class="jn">${esc(players[id].name)}</span>`).join('');
    body = `<div class="join-box">
        <div class="qr" style="width:min(26vw,34vh);height:min(26vw,34vh)">${qrSVG(url)}</div>
        <div><div class="muted" style="font-size:1.4rem">접속 코드</div><div class="code">${room}</div>
          <div style="font-size:clamp(.9rem,1.4vw,1.3rem)" class="muted">${esc(url.replace(/^https?:\/\//, ''))}</div>
          <div style="font-size:clamp(1.2rem,2vw,1.8rem);margin-top:8px">QR 찍기 → <b>내 이름</b>${s.mode === 'team' ? ' → <b>우리 모둠</b>' : ''} · <b style="color:var(--gold)">${ids.length} / ${s.studentCount}명</b></div></div>
      </div>
      <div class="joined-names" style="justify-content:center">${names}</div>
      <div class="rule-cards">
        <div class="rule-card"><b>🔎 관찰</b>10라운드 동안 회사의 오름·내림을 살펴봅니다</div>
        <div class="rule-card"><b>🧩 추리</b>초성 힌트와 수학 힌트로 규칙을 찾습니다</div>
        <div class="rule-card"><b>💰 투자</b>라운드마다 회사 1곳을 골라 투자합니다</div>
        <div class="rule-card"><b>🏆 점수</b>오른 코인 합 − 내린 코인 합. ${s.mode === 'team' ? '모둠' : '개인'} 점수가 가장 높으면 우승!</div>
      </div>`;
  } else if (phase === 'hint') {
    body = `${big(st().decoded ? '초성 힌트 해독' : '🧩 초성 힌트 — 규칙을 찾아냅니다')}${hintsHTML(!!st().decoded)}
      ${s.math !== 'sheet' ? `<div style="margin-top:1vh"><h3>🍎 사과농장 수학 힌트</h3>${mathHintHTML(S().math)}</div>` : ''}`;
  } else if (phase === 'choose') {
    const picks = D.picks?.[RK()] || {};
    const n = us.filter((u) => picks[u.id]).length;
    body = `${big(`${r}라운드 — 투자할 회사 1곳을 고릅니다`)}
      <div class="cgrid" style="width:min(100%,1300px);margin:0 auto">${G.COMPANIES.map((c) => `<div class="cbox" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="cc">${c.cho}</span></div>`).join('')}</div>
      ${st().deadline ? '<div class="timer" id="b-timer"></div>' : ''}
      <div class="row" style="font-size:clamp(1.1rem,2vw,1.7rem);font-weight:800"><span class="grow">선택 완료</span><span>${n} / ${us.length}${s.mode === 'team' ? '모둠' : '명'}</span></div>
      <div class="progress"><i style="width:${us.length ? (n / us.length) * 100 : 0}%"></i></div>
      ${st().decoded ? hintsHTML(true) : ''}`;
  } else if (phase === 'reveal') {
    body = `${big(`${r}라운드 결과`)}
      <div class="cgrid" style="width:min(100%,1300px);margin:0 auto">${G.COMPANIES.map((c) => { const v = G.changeOf(c.id, r); return `<div class="cbox" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="dirbig d-${G.dir(v)}">${s.reveal === 'num' ? G.signed(v) : G.DIR_LABEL[G.dir(v)]}</span></div>`; }).join('')}</div>
      ${s.reveal === 'num' ? '' : '<p class="muted" style="text-align:center;font-size:clamp(1rem,1.6vw,1.4rem)">몇 코인 변했는지는 힌트로 직접 알아냅니다</p>'}
      ${historyHTML(D, r, s.reveal === 'num')}`;
  } else if (phase === 'final') {
    if ((st().step || 0) === 0) {
      body = `${big('10라운드 끝! 변동 코인을 확인합니다')}${historyHTML(D, G.ROUNDS, true)}
        <p class="muted" style="text-align:center;font-size:clamp(1rem,1.6vw,1.4rem)">오른 값은 더하고 내린 값은 뺍니다 · 매 라운드 가장 많이 오른 회사만 고르면 만점 ${G.MAX_SCORE}코인</p>`;
    } else {
      const rk = G.ranking(D);
      body = `${big('🏆 최종 순위')}
        <div class="rank-list" style="width:min(100%,1100px);margin:0 auto">${rk.map((x) => `<div class="rrow"><span class="rn">${x.rank}위</span><div><div class="rt">${esc(x.name)}</div>${s.mode === 'team' ? `<div class="rm">${esc(x.members.join(', '))}</div>` : ''}</div><span class="rs">${x.total}코인</span></div>`).join('')}</div>`;
    }
  }
  app.innerHTML = `<div class="board-page">${head}<div class="bmain">${body}</div></div>`;
  tick();
}

function tick() {
  const el = $('#b-timer');
  if (!el || !D || !st().deadline) return;
  const left = (st().deadline - db.now()) / 1000;
  el.textContent = fmtTime(left);
  el.classList.toggle('warn', left <= 10);
}
setInterval(tick, 250);

if (room) start(); else ask();
