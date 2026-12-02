import * as G from './game.js';
import { esc } from './ui.js';

export const PHASES = [['lobby', '입장'], ['hint', '힌트 해독'], ['choose', '회사 고르기'], ['reveal', '선생님 발표'], ['final', '최종 결과']];

export function companyChip(c, extra = '') {
  return `<span class="cchip" style="--cc:${c.color}">${c.emoji} ${esc(c.name)}${extra}</span>`;
}

export function hintsHTML(D, decoded = false) {
  const h = G.ver(D).hints;
  return `<div class="hints">${G.COMPANIES.map((c) => `<div class="hrow"><div class="hname" style="--cc:${c.color}">${c.emoji} ${c.name}</div><div class="htext ${decoded ? '' : 'cho'}">${esc(decoded ? h[c.id] : G.cho(h[c.id]))}</div></div>`).join('')}</div>`;
}

// 초성 정답 맞추어 보기 — 앞에서부터 n개 회사의 정답을 공개
export function answersHTML(D, n = 0) {
  const h = G.ver(D).hints;
  return `<div class="answers">${G.COMPANIES.map((c, i) => `<div class="arow ${i < n ? 'open' : ''}" style="--cc:${c.color}">
    <div class="hname">${c.emoji} ${c.name}</div>
    <div><div class="acho">${esc(G.cho(h[c.id]))}</div><div class="atext">${i < n ? esc(h[c.id]) : '❔ 정답을 기다립니다'}</div></div></div>`).join('')}</div>`;
}

// 주가 꺾은선 그래프 — 모든 회사가 시작 주가 BASE에서 출발. 세로축 0~60 고정(라운드마다 눈금이 바뀌지 않게)
// 시작 주가 100. 세로축은 버전의 10라운드 전체 범위로 게임 내내 고정(라운드마다 눈금이 바뀌지 않게)
export const BASE = G.START_PRICE;
export function axisOf(D) {
  let lo = 0, hi = 0;
  for (const c of G.COMPANIES) { let s = 0; for (let r = 1; r <= G.ROUNDS; r++) { s += G.changeOf(D, c.id, r); lo = Math.min(lo, s); hi = Math.max(hi, s); } }
  return { min: Math.max(0, BASE + Math.floor(lo / 5) * 5 - 5), max: BASE + Math.ceil(hi / 5) * 5 + 5 };
}
export function chartSVG(D, viewer, upTo, showNums = true) {
  const W = 900, H = 420, L = 54, Rm = 120, T = 18, B = 44;
  const { min: YMIN, max: YMAX } = axisOf(D);
  const x = (r) => L + (r / G.ROUNDS) * (W - L - Rm);
  const y = (v) => T + (1 - (Math.max(YMIN, Math.min(YMAX, v)) - YMIN) / (YMAX - YMIN)) * (H - T - B);
  let g = '';
  for (let v = YMIN; v <= YMAX; v += 5) g += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v === BASE ? .45 : v % 10 ? .06 : .14})" ${v === BASE ? 'stroke-dasharray="6 5"' : ''}/>${showNums ? `<text x="${L - 10}" y="${y(v) + 5}" text-anchor="end" class="ax">${v}</text>` : ''}`;
  if (!showNums) g += `<text x="${L - 8}" y="${y(BASE) + 5}" text-anchor="end" class="ax">시작</text>`;
  for (let r = 0; r <= G.ROUNDS; r++) g += `<text x="${x(r)}" y="${H - 16}" text-anchor="middle" class="ax">${r === 0 ? '시작' : r + 'R'}</text>`;
  const ends = [];
  let lines = '';
  G.COMPANIES.forEach((c) => {
    let v = BASE, pts = [[x(0), y(v)]], segs = '', locks = '', dashed = false;
    for (let r = 1; r <= upTo; r++) {
      const hid = G.isHidden(D, viewer, r, c.id);
      const nv = hid ? v : v + G.changeOf(D, c.id, r);
      const a = pts[pts.length - 1], b = [x(r), y(nv)];
      if (hid) { locks += `<text x="${b[0]}" y="${b[1] - 10}" text-anchor="middle" font-size="20">🔒</text>`; dashed = true; }
      segs += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c.color}" stroke-width="4" stroke-linecap="round" ${hid || dashed ? 'stroke-dasharray="7 7"' : ''}/>`;
      pts.push(b); v = nv;
    }
    const dots = pts.map(([px, py]) => `<circle cx="${px}" cy="${py}" r="4.5" fill="${c.color}"/>`).join('');
    lines += `<g>${segs}${dots}${locks}</g>`;
    ends.push({ c, py: pts[pts.length - 1][1], px: pts[pts.length - 1][0], v, dashed });
  });
  // 끝 이름표가 겹치지 않게 세로로 벌리기
  ends.sort((a, b) => a.py - b.py);
  ends.forEach((e, i) => { e.ly = i ? Math.max(e.py, ends[i - 1].ly + 22) : e.py; });
  const labels = ends.map((e) => { const ly = e.ly; return `<text x="${e.px + 12}" y="${ly + 6}" class="lb" fill="${e.c.color}">${e.c.emoji} ${showNums ? (e.dashed ? '?' : e.v) : ''}</text>`; }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="회사별 주가 꺾은선 그래프">${g}${lines}${labels}</svg>
    <div class="legend">${G.COMPANIES.map((c) => `<span><i style="background:${c.color}"></i>${c.emoji} ${c.name}</span>`).join('')}<span class="muted">🔒 = 시크릿 (점선은 가려진 변동을 뺀 값)</span></div></div>`;
}

// 사과농장 수학 힌트 그림
const FIG = {
  para: `<svg viewBox="0 0 240 120" aria-label="평행사변형"><polygon points="60,15 230,15 180,105 10,105" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="52" y="12" fill="#f4f2ec" font-size="15">ㄱ</text><text x="230" y="12" fill="#f4f2ec" font-size="15">ㄹ</text><text x="0" y="118" fill="#f4f2ec" font-size="15">ㄴ</text><text x="182" y="118" fill="#f4f2ec" font-size="15">ㄷ</text>
      <text x="66" y="36" fill="#f5c542" font-size="13">110°</text><text x="22" y="98" fill="#f5c542" font-size="12">(□×10+40)°</text></svg>`,
  rhombus: `<svg viewBox="0 0 240 130" aria-label="마름모"><polygon points="120,10 200,65 120,120 40,65" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="114" y="8" fill="#f4f2ec" font-size="15">ㄱ</text><text x="22" y="70" fill="#f4f2ec" font-size="15">ㄴ</text><text x="114" y="130" fill="#f4f2ec" font-size="15">ㄷ</text><text x="205" y="70" fill="#f4f2ec" font-size="15">ㄹ</text>
      <text x="38" y="34" fill="#f5c542" font-size="13">(□+4)cm</text></svg>`,
  divisor: `<svg viewBox="0 0 240 110" aria-label="약수 표"><rect x="10" y="10" width="220" height="90" rx="12" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="2"/>
      <text x="24" y="44" fill="#f4f2ec" font-size="16">12의 약수: 1, 2, 3, 4, 6, 12</text><text x="24" y="78" fill="#f4f2ec" font-size="16">18의 약수: 1, 2, 3, 6, 9, 18</text></svg>`,
  scores: `<svg viewBox="0 0 240 120" aria-label="요일별 종이학 수 막대그래프">${[7, 9, 12, 10, 12].map((n, i) => `<rect x="${22 + i * 42}" y="${100 - n * 7}" width="26" height="${n * 7}" fill="#9b6bdf"/><text x="${28 + i * 42}" y="${94 - n * 7}" fill="#f5c542" font-size="12">${n}</text><text x="${26 + i * 42}" y="116" fill="#f4f2ec" font-size="11">${['월', '화', '수', '목', '금'][i]}</text>`).join('')}</svg>`,
  cuboid: `<svg viewBox="0 0 240 130" aria-label="직육면체"><polygon points="40,50 150,50 150,115 40,115" fill="rgba(155,107,223,.25)" stroke="#c9b3f5" stroke-width="3"/><polygon points="40,50 80,20 190,20 150,50" fill="rgba(155,107,223,.15)" stroke="#c9b3f5" stroke-width="3"/><polygon points="150,50 190,20 190,85 150,115" fill="rgba(155,107,223,.1)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="80" y="128" fill="#f5c542" font-size="13">5 cm</text><text x="174" y="108" fill="#f5c542" font-size="13">6 cm</text><text x="2" y="88" fill="#f5c542" font-size="13">□ cm</text></svg>`,
  circle: `<svg viewBox="0 0 240 130" aria-label="원"><circle cx="120" cy="65" r="55" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/><line x1="120" y1="65" x2="175" y2="65" stroke="#f5c542" stroke-width="3"/><circle cx="120" cy="65" r="3" fill="#f4f2ec"/>
      <text x="132" y="58" fill="#f5c542" font-size="13">반지름 □</text><text x="64" y="128" fill="#f4f2ec" font-size="12">원주 62 cm · 원주율 3.1</text></svg>`,
};
const box = (label, lines) => `<svg viewBox="0 0 240 110" aria-label="${label}"><rect x="10" y="10" width="220" height="90" rx="12" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="2"/>
      ${lines.map((t, i) => `<text x="120" y="${lines.length === 1 ? 64 : 46 + i * 32}" text-anchor="middle" fill="#f4f2ec" font-size="${lines.length === 1 ? 22 : 17}">${t}</text>`).join('')}</svg>`;
Object.assign(FIG, {
  tri: `<svg viewBox="0 0 240 130" aria-label="정삼각형"><polygon points="120,12 205,118 35,118" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/><text x="6" y="64" fill="#f5c542" font-size="13">(□+5) cm</text></svg>`,
  iso: `<svg viewBox="0 0 240 130" aria-label="이등변삼각형"><polygon points="120,12 190,118 50,118" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="64" y="112" fill="#f5c542" font-size="13">70°</text><text x="152" y="112" fill="#f5c542" font-size="13">70°</text><text x="120" y="62" text-anchor="middle" fill="#f5c542" font-size="13">(□×10)°</text></svg>`,
  paraH: `<svg viewBox="0 0 240 125" aria-label="평행사변형"><polygon points="60,20 230,20 180,100 10,100" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/><line x1="60" y1="20" x2="60" y2="100" stroke="#f5c542" stroke-width="2" stroke-dasharray="5 4"/>
      <text x="66" y="66" fill="#f5c542" font-size="13">□ cm</text><text x="74" y="118" fill="#f4f2ec" font-size="13">12 cm</text><text x="120" y="66" fill="#f4f2ec" font-size="13">넓이 24 cm²</text></svg>`,
  prism: `<svg viewBox="0 0 240 130" aria-label="각기둥"><polygon points="70,20 120,10 170,20 180,38 150,48 90,48 60,38" fill="rgba(155,107,223,.25)" stroke="#c9b3f5" stroke-width="2.5"/>
      <polygon points="70,92 120,82 170,92 180,110 150,120 90,120 60,110" fill="none" stroke="#c9b3f5" stroke-width="2.5"/>
      ${[[60, 38, 60, 110], [90, 48, 90, 120], [150, 48, 150, 120], [180, 38, 180, 110]].map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#c9b3f5" stroke-width="2.5"/>`).join('')}
      <text x="190" y="80" fill="#f5c542" font-size="13">꼭짓점</text><text x="190" y="98" fill="#f5c542" font-size="13">14개</text></svg>`,
  cube: `<svg viewBox="0 0 240 130" aria-label="정육면체"><polygon points="60,45 145,45 145,125 60,125" fill="rgba(155,107,223,.25)" stroke="#c9b3f5" stroke-width="3"/><polygon points="60,45 95,15 180,15 145,45" fill="rgba(155,107,223,.15)" stroke="#c9b3f5" stroke-width="3"/><polygon points="145,45 180,15 180,95 145,125" fill="rgba(155,107,223,.1)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="16" y="90" fill="#f5c542" font-size="13">□ cm</text><text x="186" y="70" fill="#f4f2ec" font-size="12">모서리 길이</text><text x="186" y="86" fill="#f4f2ec" font-size="12">합 48 cm</text></svg>`,
  circleA: `<svg viewBox="0 0 240 130" aria-label="원"><circle cx="120" cy="65" r="55" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/><line x1="120" y1="65" x2="175" y2="65" stroke="#f5c542" stroke-width="3"/><circle cx="120" cy="65" r="3" fill="#f4f2ec"/>
      <text x="132" y="58" fill="#f5c542" font-size="13">반지름 □</text><text x="58" y="128" fill="#f4f2ec" font-size="12">넓이 49.6 cm² · 원주율 3.1</text></svg>`,
});

// 난이도마다 문제와 답(=사과농장 폭등 라운드)이 다름. 보통은 진행 중인 게임이 있어 그대로 둠
export const MATH_BY_VER = {
  easy: {
    note: '두 문제의 답이 사과농장이 폭등하는 라운드입니다.', answer: '2, 7',
    '4': { label: '4학년', qs: [
      ['정삼각형의 세 변의 길이의 합은 21 cm이고, 한 변의 길이는 (□+5) cm입니다. □에 알맞은 수는 무엇일까요?', FIG.tri],
      ['□에 알맞은 수는 무엇일까요?', box('분수의 덧셈', ['3/9 + □/9 = 1과 1/9'])]] },
    '5': { label: '5학년', qs: [
      ['넓이가 24 cm²인 평행사변형의 밑변은 12 cm입니다. 높이 □는 몇 cm일까요?', FIG.paraH],
      ['14와 21의 최대공약수는 무엇일까요?', box('약수', ['14의 약수: 1, 2, 7, 14', '21의 약수: 1, 3, 7, 21'])]] },
    '6': { label: '6학년', qs: [
      ['□에 알맞은 수는 무엇일까요?', box('분수의 나눗셈', ['1과 3/5 ÷ 4/5 = □'])],
      ['꼭짓점이 14개인 각기둥이 있습니다. 이 각기둥의 옆면은 몇 개일까요?', FIG.prism]] },
  },
  normal: {
    note: '두 문제의 답이 사과농장이 폭등하는 라운드입니다.', sheetNote: '사과농장은 <span class="key">두 문제의 답과 같은 라운드</span>에 폭등합니다.', answer: '3, 10',
    '4': { label: '4학년', qs: [
      ['평행사변형 ㄱㄴㄷㄹ에서 각 ㄱ의 크기는 110°이고, 각 ㄴ의 크기는 (□×10+40)°입니다. □에 알맞은 수는 무엇일까요?', FIG.para],
      ['네 변의 길이의 합이 56 cm인 마름모 ㄱㄴㄷㄹ에서 변 ㄱㄴ의 길이는 (□+4) cm입니다. □에 알맞은 수는 무엇일까요?', FIG.rhombus]] },
    '5': { label: '5학년', qs: [
      ['12와 18의 최대공약수를 2로 나눈 몫은 무엇일까요?', FIG.divisor],
      ['지우가 월요일부터 금요일까지 접은 종이학 수입니다. 하루에 평균 몇 개를 접었을까요?', FIG.scores]] },
    '6': { label: '6학년', qs: [
      ['부피가 90 cm³인 직육면체의 가로는 5 cm, 세로는 6 cm입니다. 높이 □는 몇 cm일까요?', FIG.cuboid],
      ['원주가 62 cm인 원이 있습니다. 원주율을 3.1로 할 때, 이 원의 반지름 □는 몇 cm일까요?', FIG.circle]] },
  },
  hard: {
    note: '문제의 답은 사과농장이 처음 폭등하는 라운드입니다. 두 번째 폭등은 초성 힌트에서 찾습니다.', answer: '4 (두 번째 폭등 4×2+1=9)',
    '4': { label: '4학년', qs: [['이등변삼각형의 두 각이 각각 70°입니다. 나머지 한 각의 크기가 (□×10)°일 때, □에 알맞은 수는 무엇일까요?', FIG.iso]] },
    '5': { label: '5학년', qs: [['정육면체의 모든 모서리 길이의 합은 48 cm입니다. 한 모서리의 길이 □는 몇 cm일까요?', FIG.cube]] },
    '6': { label: '6학년', qs: [['넓이가 49.6 cm²인 원이 있습니다. 원주율을 3.1로 할 때, 이 원의 반지름 □는 몇 cm일까요?', FIG.circleA]] },
  },
};
export const MATH_SETS = MATH_BY_VER.normal;   // 예전 코드 호환
export const mathGrade = (m) => (m === 'app' ? '4' : m);   // 예전 설정값 호환
export const mathOf = (version) => MATH_BY_VER[version] || MATH_BY_VER.easy;

export function mathHintHTML(grade = '4', version = 'easy') {
  const m = mathOf(version), set = m[mathGrade(grade)] || m['6'];
  return `<div class="math">${set.qs.map(([q, fig], i) => `<div class="mq"><p><b>문제${set.qs.length > 1 ? ' ' + (i + 1) : ''}</b> ${q}</p>${fig}</div>`).join('')}
    <p class="muted small">${set.label} 문제 · ${m.note}</p></div>`;
}

// 라운드 기록표: showNums=false 면 오름/내림만
export function historyHTML(D, upTo, showNums = false, highlightUnit = null, viewer = null) {
  if (!upTo) return '';
  const rows = G.COMPANIES.map((c) => `<tr><td class="l">${c.emoji} ${c.name}</td>${Array.from({ length: G.ROUNDS }, (_, i) => {
    if (i + 1 > upTo) return '<td class="muted">·</td>';
    if (G.isHidden(D, viewer, i + 1, c.id)) return '<td class="lock">🔒</td>';
    const v = G.changeOf(D, c.id, i + 1);
    const picked = highlightUnit && G.holdingsAt(D, highlightUnit, i + 1)[c.id] > 0;
    return `<td class="d-${G.dir(v)} ${picked ? 'picked' : ''}">${showNums ? G.signed(v) : { up: '▲', down: '▼', flat: '—' }[G.dir(v)]}</td>`;
  }).join('')}<td><b>${G.isHidden(D, viewer, upTo, c.id) ? '?' : G.priceAt(D, c.id, upTo)}</b></td></tr>`).join('');
  return `<table class="t hist"><tr><th class="l">회사</th>${Array.from({ length: G.ROUNDS }, (_, i) => `<th>${i + 1}R</th>`).join('')}<th>주가</th></tr>${rows}</table>`;
}
