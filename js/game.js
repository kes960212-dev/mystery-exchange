// 미스터리 거래소 — 데이터와 규칙 (에듀킹쌤 학습지·PPT 기준)
export const rk = (r) => 'r' + r;
export const ROUNDS = 10;

export const COMPANIES = [
  { id: 'cat', name: '고양이카페', cho: 'ㄱㅇㅇㅋㅍ', emoji: '🐱', color: '#e8708a' },
  { id: 'butterfly', name: '나비정원', cho: 'ㄴㅂㅈㅇ', emoji: '🦋', color: '#3fb59a' },
  { id: 'bakery', name: '달빛빵집', cho: 'ㄷㅂㅃㅈ', emoji: '🌙', color: '#f0a33a' },
  { id: 'magic', name: '마법학교', cho: 'ㅁㅂㅎㄱ', emoji: '🪄', color: '#9b6bdf' },
  { id: 'theater', name: '별빛극장', cho: 'ㅂㅂㄱㅈ', emoji: '🎭', color: '#4f8fe0' },
  { id: 'apple', name: '사과농장', cho: 'ㅅㄱㄴㅈ', emoji: '🍎', color: '#7ccf4d' },
];
export const companyOf = (id) => COMPANIES.find((c) => c.id === id);

// 라운드별 변동 코인 (교사용 정답표)
export const CHANGES = {
  cat:       [+2, -1, +2, -1, +2, -1, +2, -1, +2, -1],
  butterfly: [+3, +3, +3, 0, 0, 0, 0, 0, 0, 0],
  bakery:    [-1, -1, -1, -1, -1, +15, 0, 0, 0, 0],
  magic:     [+2, +2, +2, +2, +2, -2, -2, -2, -2, -2],
  theater:   [-1, +2, -3, +4, -5, +6, -7, +8, -9, +10],
  apple:     [0, 0, +16, 0, 0, 0, 0, 0, 0, +16],
};
export const changeOf = (cid, round) => (CHANGES[cid] || [])[round - 1] ?? 0;
export const MAX_SCORE = Array.from({ length: ROUNDS }, (_, i) => Math.max(...COMPANIES.map((c) => CHANGES[c.id][i]))).reduce((a, b) => a + b, 0);

// 초성 힌트와 해독문
export const HINTS = {
  cat: { cho: 'ㅇ ㄹㅇㄷㅇ ㅇㅋㅇ ㅇㄹㄷ. ㄷㅇ ㄹㅇㄷㅂㅌㄴ ‘ㅇ ㅋㅇ ㄴㄹㄱ ㅇ ㅋㅇ ㅇㄹㄱ’ㄱ ㅂㅂㄷㄷ.', text: '일 라운드에 이 코인 오른다. 다음 라운드부터는 ‘일 코인 내리고 이 코인 오르고’가 반복된다.' },
  butterfly: { cho: 'ㅇ ㄹㅇㄷㅂㅌ ㅅ ㄹㅇㄷㄲㅈㄴ ㅅ ㅋㅇㅆ ㅇㄹㄷㄱ, ㅅ ㄹㅇㄷㅂㅌㄴ ㅂㅎㄱ ㅇㄷ.', text: '일 라운드부터 삼 라운드까지는 삼 코인씩 오르다가, 사 라운드부터는 변화가 없다.' },
  bakery: { cho: 'ㅇ ㄹㅇㄷㅂㅌ ㅇ ㄹㅇㄷㄲㅈㄴ ㅁㅂ ㅇ ㅋㅇㅆ ㄴㄹㄷㄱ, ㅇ ㄹㅇㄷㅇ ㅅㅇ ㅋㅇㅁㅋ ㅅㅅㅎㄷ.', text: '일 라운드부터 오 라운드까지는 매번 일 코인씩 내리다가, 육 라운드에 십오 코인만큼 상승한다.' },
  magic: { cho: 'ㅇ ㅋㅇㅆ ㅇㄹ ㄷ, ㅇㄹ ㅁㅋ ㄴㄹㄱㄴ ㅅ ㅁㅇㅇㄷ.', text: '이 코인씩 오른 뒤, 오른 만큼 내려가는 산 모양을 그린다.' },
  theater: { cho: 'ㅉㅅ ㄹㅇㄷㅇㄴ ㄱ ㄹㅇㄷ ㅅㅈㅁㅋ ㅇㄹㄱ, ㅎㅅ ㄹㅇㄷㅇㄴ ㄱ ㅅㅈㅁㅋ ㄴㄹㄷ.', text: '짝수 라운드에는 그 라운드 숫자만큼 오르고, 홀수 라운드에는 그 숫자만큼 내린다.' },
  apple: { cho: 'ㅅㅎ ㅁㅈㅇ ㄷㄱ ㄱㅇ ㄹㅇㄷㅇ ㅍㄷㅎㄷ.', text: '수학 문제의 답과 같은 라운드에 폭등한다.' },
};

export const dir = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
export const DIR_LABEL = { up: '▲ 오름', down: '▼ 내림', flat: '— 그대로' };
export const signed = (n) => (n > 0 ? '+' + n : String(n));

// 참가 단위: 모둠전이면 모둠, 개인전이면 학생
export function units(D) {
  const s = D?.settings || {};
  if (s.mode === 'solo') {
    return Object.entries(D?.players || {}).sort((a, b) => (a[1].no || 0) - (b[1].no || 0)).map(([id, p]) => ({ id, name: p.name, members: [p.name] }));
  }
  const out = [];
  for (let t = 1; t <= (s.teams || 1); t++) {
    const tid = 't' + t;
    const members = Object.values(D?.players || {}).filter((p) => p.team === tid).sort((a, b) => (a.no || 0) - (b.no || 0)).map((p) => p.name);
    out.push({ id: tid, name: `${t}모둠`, members });
  }
  return out;
}
export const unitOf = (D, pid) => (D?.settings?.mode === 'solo' ? pid : D?.players?.[pid]?.team);

export function teamsFor(n) { return Math.max(2, Math.min(8, Math.round(n / 4))); }

// 점수: 고른 회사의 변동 코인 합 (오른 코인 합 − 내린 코인 합)
export function scoreOf(D, uid, upTo = ROUNDS) {
  let up = 0, down = 0;
  for (let r = 1; r <= upTo; r++) {
    const c = D?.picks?.[rk(r)]?.[uid]?.company;
    if (!c) continue;
    const v = changeOf(c, r);
    if (v > 0) up += v; else down += -v;
  }
  return { up, down, total: up - down };
}
export function ranking(D, upTo = ROUNDS) {
  const arr = units(D).map((u) => ({ ...u, ...scoreOf(D, u.id, upTo) }));
  arr.sort((a, b) => b.total - a.total);
  let rank = 0, prev = null;
  arr.forEach((r, i) => { if (r.total !== prev) { rank = i + 1; prev = r.total; } r.rank = rank; });
  return arr;
}
