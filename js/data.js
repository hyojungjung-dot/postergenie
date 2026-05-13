// 교육혁신원 포스터 — Mock 데이터 모음
// 학습용 프로토타입이므로 모든 데이터는 정적으로 제공됩니다.

// 사이즈 프리셋: 명세서 §5의 7종 중 프로토타입에서는 4종을 노출
export const SIZES = [
  { code: 'a4-p',     name: 'A4 세로',     w: 2480, h: 3508, ratio: '1 / 1.414', label: '인쇄 / A4' },
  { code: 'ig-1x1',   name: 'Instagram',   w: 1080, h: 1080, ratio: '1 / 1',     label: '정사각 1:1' },
  { code: 'ig-story', name: 'Story',       w: 1080, h: 1920, ratio: '9 / 16',    label: '스토리 9:16' },
  { code: 'banner-h', name: '가로 배너',   w: 1920, h: 1080, ratio: '16 / 9',    label: '웹 배너 16:9' },
];

// 템플릿 8종 — id, 이름, 톤(분위기 한 줄), 카테고리 색상
export const TEMPLATES = [
  { id: 'T01', name: 'Academic',     tone: '학술 · 정제된 신뢰',     palette: 'classic',  layout: 'top-image' },
  { id: 'T02', name: 'Lecture',      tone: '특강 · 인물 중심',       palette: 'warm',     layout: 'split-h' },
  { id: 'T03', name: 'Workshop',     tone: '워크숍 · 역동적',        palette: 'vivid',    layout: 'diagonal' },
  { id: 'T04', name: 'Competition',  tone: '공모전 · 임팩트',        palette: 'bold',     layout: 'fullbleed' },
  { id: 'T05', name: 'Recruitment',  tone: '모집 · 친근한',          palette: 'friendly', layout: 'illust-top' },
  { id: 'T06', name: 'Festival',     tone: '축제 · 활기 그라데이션', palette: 'gradient', layout: 'collage' },
  { id: 'T07', name: 'Online',       tone: '온라인 · 디지털',        palette: 'tech',     layout: 'badge-qr' },
  { id: 'T08', name: 'Announcement', tone: '공지 · 단순 전달',       palette: 'mono',     layout: 'sidebar' },
];

// 스타일 프리셋 (Step 3 AI 탭)
export const STYLE_PRESETS = [
  { id: 'minimal',  label: '미니멀',     hue: 220, sat: 12 },
  { id: 'illust',   label: '일러스트',   hue: 280, sat: 70 },
  { id: 'photo',    label: '사진',       hue: 30,  sat: 50 },
  { id: 'abstract', label: '추상',       hue: 180, sat: 80 },
  { id: 'academic', label: '학술',       hue: 210, sat: 30 },
  { id: 'modern',   label: '모던',       hue: 0,   sat: 0  },
  { id: 'warm',     label: '따뜻한',     hue: 18,  sat: 75 },
  { id: 'contrast', label: '대비강한',   hue: 350, sat: 90 },
];

// 라이브러리 카테고리
export const LIB_CATEGORIES = [
  { id: 'all',   label: '전체' },
  { id: 'acad',  label: '학술' },
  { id: 'it',    label: 'IT'   },
  { id: 'cult',  label: '문화' },
  { id: 'sport', label: '스포츠' },
];

// 라이브러리 이미지 12장 (각 항목은 SVG 그라데이션/패턴으로 렌더)
// hueA, hueB로 그라데이션을 만들고, pattern 종류로 텍스처 다양화
export const LIBRARY = [
  { id: 'L01', cat: 'acad',  title: '강의실 풍경',     hueA: 210, hueB: 230, pattern: 'grid' },
  { id: 'L02', cat: 'acad',  title: '도서관 깊이',     hueA: 200, hueB: 250, pattern: 'lines' },
  { id: 'L03', cat: 'acad',  title: '연구노트',         hueA: 35,  hueB: 20,  pattern: 'dots' },
  { id: 'L04', cat: 'it',    title: '코드 흐름',         hueA: 260, hueB: 220, pattern: 'wave' },
  { id: 'L05', cat: 'it',    title: '데이터 메쉬',       hueA: 190, hueB: 260, pattern: 'mesh' },
  { id: 'L06', cat: 'it',    title: '회로 패턴',         hueA: 200, hueB: 180, pattern: 'circuit' },
  { id: 'L07', cat: 'cult',  title: '재즈의 밤',         hueA: 350, hueB: 20,  pattern: 'curves' },
  { id: 'L08', cat: 'cult',  title: '캠퍼스 노을',       hueA: 25,  hueB: 320, pattern: 'sun' },
  { id: 'L09', cat: 'cult',  title: '책의 빛',           hueA: 45,  hueB: 10,  pattern: 'rays' },
  { id: 'L10', cat: 'sport', title: '경기장 라인',       hueA: 130, hueB: 160, pattern: 'stripes' },
  { id: 'L11', cat: 'sport', title: '활기찬 운동장',     hueA: 90,  hueB: 50,  pattern: 'arc' },
  { id: 'L12', cat: 'sport', title: '바람의 방향',       hueA: 180, hueB: 200, pattern: 'flow' },
];

// 색상 토큰 변형 (Step 4)
export const COLOR_VARIANTS = [
  { id: 'brand', name: '브랜드',   bg: '#FFFFFF', ink: '#0F4C81', accent: '#F2A93B' },
  { id: 'dark',  name: '다크',     bg: '#0F1A2B', ink: '#FFFFFF', accent: '#F2A93B' },
  { id: 'light', name: '라이트',   bg: '#F6F2EA', ink: '#1A1A1A', accent: '#E63946' },
];

// 로고 위치
export const LOGO_POSITIONS = [
  { id: 'tl', name: '좌상' },
  { id: 'tr', name: '우상' },
  { id: 'bc', name: '하단중앙' },
];

// 출력 포맷
export const FORMATS = ['PNG', 'JPG', 'PDF'];

// Mock 행사 데이터 (대시보드에서 사용)
export const MOCK_EVENTS = [
  {
    id: 'E1',
    title: '2026 봄 학습혁신 콜로키움',
    date: '2026-05-22',
    status: 'done',
    posters: [
      { id: 'P1', tplId: 'T01', sizeCode: 'a4-p',     status: 'done' },
      { id: 'P2', tplId: 'T01', sizeCode: 'ig-1x1',   status: 'done' },
      { id: 'P3', tplId: 'T01', sizeCode: 'ig-story', status: 'done' },
    ],
  },
  {
    id: 'E2',
    title: 'AI 교수법 워크숍 시리즈 #3',
    date: '2026-05-30',
    status: 'draft',
    posters: [
      { id: 'P4', tplId: 'T03', sizeCode: 'a4-p',     status: 'draft' },
      { id: 'P5', tplId: 'T03', sizeCode: 'banner-h', status: 'done' },
    ],
  },
  {
    id: 'E3',
    title: '학생 데모데이 페스티벌',
    date: '2026-06-12',
    status: 'done',
    posters: [
      { id: 'P6', tplId: 'T06', sizeCode: 'a4-p',     status: 'done' },
      { id: 'P7', tplId: 'T06', sizeCode: 'ig-1x1',   status: 'done' },
      { id: 'P8', tplId: 'T06', sizeCode: 'ig-story', status: 'done' },
      { id: 'P9', tplId: 'T06', sizeCode: 'banner-h', status: 'done' },
    ],
  },
  {
    id: 'E4',
    title: '온라인 특강: 데이터 윤리',
    date: '2026-06-20',
    status: 'draft',
    posters: [
      { id: 'P10', tplId: 'T07', sizeCode: 'a4-p',   status: 'draft' },
      { id: 'P11', tplId: 'T07', sizeCode: 'ig-1x1', status: 'done' },
    ],
  },
];

// 위저드 기본 행사 정보 (Step1 placeholder + Step2/3 미리보기 초기값)
export const DEFAULT_EVENT = {
  title: '교육혁신 콜로키움 2026',
  subtitle: '학습자 중심 수업 설계의 새로운 지평',
  startAt: '2026-05-22T15:00',
  endAt:   '2026-05-22T17:30',
  venue:   '교육혁신관 401호',
  audience: '교수자 및 대학원생',
  host: '교육혁신원',
  contact: 'cti@univ.ac.kr',
  applyUrl: 'https://cti.univ.ac.kr/apply',
  hashtag: '#교육혁신원 #콜로키움 #2026봄',
};
