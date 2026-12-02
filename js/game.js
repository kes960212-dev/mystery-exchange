// 미스터리 거래소 — 데이터와 규칙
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

// 한글 문장 → 초성 (한글이 아닌 글자는 그대로)
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export function cho(text) {
  return [...String(text)].map((ch) => {
    const c = ch.charCodeAt(0);
    return c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch;
  }).join('');
}

// 버전(난이도)별 변동표와 힌트 해독문. 사과농장 폭등 라운드: 쉬움 2·7, 보통 3·10(진행 중이라 그대로), 어려움 4·9
export const VERSIONS = {
  easy: {
    label: '쉬움', desc: '회사마다 규칙이 따로 있습니다', appleRounds: [2, 7],
    changes: {
      cat: [+2, -1, +2, -1, +2, -1, +2, -1, +2, -1],
      butterfly: [+3, +3, +3, 0, 0, 0, 0, 0, 0, 0],
      bakery: [-1, -1, -1, -1, -1, +15, 0, 0, 0, 0],
      magic: [+2, +2, +2, +2, +2, -2, -2, -2, -2, -2],
      theater: [-1, +2, -3, +4, -5, +6, -7, +8, -9, +10],
      apple: [0, +16, 0, 0, 0, 0, +16, 0, 0, 0],
    },
    hints: {
      cat: '일 라운드에 이 코인 오른다. 다음 라운드부터는 ‘일 코인 내리고 이 코인 오르고’가 반복된다.',
      butterfly: '일 라운드부터 삼 라운드까지는 삼 코인씩 오르다가, 사 라운드부터는 변화가 없다.',
      bakery: '일 라운드부터 오 라운드까지는 매번 일 코인씩 내리다가, 육 라운드에 십오 코인만큼 상승한다.',
      magic: '이 코인씩 오른 뒤, 오른 만큼 내려가는 산 모양을 그린다.',
      theater: '짝수 라운드에는 그 라운드 숫자만큼 오르고, 홀수 라운드에는 그 숫자만큼 내린다.',
      apple: '수학 문제의 답과 같은 라운드에 폭등한다.',
    },
  },
  normal: {
    label: '보통', appleRounds: [3, 10], desc: '라운드 숫자·배수·홀짝을 따져야 합니다',
    changes: {
      cat: [+3, -2, +3, -2, +3, -2, +3, -2, +3, -2],
      butterfly: [+1, +2, +3, +4, -3, -3, -3, -3, -3, -3],
      bakery: [-1, -1, +6, -1, -1, +6, -1, -1, +6, -1],
      magic: [0, 0, 0, 0, 0, 0, +4, +4, +4, +4],
      theater: [-4, -3, -2, -1, 0, +1, +2, +3, +4, +5],
      apple: [0, 0, +15, 0, 0, 0, 0, 0, 0, +15],
    },
    hints: {
      cat: '홀수 라운드에는 삼 코인 오르고, 짝수 라운드에는 이 코인 내린다.',
      butterfly: '라운드 숫자만큼 오르다가, 오 라운드부터는 매번 삼 코인씩 내린다.',
      bakery: '삼의 배수 라운드에는 육 코인 오르고, 나머지 라운드에는 일 코인씩 내린다.',
      magic: '육 라운드까지는 변화가 없고, 칠 라운드부터 매번 사 코인씩 오른다.',
      theater: '라운드 숫자에서 오를 뺀 만큼 변한다.',
      apple: '수학 문제의 답과 같은 라운드에 십오 코인 폭등하고, 나머지 라운드에는 변화가 없다.',
    },
  },
  hard: {
    label: '어려움', desc: '회사끼리 서로 영향을 줍니다', appleRounds: [4, 9],
    changes: {
      cat: [+2, -1, +2, -1, +2, -1, +2, -1, +2, -1],
      butterfly: [-2, +1, -2, +1, -2, +1, -2, +1, -2, +1],
      bakery: [0, -1, +2, -3, +4, -5, +6, -7, +8, -9],
      magic: [-2, 0, 0, -2, +2, -4, +4, -6, +6, -8],
      theater: [-1, +2, -3, +4, -5, +6, -7, +8, -9, +10],
      apple: [0, 0, 0, +9, 0, 0, 0, 0, +13, 0],
    },
    hints: {
      cat: '홀수 라운드에는 이 코인 오르고, 짝수 라운드에는 일 코인 내린다.',
      butterfly: '고양이카페와 반대로 움직인다. 고양이카페가 오르면 그만큼 내리고, 내리면 그만큼 오른다.',
      bakery: '바로 앞 라운드에 별빛극장이 변한 만큼 이번 라운드에 변한다. 일 라운드에는 변화가 없다.',
      magic: '나비정원과 달빛빵집의 변동을 더한 만큼 변한다.',
      theater: '짝수 라운드에는 그 라운드 숫자만큼 오르고, 홀수 라운드에는 그 숫자만큼 내린다.',
      apple: '수학 문제의 답과 같은 라운드에 처음 폭등하고, 그 수에 이를 곱하고 일을 더한 라운드에 다시 폭등한다. 폭등할 때는 다른 회사 중 가장 많이 오른 회사보다 오 코인 더 오른다.',
    },
  },
};
export const ver = (D) => VERSIONS[D?.settings?.version] || VERSIONS.easy;
export const changeOf = (D, cid, round) => (ver(D).changes[cid] || [])[round - 1] ?? 0;
export const maxScore = (D) => Array.from({ length: ROUNDS }, (_, i) => Math.max(...COMPANIES.map((c) => ver(D).changes[c.id][i]))).reduce((a, b) => a + b, 0);

// 주식: 모든 회사 시작 주가 12코인 (10이면 '보통' 별빛극장이 0코인까지 떨어져 공짜로 살 수 있게 됨)
export const START_PRICE = 12;
// r라운드가 끝난 뒤의 주가 (r=0 이면 시작 주가)
export function priceAt(D, cid, r) { let p = START_PRICE; for (let i = 1; i <= r; i++) p += changeOf(D, cid, i); return p; }
// 한 라운드의 보유 주식: picks/{r}/{uid} = { h: {회사id: 주식 수}, by, ts }  (예전 {company, qty} 형식도 읽음)
export function holdingsOf(pick) {
  if (!pick) return {};
  if (pick.h) return Object.fromEntries(Object.entries(pick.h).filter(([, q]) => Number(q) > 0).map(([c, q]) => [c, Number(q)]));
  return pick.company ? { [pick.company]: Math.max(0, Number(pick.qty ?? 1)) } : {};
}
export const holdingsAt = (D, uid, r) => holdingsOf(D?.picks?.[rk(r)]?.[uid]);
export const totalShares = (h) => Object.values(h).reduce((a, b) => a + b, 0);
// r라운드에 쓴 코인 (r-1라운드 뒤 주가로 삼)
export const costOf = (D, h, r) => Object.entries(h).reduce((a, [c, q]) => a + q * priceAt(D, c, r - 1), 0);
// 다른 회사에 쓴 코인을 빼고, 이 회사를 최대 몇 주까지 가질 수 있는지
export function maxShares(D, uid, r, cid) {
  const coins = scoreOf(D, uid, r - 1).coins;
  const h = { ...holdingsAt(D, uid, r) }; delete h[cid];
  const p = priceAt(D, cid, r - 1);
  return p > 0 ? Math.max(0, Math.floor((coins - costOf(D, h, r)) / p)) : 0;
}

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

// 시크릿: 단위마다 1번. secrets/{uid} = {round, company}
export const secretOf = (D, uid) => D?.secrets?.[uid] || null;
// viewer(단위 id, 없으면 공개 화면)에게 이 회사·라운드의 변동이 가려지는지
// 가려지는 때: 그 라운드 발표(reveal) 동안만. 다음 라운드에는 주식을 사야 하므로 실제 주가를 보여 줌
export function isHidden(D, viewer, r, cid) {
  if (viewer === '*' || D?.state?.phase !== 'reveal' || D?.state?.round !== r) return false;
  return Object.entries(D?.secrets || {}).some(([uid, s]) => uid !== viewer && s?.round === r && s?.company === cid);
}

// 코인: 처음 코인 + 고른 회사의 변동 코인 합
export function scoreOf(D, uid, upTo = ROUNDS) {
  let up = 0, down = 0;
  for (let r = 1; r <= upTo; r++) {
    for (const [c, q] of Object.entries(holdingsAt(D, uid, r))) {
      const v = changeOf(D, c, r) * q;
      if (v > 0) up += v; else down += -v;
    }
  }
  const start = D?.settings?.startCoins ?? 50;
  return { up, down, total: up - down, start, coins: start + up - down };
}
export function ranking(D, upTo = ROUNDS) {
  const arr = units(D).map((u) => ({ ...u, ...scoreOf(D, u.id, upTo) }));
  arr.sort((a, b) => b.total - a.total);
  let rank = 0, prev = null;
  arr.forEach((r, i) => { if (r.total !== prev) { rank = i + 1; prev = r.total; } r.rank = rank; });
  return arr;
}
