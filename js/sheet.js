import * as G from './game.js';
import { mathOf, BASE, axisOf } from './views.js';

const $ = (q) => document.querySelector(q);
const P = new URLSearchParams(location.search);
const opt = {
  v: G.VERSIONS[P.get('v')] ? P.get('v') : 'normal',
  g: ['4', '5', '6'].includes(P.get('g')) ? P.get('g') : '6',
  m: P.get('m') === 'solo' ? 'solo' : 'team',
  s: P.get('s') || '50',
};

$('#v').innerHTML = Object.entries(G.VERSIONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
if (![...$('#s').options].some((o) => o.value === opt.s)) $('#s').insertAdjacentHTML('beforeend', `<option>${opt.s}</option>`);
for (const k of ['v', 'g', 'm', 's']) {
  $('#' + k).value = opt[k];
  $('#' + k).onchange = () => { opt[k] = $('#' + k).value; history.replaceState(null, '', '?' + new URLSearchParams(opt)); draw(); };
}
$('#print').onclick = () => window.print();

const R = Array.from({ length: G.ROUNDS }, (_, i) => i + 1);

function gridSVG() {
  const { min, max } = axisOf({ settings: { version: opt.v } });
  const W = 700, H = 330, L = 46, Rm = 14, T = 12, B = 34;
  const x = (r) => L + (r / G.ROUNDS) * (W - L - Rm);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  let s = '';
  for (let v = min; v <= max; v += 1) {
    const major = v % 5 === 0;
    s += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="${v === BASE ? '#7b4fd0' : major ? '#888' : '#ddd'}" stroke-width="${v === BASE ? 2 : 1}"/>`;
    if (major) s += `<text x="${L - 8}" y="${y(v) + 5}" text-anchor="end" font-size="14">${v}</text>`;
  }
  for (let r = 0; r <= G.ROUNDS; r++) {
    s += `<line x1="${x(r)}" x2="${x(r)}" y1="${T}" y2="${H - B}" stroke="#bbb"/>`;
    s += `<text x="${x(r)}" y="${H - 12}" text-anchor="middle" font-size="14">${r === 0 ? '시작' : r + 'R'}</text>`;
  }
  s += `<circle cx="${x(0)}" cy="${y(BASE)}" r="5" fill="#7b4fd0"/>`;
  return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
}

function draw() {
  const V = G.VERSIONS[opt.v];
  const team = opt.m === 'team';
  const unitWord = team ? '우리 모둠' : '나';
  const M = mathOf(opt.v), math = M[opt.g];
  const head = (n) => `<div class="top"><div><h1>미스터리 <span>거래소</span></h1><div class="ver">${V.label} · 활동지 ${n}/5</div></div>
    <div class="who">${team ? '모둠 <u>&nbsp;</u> ' : ''}이름 <u>&nbsp;</u></div></div>`;

  const p1 = `<section class="page ${opt.v === 'hard' ? 'hard' : ''}">${head(1)}
    <h2>1. 규칙 해독하기</h2>
    <table><tr><th>회사</th><th>초성 힌트</th><th>해독한 문장</th></tr>
      ${G.COMPANIES.map((c) => `<tr><td class="c">${c.emoji} ${c.name}</td><td class="cho">${G.cho(V.hints[c.id])}</td><td class="blank"></td></tr>`).join('')}</table>
  </section>`;

  const p2 = `<section class="page">${head(2)}
    <h2>2. 폭등 라운드 알아내기</h2>
    <p class="q">🍎 ${M.sheetNote || M.note.replace('사과농장이 ', '<span class="key">사과농장</span>이 ')}</p>
    <div class="math">${math.qs.map(([q, fig], i) => `<div class="mq"><p><b>문제${math.qs.length > 1 ? ' ' + (i + 1) : ''}</b> ${q}</p>${fig}<div class="work"></div><div class="ans">답:</div></div>`).join('')}</div>
    <h2>3. 주가 변동 예상하기</h2>
    <p class="q">라운드마다 <span class="key">몇 코인 오르고 내릴지</span> 적습니다. (오르면 +, 내리면 −)</p>
    <table class="pred"><tr><th>회사</th>${R.map((r) => `<th>${r}R</th>`).join('')}</tr>
      ${G.COMPANIES.map((c) => `<tr><td class="c">${c.emoji} ${c.name}</td>${R.map(() => '<td></td>').join('')}</tr>`).join('')}</table>
  </section>`;

  const pr = `<section class="page">${head(3)}
    <h2>4. 주가 기록하기</h2>
    <p class="q">라운드마다 발표되는 <span class="key">모든 회사의 주가와 변동</span>을 적습니다.</p>
    <table class="prices"><tr><th>회사</th><th></th><th>시작</th>${R.map((r) => `<th>${r}R</th>`).join('')}</tr>
      ${G.COMPANIES.map((c) => `<tr><td class="c" rowspan="2">${c.emoji} ${c.name}</td><td class="k">주가</td><td><b>${BASE}</b></td>${R.map(() => '<td></td>').join('')}</tr>
        <tr class="chg"><td class="k">변동</td><td>—</td>${R.map(() => '<td></td>').join('')}</tr>`).join('')}</table>
    <h2>발견한 규칙</h2>
    <table class="rules"><tr><th style="width:36mm">회사</th><th>주가 기록에서 찾은 규칙</th></tr>
      ${G.COMPANIES.map((c) => `<tr><td class="c">${c.emoji} ${c.name}</td><td></td></tr>`).join('')}</table>
  </section>`;

  const p3 = `<section class="page">${head(4)}
    <h2>5. 투자 기록하기</h2>
    <p class="q">처음 코인은 <span class="key">${opt.s}코인</span>, 모든 회사의 시작 주가는 <span class="key">1주 ${BASE}코인</span>입니다. 가진 코인 안에서 <span class="key">여러 회사</span>의 주식을 살 수 있습니다.</p>
    <table class="rec"><tr><th style="width:17mm">라운드</th><th>산 주식 (회사와 주식 수)</th><th style="width:19mm">쓴 코인</th><th style="width:19mm">번 코인</th><th style="width:19mm">내 코인</th><th style="width:10mm">🔒</th></tr>
      <tr><td>시작</td><td>—</td><td>—</td><td>—</td><td><b>${opt.s}</b></td><td>—</td></tr>
      ${R.map((r) => `<tr><td>${r}R</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</table>
    <table style="margin-top:6mm"><tr><th style="width:34%">최종 코인</th><th style="width:33%">순위</th><th>시크릿을 건 라운드와 회사</th></tr><tr><td style="height:14mm"></td><td></td><td></td></tr></table>
  </section>`;

  const p4 = `<section class="page">${head(5)}
    <h2>6. 주가 그래프 그리기</h2>
    <p class="q">모든 회사는 <span class="key">주가 ${BASE}</span>에서 시작합니다. 관심 있는 회사의 주가를 꺾은선으로 그립니다.</p>
    <div class="grid">${gridSVG()}</div>
    <table style="margin-top:3mm"><tr><th>그린 회사</th><th>가장 크게 오른 라운드</th><th>가장 크게 내린 라운드</th></tr><tr><td style="height:13mm"></td><td></td><td></td></tr></table>
    <h2>7. 투자 돌아보기</h2>
    <p class="q">어떤 규칙을 찾았을 때 <span class="key">투자가 가장 잘 되었나요?</span></p>
    <div class="box" style="height:34mm"></div>
    <p class="q" style="margin-top:4mm">시크릿은 <span class="key">어떤 순간</span>에 쓰는 것이 좋을까요?</p>
    <div class="box" style="height:30mm"></div>
  </section>`;

  $('#sheet').innerHTML = p1 + p2 + pr + p3 + p4;
  document.title = `미스터리 거래소 활동지 (${V.label})`;
}
draw();
