import { db, LOCAL_MODE } from './db.js';
import * as G from './game.js';
import { $, esc, fmtTime, localBanner, roomFromURL, toast, studentURL, qrSVG } from './ui.js';
import { hintsHTML, mathHintHTML, historyHTML, chartSVG, answersHTML } from './views.js';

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
        <div class="rule-card"><b>🔎 관찰</b>10라운드 동안 회사의 주가 그래프를 살펴봅니다</div>
        <div class="rule-card"><b>🧩 추리</b>초성 힌트와 수학 힌트로 규칙을 찾습니다</div>
        <div class="rule-card"><b>💰 투자</b>가진 코인 안에서 여러 회사 주식을 1주, 2주 … 삽니다. 시작 주가 1주 ${G.START_PRICE}코인</div>
        <div class="rule-card"><b>🔒 시크릿</b>${s.mode === 'team' ? '모둠' : '한 사람'}마다 1번, 그 라운드 발표 때 회사 1곳의 변동을 가립니다</div>
        <div class="rule-card"><b>🏆 코인</b>처음 ${s.startCoins ?? 50}코인. 내 코인은 ${s.mode === 'team' ? '우리 모둠' : '나'}만 봅니다. 코인이 가장 많으면 우승!</div>
      </div>`;
  } else if (phase === 'hint') {
    body = `${big(st().decoded ? '초성 힌트 해독' : '🧩 초성 힌트 — 규칙을 찾아냅니다')}<p class="muted" style="text-align:center">${G.ver(D).label} · ${G.ver(D).desc}</p>${hintsHTML(D, !!st().decoded)}
      ${s.math !== 'sheet' ? `<div style="margin-top:1vh"><h3>🍎 사과농장 수학 힌트</h3>${mathHintHTML(S().math, S().version)}</div>` : ''}`;
  } else if (phase === 'choose') {
    const picks = D.picks?.[RK()] || {};
    const n = us.filter((u) => G.totalShares(G.holdingsOf(picks[u.id])) > 0).length;
    body = `${big(`${r}라운드 — 어느 회사 주식을 몇 주 살까요?`)}
      <div class="cgrid" style="width:min(100%,1300px);margin:0 auto">${G.COMPANIES.map((c) => `<div class="cbox" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="price">1주 <b>${G.priceAt(D, c.id, r - 1)}</b>코인</span></div>`).join('')}</div>
      ${st().deadline ? '<div class="timer" id="b-timer"></div>' : ''}
      <div class="row" style="font-size:clamp(1.1rem,2vw,1.7rem);font-weight:800"><span class="grow">주식을 산 ${s.mode === 'team' ? '모둠' : '사람'}</span><span>${n} / ${us.length}${s.mode === 'team' ? '모둠' : '명'}</span></div>
      <div class="progress"><i style="width:${us.length ? (n / us.length) * 100 : 0}%"></i></div>
      ${r > 1 ? `<div style="width:min(100%,1100px);margin:0 auto">${chartSVG(D, null, r - 1, true)}</div>` : ''}
      ${st().decoded ? hintsHTML(D, true) : ''}`;
  } else if (phase === 'reveal') {
    body = `${big(`${r}라운드 결과`)}
      <div class="cgrid six" style="width:min(100%,1400px);margin:0 auto">${G.COMPANIES.map((c) => { if (G.isHidden(D, null, r, c.id)) return `<div class="cbox" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="lockbig">🔒 시크릿</span><span class="newp">1주 ? 코인</span></div>`; const v = G.changeOf(D, c.id, r); return `<div class="cbox" style="--cc:${c.color}"><span class="ce">${c.emoji}</span><span class="cn">${c.name}</span><span class="dirbig d-${G.dir(v)}">${G.signed(v)}</span><span class="newp">${G.priceAt(D, c.id, r - 1)} → <b style="color:var(--gold)">${G.priceAt(D, c.id, r)}</b>코인</span></div>`; }).join('')}</div>
      <div style="width:min(100%,1100px);margin:0 auto">${chartSVG(D, null, r, true)}</div>`;
  } else if (phase === 'final') {
    if ((st().step || 0) === 0) {
      const used = Object.entries(D.secrets || {}).map(([uid, x]) => { const u = G.units(D).find((q) => q.id === uid); const c = G.companyOf(x.company); return u && c ? `<span class="jn">${esc(u.name)} → ${x.round}R ${c.emoji} ${c.name}</span>` : ''; }).join('');
      body = `${big('10라운드 끝! 시크릿까지 모두 공개합니다')}<div style="width:min(100%,1100px);margin:0 auto">${chartSVG(D, null, G.ROUNDS, true)}</div>${historyHTML(D, G.ROUNDS, true)}
        ${used ? `<div class="joined-names" style="justify-content:center;margin-top:8px">🔒 ${used}</div>` : ''}
        <p class="muted" style="text-align:center;font-size:clamp(1rem,1.6vw,1.4rem)">번 코인 = 산 주식 수 × 주가 변동 · 모든 회사는 1주 ${G.START_PRICE}코인에서 시작했습니다</p>`;
    } else if (st().step >= 2) {
      body = `${big(`🧩 초성 정답 맞추어 보기 <span class="muted">${Math.min(st().ans || 0, 6)} / 6</span>`)}<div style="width:min(100%,1300px);margin:0 auto">${answersHTML(D, st().ans || 0)}</div>`;
    } else {
      const rk = G.ranking(D);
      body = `${big('🏆 최종 순위')}
        <div class="rank-list" style="width:min(100%,1100px);margin:0 auto">${rk.map((x) => `<div class="rrow"><span class="rn">${x.rank}위</span><div><div class="rt">${esc(x.name)}</div>${s.mode === 'team' ? `<div class="rm">${esc(x.members.join(', '))}</div>` : ''}</div><span class="rs">${x.coins}코인</span></div>`).join('')}</div>`;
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
