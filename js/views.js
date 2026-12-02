import * as G from './game.js';
import { esc } from './ui.js';

export const PHASES = [['lobby', '입장'], ['hint', '힌트 해독'], ['choose', '회사 고르기'], ['reveal', '선생님 발표'], ['final', '최종 결과']];

export function companyChip(c, extra = '') {
  return `<span class="cchip" style="--cc:${c.color}">${c.emoji} ${esc(c.name)}${extra}</span>`;
}

export function hintsHTML(decoded = false) {
  return `<div class="hints">${G.COMPANIES.map((c) => `<div class="hrow"><div class="hname" style="--cc:${c.color}">${c.emoji} ${c.name}</div><div class="htext ${decoded ? '' : 'cho'}">${esc(decoded ? G.HINTS[c.id].text : G.HINTS[c.id].cho)}</div></div>`).join('')}</div>`;
}

// 사과농장 수학 힌트 (4학년 ver)
export function mathHintHTML() {
  return `<div class="math">
    <div class="mq"><p><b>문제 1</b> 평행사변형 ㄱㄴㄷㄹ에서 각 ㄱ의 크기는 110°이고, 각 ㄴ의 크기는 (□×10+40)°입니다. □에 알맞은 수는 무엇일까요?</p>
      <svg viewBox="0 0 240 120" aria-label="평행사변형"><polygon points="60,15 230,15 180,105 10,105" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="52" y="12" fill="#f4f2ec" font-size="15">ㄱ</text><text x="230" y="12" fill="#f4f2ec" font-size="15">ㄹ</text><text x="0" y="118" fill="#f4f2ec" font-size="15">ㄴ</text><text x="182" y="118" fill="#f4f2ec" font-size="15">ㄷ</text>
      <text x="66" y="36" fill="#f5c542" font-size="13">110°</text><text x="22" y="98" fill="#f5c542" font-size="12">(□×10+40)°</text></svg></div>
    <div class="mq"><p><b>문제 2</b> 네 변의 길이의 합이 56 cm인 마름모 ㄱㄴㄷㄹ에서 변 ㄱㄴ의 길이는 (□+4) cm입니다. □에 알맞은 수는 무엇일까요?</p>
      <svg viewBox="0 0 240 130" aria-label="마름모"><polygon points="120,10 200,65 120,120 40,65" fill="rgba(155,107,223,.18)" stroke="#c9b3f5" stroke-width="3"/>
      <text x="114" y="8" fill="#f4f2ec" font-size="15" dy="0">ㄱ</text><text x="22" y="70" fill="#f4f2ec" font-size="15">ㄴ</text><text x="114" y="130" fill="#f4f2ec" font-size="15">ㄷ</text><text x="205" y="70" fill="#f4f2ec" font-size="15">ㄹ</text>
      <text x="38" y="34" fill="#f5c542" font-size="13">(□+4)cm</text></svg></div>
    <p class="muted small">두 문제의 답이 사과농장이 폭등하는 라운드입니다.</p></div>`;
}

// 라운드 기록표: showNums=false 면 오름/내림만
export function historyHTML(D, upTo, showNums = false, highlightUnit = null) {
  if (!upTo) return '';
  const rows = G.COMPANIES.map((c) => `<tr><td class="l">${c.emoji} ${c.name}</td>${Array.from({ length: G.ROUNDS }, (_, i) => {
    if (i + 1 > upTo) return '<td class="muted">·</td>';
    const v = G.changeOf(c.id, i + 1);
    const picked = highlightUnit && D?.picks?.[G.rk(i + 1)]?.[highlightUnit]?.company === c.id;
    return `<td class="d-${G.dir(v)} ${picked ? 'picked' : ''}">${showNums ? G.signed(v) : { up: '▲', down: '▼', flat: '—' }[G.dir(v)]}</td>`;
  }).join('')}</tr>`).join('');
  return `<table class="t hist"><tr><th class="l">회사</th>${Array.from({ length: G.ROUNDS }, (_, i) => `<th>${i + 1}R</th>`).join('')}</tr>${rows}</table>`;
}
