// ① Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) → SDK 설정의 firebaseConfig 값을 그대로 붙여 넣습니다.
// ② databaseURL 이 꼭 있어야 합니다 (Realtime Database 를 만든 뒤 생기는 주소).
// Firebase 프로젝트 bingogame-cae88 의 Realtime Database, auctionBingo/ 경로만 사용합니다.
// 주소 뒤에 ?local=1 을 붙이면 '체험 모드'(한 컴퓨터의 탭끼리만 연결)로 열립니다.
export const firebaseConfig = {
  apiKey: "AIzaSyBo7UXnQ1u6Spq8H4DIvfCkBwnF2cn_g34",
  authDomain: "bingogame-cae88.firebaseapp.com",
  databaseURL: "https://bingogame-cae88-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "bingogame-cae88",
  storageBucket: "bingogame-cae88.firebasestorage.app",
  messagingSenderId: "415475925913",
  appId: "1:415475925913:web:55a83fca411c03ff6f0908",
};

// 교사 화면·기록 화면 PIN
export const TEACHER_PIN = "0000";
