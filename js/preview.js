// 포스터 미리보기 SVG 합성 엔진
// ----------------------------------------------------------------
// renderPoster(opts) → SVG 문자열을 반환합니다.
// opts: { template, event, image, sizeCode, color, logoPos }
//   - template: TEMPLATES 항목 ({id, layout, palette, ...})
//   - event: 사용자 입력 행사 정보
//   - image: 선택된 이미지 ({hueA, hueB, pattern}) 또는 null
//   - sizeCode: 'a4-p' | 'ig-1x1' | 'ig-story' | 'banner-h'
//   - color: COLOR_VARIANTS 항목 ({bg, ink, accent})
//   - logoPos: 'tl' | 'tr' | 'bc'
//
// 각 템플릿은 자기만의 layout 함수를 가지며, 사이즈 코드에 따라
// 가로/세로/정사각 케이스로 자동 재배치됩니다.
// ----------------------------------------------------------------

import { COLOR_VARIANTS, SIZES, TEMPLATES } from './data.js';

// ---------- 사이즈별 viewBox (디자인 좌표계) ----------
const VIEWPORT = {
  'a4-p':     { w: 600, h: 848 },
  'ig-1x1':   { w: 600, h: 600 },
  'ig-story': { w: 600, h: 1067 },
  'banner-h': { w: 900, h: 506 },
};

const DEFAULT_COLOR = COLOR_VARIANTS[0];
const BI_INK = '#0F4C81';
const BI_ACCENT = '#F2A93B';

// ---------- HTML escape (텍스트가 SVG 안에 안전하게 들어가게) ----------
const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// ---------- 일시 포맷 ----------
const WEEK_KO = ['일','월','화','수','목','금','토'];
function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const wk = WEEK_KO[d.getDay()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} (${wk}) ${hh}:${mi}`;
}

function formatRange(s, e) {
  if (!s && !e) return '일시 미정';
  const sf = formatDate(s);
  if (!e) return sf;
  const ef = formatDate(e);
  if (sf.slice(0, 12) === ef.slice(0, 12)) {
    return `${sf} – ${ef.slice(-5)}`;
  }
  return `${sf} – ${ef}`;
}

// 짧은 날짜 (예: 05.22 THU)
function formatDateShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const en = ['SUN','MON','TUE','WED','THU','FRI','SAT'][d.getDay()];
  return `${mm}.${dd} · ${en}`;
}

// ---------- 텍스트 줄바꿈 ----------
function wrapByChars(text, maxChars) {
  const t = String(text ?? '').trim();
  if (!t) return [];
  const words = t.split(/(\s+)/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + w).length > maxChars && cur) {
      lines.push(cur.trim());
      cur = w.trimStart();
    } else {
      cur += w;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

// ---------- 자동 폰트 사이즈 (글자 수에 따라 단계 축소) ----------
function autoTitleFontSize(text, base) {
  const len = String(text ?? '').length;
  if (len <= 8)  return Math.round(base * 1.08);
  if (len <= 12) return base;
  if (len <= 18) return Math.round(base * 0.82);
  if (len <= 26) return Math.round(base * 0.66);
  if (len <= 36) return Math.round(base * 0.54);
  return Math.round(base * 0.46);
}

// 한글에서 첫 글자(이니셜용)
function firstGlyph(s, fallback = '교') {
  const t = String(s || '').trim();
  if (!t) return fallback;
  return Array.from(t)[0];
}

// ----------------------------------------------------------------
// 배경 이미지 (그라데이션 + 패턴 SVG)
// ----------------------------------------------------------------
function imageDef(image, id, w, h, opacity = 1) {
  if (!image) {
    return `
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"  stop-color="#0F4C81"/>
          <stop offset="50%" stop-color="#1463A8"/>
          <stop offset="100%" stop-color="#0A3559"/>
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id})" opacity="${opacity}"/>
      ${dotMatrix(w, h, '#fff', 0.06)}
    `;
  }
  const hA = image.hueA ?? 210;
  const hB = image.hueB ?? 240;
  const a = `hsl(${hA}, 72%, 58%)`;
  const aDeep = `hsl(${hA}, 78%, 38%)`;
  const b = `hsl(${hB}, 68%, 32%)`;
  const c = `hsl(${(hA + 30) % 360}, 82%, 72%)`;
  return `
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%"   stop-color="${c}"/>
        <stop offset="35%"  stop-color="${a}"/>
        <stop offset="70%"  stop-color="${aDeep}"/>
        <stop offset="100%" stop-color="${b}"/>
      </linearGradient>
      <radialGradient id="${id}-vig" cx="50%" cy="40%" r="80%">
        <stop offset="40%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.35)"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#${id})" opacity="${opacity}"/>
    <rect width="${w}" height="${h}" fill="url(#${id}-vig)"/>
    ${patternOverlay(image.pattern, w, h)}
  `;
}

// 그레인/노이즈 텍스처 filter (재사용)
function grainFilter(id, baseFreq = 0.9) {
  return `
    <filter id="${id}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="${baseFreq}" numOctaves="2" seed="3" stitchTiles="stitch"/>
      <feColorMatrix values="0 0 0 0 1   0 0 0 0 1   0 0 0 0 1   0 0 0 0.55 0"/>
    </filter>
  `;
}

// 패턴 종류별 오버레이
function patternOverlay(kind, w, h) {
  const stroke = 'rgba(255,255,255,0.18)';
  switch (kind) {
    case 'grid': {
      const step = Math.max(28, Math.round(w / 14));
      let lines = '';
      for (let x = 0; x < w; x += step) lines += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${stroke}" stroke-width="1"/>`;
      for (let y = 0; y < h; y += step) lines += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${stroke}" stroke-width="1"/>`;
      return lines;
    }
    case 'lines': {
      const step = 18;
      let lines = '';
      for (let i = -h; i < w + h; i += step) {
        lines += `<line x1="${i}" y1="0" x2="${i + h}" y2="${h}" stroke="${stroke}" stroke-width="1"/>`;
      }
      return lines;
    }
    case 'dots':    return dotMatrix(w, h, '#fff', 0.18);
    case 'wave':    return wavePattern(w, h);
    case 'mesh':    return meshPattern(w, h);
    case 'circuit': return circuitPattern(w, h);
    case 'curves':  return curvePattern(w, h);
    case 'sun':     return sunPattern(w, h);
    case 'rays':    return raysPattern(w, h);
    case 'stripes': return stripePattern(w, h);
    case 'arc':     return arcPattern(w, h);
    case 'flow':    return flowPattern(w, h);
    case 'grain':   return grainOverlay(w, h, 0.18);
    default:        return dotMatrix(w, h, '#fff', 0.1);
  }
}

function dotMatrix(w, h, color, alpha) {
  const step = 22;
  let dots = '';
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      dots += `<circle cx="${x}" cy="${y}" r="1.2" fill="${color}" opacity="${alpha}"/>`;
    }
  }
  return dots;
}

function grainOverlay(w, h, alpha = 0.2) {
  const fid = `gr-${Math.floor(Math.random()*100000)}`;
  return `
    <defs>${grainFilter(fid, 1.1)}</defs>
    <rect width="${w}" height="${h}" filter="url(#${fid})" opacity="${alpha}" style="mix-blend-mode:overlay"/>
  `;
}

function wavePattern(w, h) {
  let p = '';
  for (let i = 0; i < 6; i++) {
    const y = h * (0.12 + i * 0.16);
    const amp = 22 + i * 6;
    const op = 0.22 - i * 0.02;
    p += `<path d="M0,${y} C${w*0.2},${y - amp} ${w*0.45},${y + amp*0.6} ${w*0.6},${y} S${w*0.9},${y - amp*0.7} ${w},${y}" stroke="rgba(255,255,255,${op})" stroke-width="${2 + i*0.2}" fill="none"/>`;
  }
  return p;
}

function meshPattern(w, h) {
  // deterministic seed for stable visual
  let p = '';
  const points = [];
  const cols = 5, rows = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const seed = (r * 13 + c * 7) % 100;
      const jx = (seed - 50) * 1.2;
      const jy = ((seed * 3) % 100 - 50) * 1.2;
      points.push([ (w / (cols-1)) * c + jx, (h / (rows-1)) * r + jy ]);
    }
  }
  // connect every point to its right and down neighbor
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const p1 = points[i];
      if (c < cols - 1) {
        const p2 = points[i + 1];
        p += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="rgba(255,255,255,0.14)" stroke-width="0.8"/>`;
      }
      if (r < rows - 1) {
        const p3 = points[i + cols];
        p += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p3[0]}" y2="${p3[1]}" stroke="rgba(255,255,255,0.14)" stroke-width="0.8"/>`;
      }
      p += `<circle cx="${p1[0]}" cy="${p1[1]}" r="1.4" fill="rgba(255,255,255,0.45)"/>`;
    }
  }
  return p;
}

function circuitPattern(w, h) {
  return `
    <g stroke="rgba(255,255,255,0.22)" stroke-width="1" fill="none">
      <path d="M0,${h*0.2} L${w*0.3},${h*0.2} L${w*0.3},${h*0.5} L${w*0.7},${h*0.5} L${w*0.7},${h*0.8} L${w},${h*0.8}"/>
      <path d="M${w*0.1},${h} L${w*0.1},${h*0.7} L${w*0.5},${h*0.7} L${w*0.5},${h*0.3} L${w*0.9},${h*0.3} L${w*0.9},0"/>
      <path d="M0,${h*0.6} L${w*0.18},${h*0.6} L${w*0.18},${h*0.9}"/>
      <path d="M${w*0.6},0 L${w*0.6},${h*0.12} L${w*0.82},${h*0.12}"/>
      <circle cx="${w*0.3}" cy="${h*0.5}" r="3" fill="rgba(255,255,255,0.55)"/>
      <circle cx="${w*0.7}" cy="${h*0.5}" r="3" fill="rgba(255,255,255,0.55)"/>
      <circle cx="${w*0.5}" cy="${h*0.7}" r="3" fill="rgba(255,255,255,0.55)"/>
      <circle cx="${w*0.18}" cy="${h*0.6}" r="2" fill="rgba(255,255,255,0.45)"/>
      <circle cx="${w*0.6}" cy="${h*0.12}" r="2" fill="rgba(255,255,255,0.45)"/>
    </g>
  `;
}

function curvePattern(w, h) {
  return `
    <g fill="none">
      <path d="M-20,${h*0.18} C${w*0.25},${h*0.02} ${w*0.55},${h*0.42} ${w*0.78},${h*0.22} S${w*1.1},${h*0.08} ${w+20},${h*0.18}" stroke="rgba(255,255,255,0.28)" stroke-width="1.6"/>
      <path d="M-20,${h*0.42} C${w*0.3},${h*0.28} ${w*0.55},${h*0.78} ${w*0.85},${h*0.55} S${w*1.1},${h*0.45} ${w+20},${h*0.5}" stroke="rgba(255,255,255,0.24)" stroke-width="1.4"/>
      <path d="M-20,${h*0.7} C${w*0.25},${h*0.55} ${w*0.6},${h*0.95} ${w*0.85},${h*0.78} S${w*1.1},${h*0.75} ${w+20},${h*0.82}" stroke="rgba(255,255,255,0.2)" stroke-width="1.2"/>
      <path d="M-20,${h*0.9} C${w*0.3},${h*0.78} ${w*0.65},${h*1.05} ${w+20},${h*0.95}" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
    </g>
  `;
}

function sunPattern(w, h) {
  const cx = w * 0.78, cy = h * 0.22;
  let rays = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r1 = 52, r2 = Math.max(w, h) * 0.55;
    const x1 = cx + Math.cos(a) * r1;
    const y1 = cy + Math.sin(a) * r1;
    const x2 = cx + Math.cos(a) * r2;
    const y2 = cy + Math.sin(a) * r2;
    rays += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>`;
  }
  return `
    <circle cx="${cx}" cy="${cy}" r="44" fill="rgba(255,255,255,0.18)"/>
    <circle cx="${cx}" cy="${cy}" r="28" fill="rgba(255,255,255,0.28)"/>
    ${rays}
  `;
}

function raysPattern(w, h) {
  const cx = w / 2, cy = h * 1.05;
  let g = '';
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI/2 + (i - 5) * 0.16;
    const x = cx + Math.cos(a) * h * 1.5;
    const y = cy + Math.sin(a) * h * 1.5;
    g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.16)" stroke-width="3"/>`;
  }
  return g;
}

function stripePattern(w, h) {
  let g = '';
  for (let i = 0; i < 8; i++) {
    g += `<rect x="0" y="${(h/10) + i*(h/9)}" width="${w}" height="5" fill="rgba(255,255,255,0.16)"/>`;
  }
  return g;
}

function arcPattern(w, h) {
  return `
    <g stroke="rgba(255,255,255,0.22)" stroke-width="2" fill="none">
      <circle cx="${w*0.25}" cy="${h*0.75}" r="${w*0.35}"/>
      <circle cx="${w*0.25}" cy="${h*0.75}" r="${w*0.5}"/>
      <circle cx="${w*0.25}" cy="${h*0.75}" r="${w*0.65}"/>
      <circle cx="${w*0.25}" cy="${h*0.75}" r="${w*0.82}"/>
    </g>
  `;
}

function flowPattern(w, h) {
  let g = '';
  for (let i = 0; i < 7; i++) {
    const y = h * (0.12 + i * 0.13);
    g += `<path d="M-20,${y} C${w*0.3},${y - 28} ${w*0.7},${y + 28} ${w + 20},${y}" stroke="rgba(255,255,255,0.22)" stroke-width="1.4" fill="none"/>`;
  }
  return g;
}

// ----------------------------------------------------------------
// 공통 요소 (로고, 아이콘, QR, 정보 라인)
// ----------------------------------------------------------------
function logoMark(x, y, size, ink, accent) {
  return `
    <g transform="translate(${x},${y})">
      <rect width="${size}" height="${size}" rx="${size*0.22}" fill="${ink}"/>
      <text x="${size/2}" y="${size*0.72}" text-anchor="middle"
            font-family="Pretendard, sans-serif" font-weight="800"
            font-size="${size*0.58}" fill="${accent}">교</text>
    </g>
  `;
}

function logoBlock(pos, w, h, ink, accent, label = '교육혁신원') {
  const size = Math.min(w, h) * 0.05 + 16;
  const blockW = size + 168;
  let x, y;
  switch (pos) {
    case 'tr': x = w - 24 - blockW; y = 24; break;
    case 'bc': x = w / 2 - blockW/2; y = h - 24 - size; break;
    case 'tl':
    default:   x = 24; y = 24;
  }
  return `
    <g transform="translate(${x},${y})">
      ${logoMark(0, 0, size, ink, accent)}
      <text x="${size + 10}" y="${size*0.42}"
            font-family="Pretendard, sans-serif" font-weight="700"
            font-size="${size*0.34}" fill="${ink}"
            letter-spacing="-0.01em">${label}</text>
      <text x="${size + 10}" y="${size*0.78}"
            font-family="Bodoni Moda, serif" font-style="italic" font-weight="400"
            font-size="${size*0.24}" fill="${ink}" opacity="0.6">Center for Teaching Innovation</text>
    </g>
  `;
}

function iconCalendar(x, y, size, color) {
  return `
    <g transform="translate(${x},${y})" stroke="${color}" stroke-width="1.6" fill="none">
      <rect x="1" y="3" width="${size-2}" height="${size-4}" rx="2"/>
      <line x1="${size*0.3}" y1="0" x2="${size*0.3}" y2="6"/>
      <line x1="${size*0.7}" y1="0" x2="${size*0.7}" y2="6"/>
      <line x1="1" y1="9" x2="${size-1}" y2="9"/>
    </g>
  `;
}
function iconPin(x, y, size, color) {
  return `
    <g transform="translate(${x},${y})" stroke="${color}" stroke-width="1.6" fill="none">
      <path d="M${size/2} 1 C${size*0.85} 1 ${size-1} ${size*0.3} ${size-1} ${size*0.5}
               C${size-1} ${size*0.85} ${size/2} ${size-1} ${size/2} ${size-1}
               C${size/2} ${size-1} 1 ${size*0.85} 1 ${size*0.5}
               C1 ${size*0.3} ${size*0.15} 1 ${size/2} 1 Z"/>
      <circle cx="${size/2}" cy="${size*0.5}" r="${size*0.16}" fill="${color}"/>
    </g>
  `;
}
function iconUser(x, y, size, color) {
  return `
    <g transform="translate(${x},${y})" stroke="${color}" stroke-width="1.6" fill="none">
      <circle cx="${size/2}" cy="${size*0.35}" r="${size*0.22}"/>
      <path d="M2,${size-1} C2,${size*0.6} ${size-2},${size*0.6} ${size-2},${size-1}"/>
    </g>
  `;
}

function infoLine(x, y, icon, text, color, fontSize) {
  return `
    ${icon(x, y, fontSize + 4, color)}
    <text x="${x + fontSize + 12}" y="${y + fontSize}"
          font-family="Pretendard, sans-serif" font-weight="500"
          font-size="${fontSize}" fill="${color}">${esc(text)}</text>
  `;
}

// 가짜 QR
function qrPlaceholder(x, y, size, color) {
  const cells = 12;
  const cs = size / cells;
  let g = `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="white" rx="2"/>`;
  const corner = (cx, cy) => `
    <rect x="${cx}" y="${cy}" width="${cs*3}" height="${cs*3}" fill="${color}"/>
    <rect x="${cx + cs*0.6}" y="${cy + cs*0.6}" width="${cs*1.8}" height="${cs*1.8}" fill="white"/>
    <rect x="${cx + cs}" y="${cy + cs}" width="${cs}" height="${cs}" fill="${color}"/>
  `;
  g += corner(x + cs*0.5, y + cs*0.5);
  g += corner(x + size - cs*3.5, y + cs*0.5);
  g += corner(x + cs*0.5, y + size - cs*3.5);
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if ((r < 3 && c < 3) || (r < 3 && c > cells - 4) || (r > cells - 4 && c < 3)) continue;
      const seed = (r * 31 + c * 17 + 7) % 100;
      if (seed < 45) {
        g += `<rect x="${x + c*cs}" y="${y + r*cs}" width="${cs*0.95}" height="${cs*0.95}" fill="${color}"/>`;
      }
    }
  }
  return g;
}

// ----------------------------------------------------------------
// 메인 진입점
// ----------------------------------------------------------------
export function renderPoster(opts) {
  const tplObj   = opts.template || TEMPLATES[0];
  const event    = opts.event    || {};
  const image    = opts.image    || null;
  const color    = opts.color    || DEFAULT_COLOR;
  const sizeCode = opts.sizeCode || 'a4-p';
  const logoPos  = opts.logoPos  || 'tl';
  const v = VIEWPORT[sizeCode] || VIEWPORT['a4-p'];

  const inner = renderLayout(tplObj, { event, image, color, sizeCode, logoPos, w: v.w, h: v.h, tpl: tplObj });
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${v.w} ${v.h}"
         preserveAspectRatio="xMidYMid meet" role="img" aria-label="포스터 미리보기">
      <rect width="${v.w}" height="${v.h}" fill="${color.bg}"/>
      ${inner}
    </svg>
  `;
}

// ----------------------------------------------------------------
// 레이아웃 디스패처 — 사이즈가 가로일 땐 변형 함수로 라우팅
// ----------------------------------------------------------------
function renderLayout(tpl, ctx) {
  if (ctx.sizeCode === 'banner-h') return layoutHorizontal(tpl, ctx);
  if (ctx.sizeCode === 'ig-1x1')   return layoutSquare(tpl, ctx);
  switch (tpl.layout) {
    case 'top-image':   return layoutT01(ctx);
    case 'split-h':     return layoutT02(ctx);
    case 'diagonal':    return layoutT03(ctx);
    case 'fullbleed':   return layoutT04(ctx);
    case 'illust-top':  return layoutT05(ctx);
    case 'collage':     return layoutT06(ctx);
    case 'badge-qr':    return layoutT07(ctx);
    case 'sidebar':     return layoutT08(ctx);
    default:            return layoutT01(ctx);
  }
}

// ================================================================
// T01 Academic — 학술지 표지 느낌
//   세리프 헤드라인 + 가는 룰선 + 차분한 베이지 톤
// ================================================================
function layoutT01(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  // 학술 톤: 베이지 상단 밴드 + 작은 이미지 컬럼
  const topH = h * 0.12;
  const imgY = topH + 24;
  const imgH = h * 0.26;

  const titleBase = w * 0.10;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || '학술 세미나', 14);

  const subLines = wrapByChars(event.subtitle, 28).slice(0, 2);

  return `
    
    <rect x="0" y="0" width="${w}" height="${topH}" fill="${color.bg}"/>
    <line x1="${w*0.07}" y1="${topH - 1}" x2="${w*0.93}" y2="${topH - 1}" stroke="${color.ink}" stroke-opacity="0.18"/>
    <text x="${w*0.07}" y="${topH*0.55}" font-family="Bodoni Moda, serif" font-style="italic"
          font-size="${w*0.028}" fill="${color.ink}" opacity="0.7">Academic Seminar</text>
    <text x="${w*0.93}" y="${topH*0.55}" text-anchor="end"
          font-family="Pretendard, sans-serif" font-weight="600" letter-spacing="3"
          font-size="${w*0.018}" fill="${color.ink}" opacity="0.55">VOL. SEMINAR</text>

    <!-- 이미지 (좁고 와이드한 학술지 표지 컷) -->
    <g transform="translate(${w*0.07}, ${imgY})">
      <svg width="${w*0.86}" height="${imgH}" viewBox="0 0 ${w*0.86} ${imgH}">
        ${imageDef(image, 'g1-img', w*0.86, imgH)}
        <rect width="${w*0.86}" height="${imgH}" fill="rgba(15,30,55,0.22)"/>
      </svg>
    </g>

    <!-- 헤드라인 (세리프 보조 + 큰 산세리프) -->
    <g transform="translate(${w*0.07}, ${imgY + imgH + w*0.07})">
      <text font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.046}" fill="${color.accent}">— Colloquium</text>
    </g>

    ${titleLines.map((line, i) => `
      <text x="${w*0.07}" y="${imgY + imgH + w*0.13 + i * titleSize * 1.02}"
            font-family="Bodoni Moda, serif" font-weight="700"
            font-size="${titleSize}" fill="${color.ink}" letter-spacing="-0.025em">${esc(line)}</text>
    `).join('')}

    ${subLines.length ? `
      <g transform="translate(${w*0.07}, ${imgY + imgH + w*0.13 + titleLines.length * titleSize * 1.02 + w*0.04})">
        ${subLines.map((line, i) => `
          <text y="${i * w*0.034}" font-family="Pretendard, sans-serif" font-weight="400"
                font-size="${w*0.026}" fill="${color.ink}" opacity="0.7">${esc(line)}</text>
        `).join('')}
      </g>
    ` : ''}

    <!-- 가는 룰선 + 학술 메타 영역 -->
    <line x1="${w*0.07}" y1="${h*0.78}" x2="${w*0.93}" y2="${h*0.78}" stroke="${color.ink}" stroke-opacity="0.2"/>

    <g transform="translate(${w*0.07}, ${h*0.82})">
      ${infoLine(0, 0, iconCalendar, formatRange(event.startAt, event.endAt), color.ink, w*0.022)}
      ${infoLine(0, w*0.05, iconPin, event.venue || '장소 미정', color.ink, w*0.022)}
      ${event.audience ? infoLine(0, w*0.10, iconUser, event.audience, color.ink, w*0.022) : ''}
    </g>

    ${qrPlaceholder(w*0.78, h*0.82, w*0.13, color.ink)}

    <text x="${w*0.07}" y="${h - 22}" font-family="Bodoni Moda, serif" font-style="italic"
          font-size="${w*0.022}" fill="${color.ink}" opacity="0.55">
      ${esc(event.host || '교육혁신원')} · ${esc(event.contact || '')}
    </text>

    ${logoBlock(logoPos, w, h, color.ink, color.accent)}
  `;
}

// ================================================================
// T02 Lecture — 인물 중심 (큰 모노그램 placeholder)
// ================================================================
function layoutT02(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  const portraitR = w * 0.27;
  const portraitCx = w * 0.5;
  const portraitCy = h * 0.32;

  const titleBase = w * 0.085;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || '특강 제목', 16);
  const initial = firstGlyph(event.subtitle || event.title, '강');

  return `
    <!-- 부드러운 상단 그라데이션 -->
    <defs>
      <linearGradient id="g2-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"  stop-color="${color.bg}"/>
        <stop offset="55%" stop-color="${color.bg}"/>
        <stop offset="100%" stop-color="${color.ink}" stop-opacity="0.06"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g2-bg)"/>

    <!-- 상단 라벨 -->
    <g transform="translate(${w/2}, ${h*0.09})" text-anchor="middle">
      <text font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.04}" fill="${color.accent}">Invited Lecture</text>
      <text y="${w*0.04}" font-family="Pretendard, sans-serif" font-weight="600"
            font-size="${w*0.022}" fill="${color.ink}" opacity="0.6"
            letter-spacing="4">초청 특강 · ${esc(event.host || '교육혁신원')}</text>
    </g>

    <!-- 인물 초상화 자리 (이미지 마스크된 원형) -->
    <defs>
      <clipPath id="t2-portrait">
        <circle cx="${portraitCx}" cy="${portraitCy}" r="${portraitR}"/>
      </clipPath>
    </defs>
    <g clip-path="url(#t2-portrait)">
      <svg x="${portraitCx - portraitR}" y="${portraitCy - portraitR}"
           width="${portraitR*2}" height="${portraitR*2}" viewBox="0 0 ${portraitR*2} ${portraitR*2}">
        ${imageDef(image, 'g2-img', portraitR*2, portraitR*2)}
      </svg>
    </g>
    <!-- 모노그램 (이니셜) -->
    <text x="${portraitCx}" y="${portraitCy + portraitR*0.35}" text-anchor="middle"
          font-family="Bodoni Moda, serif" font-style="italic" font-weight="700"
          font-size="${portraitR * 1.4}" fill="rgba(255,255,255,0.78)"
          opacity="0.92">${esc(initial)}</text>
    <circle cx="${portraitCx}" cy="${portraitCy}" r="${portraitR}" fill="none"
            stroke="${color.accent}" stroke-width="3"/>

    <!-- 작은 마이크/스포트라이트 마커 -->
    <circle cx="${portraitCx + portraitR*0.92}" cy="${portraitCy - portraitR*0.92}" r="${w*0.025}" fill="${color.accent}"/>

    <!-- 강연자 메타 -->
    <g transform="translate(${w/2}, ${portraitCy + portraitR + w*0.06})" text-anchor="middle">
      <text font-family="Pretendard, sans-serif" font-weight="600" letter-spacing="3"
            font-size="${w*0.022}" fill="${color.accent}">SPEAKER</text>
    </g>

    <!-- 제목 -->
    <g transform="translate(${w/2}, ${portraitCy + portraitR + w*0.12})" text-anchor="middle">
      ${titleLines.slice(0,3).map((line, i) => `
        <text y="${i * titleSize * 1.04}"
              font-family="Pretendard, sans-serif" font-weight="800"
              font-size="${titleSize}" fill="${color.ink}" letter-spacing="-0.025em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 정보 카드 -->
    <g transform="translate(${w*0.12}, ${h*0.76})">
      <line x1="0" y1="0" x2="${w*0.76}" y2="0" stroke="${color.ink}" stroke-opacity="0.15"/>
      <g transform="translate(0, ${w*0.03})">
        ${infoLine(0, 0, iconCalendar, formatRange(event.startAt, event.endAt), color.ink, w*0.022)}
        ${infoLine(0, w*0.05, iconPin, event.venue || '장소 미정', color.ink, w*0.022)}
        ${event.audience ? infoLine(w*0.45, 0, iconUser, event.audience, color.ink, w*0.022) : ''}
      </g>
    </g>

    <text x="${w*0.12}" y="${h - 22}" font-family="Pretendard, sans-serif"
          font-size="${w*0.018}" fill="${color.ink}" opacity="0.55">
      문의 ${esc(event.contact || '-')}
    </text>

    ${logoBlock(logoPos, w, h, color.ink, color.accent)}
  `;
}

// ================================================================
// T03 Workshop — 큰 컬러 면 + 단일 비스듬한 띠
// ================================================================
function layoutT03(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  const titleBase = w * 0.10;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || '워크숍', 14);

  // 위쪽 큰 컬러 패널 (45% 영역)
  const panelH = h * 0.5;

  return `
    <!-- 큰 컬러 패널 (이미지 위에 ink 컬러 오버레이) -->
    <g>
      <svg width="${w}" height="${panelH}" viewBox="0 0 ${w} ${panelH}">
        ${imageDef(image, 'g3-img', w, panelH)}
      </svg>
    </g>
    <rect width="${w}" height="${panelH}" fill="${color.ink}" opacity="0.55"/>

    <!-- 비스듬한 큰 띠 1개 (accent) -->
    <polygon points="0,${panelH*0.78} ${w},${panelH*0.55} ${w},${panelH*0.92} 0,${panelH*1.15}"
             fill="${color.accent}"/>

    <!-- 라벨 -->
    <g transform="translate(${w*0.07}, ${w*0.08})">
      <rect width="${w*0.18}" height="${w*0.055}" rx="2" fill="${color.accent}"/>
      <text x="${w*0.09}" y="${w*0.04}" text-anchor="middle"
            font-family="Pretendard, sans-serif" font-weight="800" letter-spacing="3"
            font-size="${w*0.022}" fill="${color.ink}">WORKSHOP</text>
    </g>

    <!-- 비스듬 띠 위 작은 텍스트 -->
    <text x="${w*0.07}" y="${panelH*0.86}" font-family="Pretendard, sans-serif"
          font-weight="700" letter-spacing="3" font-size="${w*0.022}"
          fill="${color.ink}" transform="rotate(-3 ${w*0.07} ${panelH*0.86})">HANDS-ON · 실습 중심</text>

    <!-- 제목 -->
    <g transform="translate(${w*0.07}, ${panelH + w*0.1})">
      ${titleLines.slice(0,3).map((line, i) => `
        <text y="${i * titleSize}"
              font-family="Pretendard, sans-serif" font-weight="800"
              font-size="${titleSize}" fill="${color.ink}" letter-spacing="-0.03em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 진행 단계 마커 (워크숍 느낌) -->
    <g transform="translate(${w*0.07}, ${h*0.74})">
      <line x1="0" y1="0" x2="${w*0.5}" y2="0" stroke="${color.ink}" stroke-opacity="0.2" stroke-width="2"/>
      <circle cx="0" cy="0" r="6" fill="${color.accent}"/>
      <circle cx="${w*0.18}" cy="0" r="6" fill="${color.accent}"/>
      <circle cx="${w*0.36}" cy="0" r="6" fill="${color.accent}"/>
      <circle cx="${w*0.5}" cy="0" r="6" fill="${color.accent}" opacity="0.4"/>
      <text y="${w*0.04}" font-family="Pretendard, sans-serif" font-size="${w*0.02}"
            fill="${color.ink}" opacity="0.7">학습 · 실습 · 적용 · 공유</text>
    </g>

    <!-- 정보 + QR -->
    <g transform="translate(${w*0.07}, ${h*0.82})">
      ${infoLine(0, 0, iconCalendar, formatRange(event.startAt, event.endAt), color.ink, w*0.022)}
      ${infoLine(0, w*0.05, iconPin, event.venue || '-', color.ink, w*0.022)}
    </g>
    ${qrPlaceholder(w*0.78, h*0.82, w*0.13, color.ink)}

    ${logoBlock(logoPos, w, h, '#fff', color.accent)}
  `;
}

// ================================================================
// T04 Competition — 풀블리드 + 초대형 디스플레이 타이틀 + APPLY BY
// ================================================================
function layoutT04(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  // 초대형 디스플레이 — 짧으면 진짜 크게
  const titleBase = w * 0.18;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || 'Challenge', 10);

  return `
    <!-- 풀블리드 이미지 -->
    <g>${imageDef(image, 'g4-img', w, h)}</g>
    <rect width="${w}" height="${h}" fill="rgba(8,16,32,0.6)"/>
    <defs>
      <linearGradient id="g4-bot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"  stop-color="rgba(0,0,0,0.55)"/>
        <stop offset="35%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="70%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.9)"/>
      </linearGradient>
      ${grainFilter('g4-grain', 1.4)}
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g4-bot)"/>
    <rect width="${w}" height="${h}" filter="url(#g4-grain)" opacity="0.18"/>

    <!-- 상단 챌린지 라벨 + 가는 룰선 -->
    <g transform="translate(${w/2}, ${h*0.08})" text-anchor="middle">
      <line x1="${-w*0.32}" y1="0" x2="${-w*0.08}" y2="0" stroke="${color.accent}" stroke-width="2"/>
      <line x1="${w*0.08}" y1="0" x2="${w*0.32}" y2="0" stroke="${color.accent}" stroke-width="2"/>
      <text y="${w*0.012}" font-family="Pretendard, sans-serif" font-weight="900"
            font-size="${w*0.028}" fill="${color.accent}" letter-spacing="6">CHALLENGE</text>
    </g>

    <!-- 초대형 디스플레이 타이틀 (수직 중앙) -->
    <g transform="translate(${w/2}, ${h*0.5})" text-anchor="middle">
      ${titleLines.slice(0,3).map((line, i) => `
        <text x="0" y="${(i - (Math.min(titleLines.length,3)-1)/2) * titleSize * 1.02}"
              font-family="Pretendard, sans-serif" font-weight="900"
              font-size="${titleSize}" fill="white" letter-spacing="-0.045em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 사이드 세리프 코멘트 (장식) -->
    <text x="${w - 24}" y="${h*0.5}" text-anchor="end"
          font-family="Bodoni Moda, serif" font-style="italic"
          font-size="${w*0.03}" fill="${color.accent}"
          transform="rotate(-90 ${w - 24} ${h*0.5})">Open Competition 2026</text>

    <!-- APPLY BY 데드라인 슬롯 -->
    <g transform="translate(${w/2}, ${h*0.78})" text-anchor="middle">
      <rect x="${-w*0.36}" y="${-w*0.03}" width="${w*0.72}" height="${w*0.16}" rx="6"
            fill="rgba(255,255,255,0.06)" stroke="${color.accent}" stroke-width="2"/>
      <text y="${w*0.012}" font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.034}" fill="${color.accent}">Apply by</text>
      <text y="${w*0.06}" font-family="Pretendard, sans-serif" font-weight="800"
            font-size="${w*0.038}" fill="white" letter-spacing="-0.02em">${esc(formatRange(event.startAt, event.endAt))}</text>
      <text y="${w*0.105}" font-family="Pretendard, sans-serif" font-weight="500"
            font-size="${w*0.022}" fill="white" opacity="0.78">${esc(event.venue || '')}</text>
    </g>

    <text x="${w/2}" y="${h - 22}" text-anchor="middle"
          font-family="Pretendard, sans-serif" font-size="${w*0.018}" fill="white" opacity="0.6">
      ${esc(event.contact || '문의처')} · ${esc(event.hashtag || '')}
    </text>

    ${logoBlock(logoPos, w, h, '#fff', color.accent)}
  `;
}

// ================================================================
// T05 Recruitment — 친근한 둥근 형태 + 체크리스트
// ================================================================
function layoutT05(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  const titleBase = w * 0.092;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || '모집', 14);

  // 상단 둥근 마스크 영역 — 부드러운 헤더
  const headerH = h * 0.34;
  const radius = w * 0.5;

  const checks = [
    { l: '일시', v: formatRange(event.startAt, event.endAt) },
    { l: '장소', v: event.venue || '-' },
    { l: '대상', v: event.audience || '누구나' },
    { l: '주최', v: event.host || '교육혁신원' },
  ];

  return `
    <!-- 둥근 헤더 마스크 -->
    <defs>
      <clipPath id="t5-head">
        <path d="M0,0 L${w},0 L${w},${headerH - 32}
                 Q${w/2},${headerH + radius*0.18} 0,${headerH - 32} Z"/>
      </clipPath>
    </defs>
    <g clip-path="url(#t5-head)">
      <svg width="${w}" height="${headerH + 40}" viewBox="0 0 ${w} ${headerH + 40}">
        ${imageDef(image, 'g5-img', w, headerH + 40)}
      </svg>
      <rect width="${w}" height="${headerH + 40}" fill="rgba(15,30,55,0.25)"/>
    </g>

    <!-- 큰 원형 brand mark -->
    <g transform="translate(${w*0.5}, ${headerH - 30})">
      <circle cx="0" cy="0" r="${w*0.11}" fill="${color.bg}"/>
      <circle cx="0" cy="0" r="${w*0.085}" fill="${color.accent}"/>
      <text y="${w*0.025}" text-anchor="middle"
            font-family="Pretendard, sans-serif" font-weight="800"
            font-size="${w*0.05}" fill="${color.ink}">모집</text>
    </g>

    <!-- 상단 친근한 카피 -->
    <text x="${w/2}" y="${headerH*0.5}" text-anchor="middle"
          font-family="Bodoni Moda, serif" font-style="italic"
          font-size="${w*0.05}" fill="white">we&apos;re looking for</text>

    <!-- 제목 -->
    <g transform="translate(${w/2}, ${headerH + w*0.13})" text-anchor="middle">
      ${titleLines.slice(0,2).map((line, i) => `
        <text y="${i * titleSize * 1.05}"
              font-family="Pretendard, sans-serif" font-weight="800"
              font-size="${titleSize}" fill="${color.ink}" letter-spacing="-0.025em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 체크리스트 -->
    <g transform="translate(${w*0.1}, ${headerH + w*0.32})">
      <rect x="${-w*0.02}" y="${-w*0.025}" width="${w*0.84}" height="${w*0.4}" rx="${w*0.04}"
            fill="${color.ink}" opacity="0.04"/>
      ${checks.map((c, i) => {
        const row = i * w*0.085;
        return `
        <g transform="translate(0, ${row})">
          <!-- 체크박스 -->
          <rect x="0" y="0" width="${w*0.05}" height="${w*0.05}" rx="${w*0.012}" fill="${color.accent}"/>
          <path d="M${w*0.012} ${w*0.025} l${w*0.012} ${w*0.012} l${w*0.022} -${w*0.022}"
                stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="${w*0.078}" y="${w*0.022}"
                font-family="Pretendard, sans-serif" font-size="${w*0.018}" font-weight="700"
                fill="${color.ink}" opacity="0.5" letter-spacing="2">${c.l.toUpperCase()}</text>
          <text x="${w*0.078}" y="${w*0.05}"
                font-family="Pretendard, sans-serif" font-size="${w*0.024}" font-weight="700"
                fill="${color.ink}">${esc(c.v)}</text>
        </g>`;
      }).join('')}
    </g>

    <!-- CTA 풋 -->
    <g transform="translate(${w/2}, ${h - w*0.06})" text-anchor="middle">
      <rect x="${-w*0.28}" y="${-w*0.035}" width="${w*0.56}" height="${w*0.075}" rx="${w*0.038}"
            fill="${color.ink}"/>
      <text y="${w*0.018}" font-family="Pretendard, sans-serif" font-weight="800"
            font-size="${w*0.024}" fill="${color.accent}" letter-spacing="2">신청하기 →</text>
    </g>

    ${logoBlock(logoPos, w, h, '#fff', color.accent)}
  `;
}

// ================================================================
// T06 Festival — 콜라주 비대칭 + 그레인 + 핸드라이팅 세리프
// ================================================================
function layoutT06(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;
  const hueA = image?.hueA ?? 280;
  const hueB = image?.hueB ?? 340;

  const titleBase = w * 0.13;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || 'Festival', 8);

  return `
    <defs>
      <linearGradient id="g6-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%"   stop-color="hsl(${hueA}, 88%, 70%)"/>
        <stop offset="40%"  stop-color="hsl(${hueA}, 80%, 55%)"/>
        <stop offset="75%"  stop-color="hsl(${hueB}, 75%, 42%)"/>
        <stop offset="100%" stop-color="hsl(${(hueB+20)%360}, 70%, 28%)"/>
      </linearGradient>
      ${grainFilter('g6-grain', 1.2)}
    </defs>

    <!-- 풀블리드 그라데이션 -->
    <rect width="${w}" height="${h}" fill="url(#g6-bg)"/>

    <!-- 콜라주 요소들 (비대칭) -->
    <!-- 큰 사각 (기울어진) -->
    <rect x="${w*0.55}" y="${h*0.08}" width="${w*0.42}" height="${h*0.28}"
          fill="${color.accent}" opacity="0.92"
          transform="rotate(-4 ${w*0.76} ${h*0.22})"/>
    <!-- 가는 외곽 사각 -->
    <rect x="${w*0.05}" y="${h*0.04}" width="${w*0.36}" height="${h*0.18}"
          fill="none" stroke="white" stroke-width="2" stroke-opacity="0.5"
          transform="rotate(2 ${w*0.23} ${h*0.13})"/>
    <!-- 큰 흰 원 (하단 좌측) -->
    <circle cx="${w*0.18}" cy="${h*0.62}" r="${w*0.16}" fill="white" opacity="0.18"/>
    <circle cx="${w*0.18}" cy="${h*0.62}" r="${w*0.08}" fill="white" opacity="0.32"/>
    <!-- 작은 accent 도트들 -->
    <circle cx="${w*0.92}" cy="${h*0.5}" r="${w*0.04}" fill="${color.accent}"/>
    <circle cx="${w*0.88}" cy="${h*0.92}" r="${w*0.025}" fill="white"/>
    <!-- 점선 -->
    <path d="M${w*0.08} ${h*0.86} Q${w*0.4} ${h*0.92} ${w*0.7} ${h*0.86}"
          stroke="white" stroke-width="2" stroke-dasharray="4 6" fill="none" stroke-opacity="0.6"/>

    <!-- 도트 매트릭스 -->
    ${dotMatrix(w, h, '#fff', 0.10)}

    <!-- 그레인 -->
    <rect width="${w}" height="${h}" filter="url(#g6-grain)" opacity="0.22" style="mix-blend-mode:overlay"/>

    <!-- 핸드라이팅 풍 세리프 보조 카피 -->
    <text x="${w*0.07}" y="${h*0.3}" font-family="Bodoni Moda, serif" font-style="italic"
          font-weight="700" font-size="${w*0.075}" fill="white" opacity="0.92">festival ✦</text>

    <!-- 제목 (90% 화이트, 약간 두꺼운) -->
    <g transform="translate(${w*0.07}, ${h*0.45})">
      ${titleLines.slice(0,3).map((line, i) => `
        <text y="${i * titleSize * 1.0}" font-family="Pretendard, sans-serif"
              font-weight="900" font-size="${titleSize}" fill="white"
              letter-spacing="-0.04em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 하단 정보 (콜라주 라벨처럼) -->
    <g transform="translate(${w*0.07}, ${h*0.76})">
      <rect x="${-w*0.02}" y="${-w*0.025}" width="${w*0.6}" height="${w*0.16}" rx="${w*0.01}"
            fill="${color.ink}" opacity="0.45"/>
      <text y="${w*0.015}" font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.028}" fill="${color.accent}">when &amp; where</text>
      <text y="${w*0.052}" font-family="Pretendard, sans-serif" font-weight="700"
            font-size="${w*0.026}" fill="white">${esc(formatRange(event.startAt, event.endAt))}</text>
      <text y="${w*0.085}" font-family="Pretendard, sans-serif" font-weight="500"
            font-size="${w*0.022}" fill="white" opacity="0.9">${esc(event.venue || '-')}</text>
    </g>

    <text x="${w*0.07}" y="${h - 22}" font-family="Pretendard, sans-serif" font-weight="700"
          font-size="${w*0.024}" fill="${color.accent}">${esc(event.hashtag || '#festival')}</text>

    ${logoBlock(logoPos, w, h, '#fff', color.accent)}
  `;
}

// ================================================================
// T07 Online — 디지털 UI + 라이브 뱃지 + 카드 안 정보
// ================================================================
function layoutT07(ctx) {
  const { event, image, color, w, h, logoPos } = ctx;

  const titleBase = w * 0.10;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || 'Online Event', 14);

  // 다크 그라데이션 백그라운드 (브랜드 ink 기반)
  return `
    <defs>
      <linearGradient id="g7-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%"   stop-color="#162640"/>
        <stop offset="40%"  stop-color="#0F1A2B"/>
        <stop offset="100%" stop-color="#06101D"/>
      </linearGradient>
      <linearGradient id="g7-card" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stop-color="rgba(255,255,255,0.06)"/>
        <stop offset="100%" stop-color="rgba(255,255,255,0.02)"/>
      </linearGradient>
      <pattern id="g7-grid" width="32" height="32" patternUnits="userSpaceOnUse">
        <path d="M32 0 L0 0 0 32" fill="none" stroke="rgba(120,180,255,0.08)" stroke-width="1"/>
      </pattern>
    </defs>

    <rect width="${w}" height="${h}" fill="url(#g7-bg)"/>
    <rect width="${w}" height="${h}" fill="url(#g7-grid)"/>

    <!-- 회로 라인 데코 -->
    <g stroke="rgba(120,180,255,0.18)" stroke-width="1" fill="none">
      <path d="M0,${h*0.18} L${w*0.35},${h*0.18} L${w*0.35},${h*0.32} L${w*0.7},${h*0.32}"/>
      <path d="M${w},${h*0.62} L${w*0.65},${h*0.62} L${w*0.65},${h*0.74} L${w*0.3},${h*0.74}"/>
      <circle cx="${w*0.35}" cy="${h*0.32}" r="3" fill="rgba(120,180,255,0.6)"/>
      <circle cx="${w*0.65}" cy="${h*0.74}" r="3" fill="rgba(120,180,255,0.6)"/>
    </g>

    <!-- 살짝 빛나는 그라데이션 spot -->
    <defs>
      <radialGradient id="g7-spot" cx="80%" cy="20%" r="60%">
        <stop offset="0%" stop-color="rgba(80,160,255,0.32)"/>
        <stop offset="100%" stop-color="rgba(80,160,255,0)"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g7-spot)"/>

    <!-- 라이브 뱃지 -->
    <g transform="translate(${w - w*0.27}, ${w*0.07})">
      <rect width="${w*0.22}" height="${w*0.07}" rx="${w*0.035}"
            fill="rgba(255,255,255,0.08)" stroke="${color.accent}" stroke-width="1.5"/>
      <circle cx="${w*0.03}" cy="${w*0.035}" r="${w*0.012}" fill="#FF4D5E"/>
      <circle cx="${w*0.03}" cy="${w*0.035}" r="${w*0.022}" fill="#FF4D5E" opacity="0.25"/>
      <text x="${w*0.06}" y="${w*0.045}"
            font-family="Pretendard, sans-serif" font-weight="800"
            font-size="${w*0.024}" fill="white" letter-spacing="3">LIVE NOW</text>
    </g>

    <!-- 상단 라벨 (작은 도트들) -->
    <g transform="translate(${w*0.07}, ${h*0.18})">
      <circle cx="0" cy="0" r="3" fill="#FF6B7A"/>
      <circle cx="14" cy="0" r="3" fill="${color.accent}"/>
      <circle cx="28" cy="0" r="3" fill="#5BD68A"/>
      <text x="48" y="5" font-family="Pretendard, sans-serif" font-weight="700" letter-spacing="3"
            font-size="${w*0.022}" fill="rgba(180,210,255,0.85)">ONLINE · WEBINAR</text>
    </g>

    <!-- 제목 -->
    <g transform="translate(${w*0.07}, ${h*0.3})">
      ${titleLines.slice(0,3).map((line, i) => `
        <text y="${i * titleSize * 1.02}" font-family="Pretendard, sans-serif"
              font-weight="800" font-size="${titleSize}" fill="white"
              letter-spacing="-0.03em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 큰 카드 (정보 + QR) -->
    <g transform="translate(${w*0.07}, ${h*0.6})">
      <rect width="${w*0.86}" height="${h*0.28}" rx="${w*0.024}"
            fill="url(#g7-card)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <!-- 카드 상단 윈도우 토글 -->
      <g transform="translate(${w*0.03}, ${w*0.03})">
        <circle cx="0" cy="0" r="4" fill="rgba(255,255,255,0.25)"/>
        <circle cx="14" cy="0" r="4" fill="rgba(255,255,255,0.25)"/>
        <circle cx="28" cy="0" r="4" fill="rgba(255,255,255,0.25)"/>
      </g>
      <!-- 카드 컨텐츠 -->
      <g transform="translate(${w*0.04}, ${w*0.08})">
        ${infoLine(0, 0, iconCalendar, formatRange(event.startAt, event.endAt), 'rgba(220,235,255,0.95)', w*0.022)}
        ${infoLine(0, w*0.05, iconPin, event.venue || '온라인 (Zoom)', 'rgba(220,235,255,0.95)', w*0.022)}
        <text y="${w*0.115}" font-family="Pretendard, sans-serif" font-size="${w*0.018}"
              fill="rgba(180,210,255,0.7)">접속 링크는 우측 QR로 확인하세요.</text>
        <!-- accent CTA -->
        <g transform="translate(0, ${w*0.14})">
          <rect width="${w*0.22}" height="${w*0.05}" rx="${w*0.025}" fill="${color.accent}"/>
          <text x="${w*0.11}" y="${w*0.034}" text-anchor="middle"
                font-family="Pretendard, sans-serif" font-weight="800"
                font-size="${w*0.02}" fill="${color.ink}" letter-spacing="2">JOIN →</text>
        </g>
      </g>
      ${qrPlaceholder(w*0.66, w*0.05, w*0.18, BI_INK)}
    </g>

    <text x="${w*0.07}" y="${h - 22}" font-family="Bodoni Moda, serif" font-style="italic"
          font-size="${w*0.022}" fill="rgba(180,210,255,0.6)">
      ${esc(event.host || '교육혁신원')} · ${esc(event.contact || '')}
    </text>

    ${logoBlock(logoPos, w, h, '#fff', color.accent)}
  `;
}

// ================================================================
// T08 Announcement — 무채색 정돈된 공지 + 좌측 컬러 띠
// ================================================================
function layoutT08(ctx) {
  const { event, color, w, h, logoPos } = ctx;

  const titleBase = w * 0.082;
  const titleSize = autoTitleFontSize(event.title, titleBase);
  const titleLines = wrapByChars(event.title || '공지', 18);
  const subLines = wrapByChars(event.subtitle, 32).slice(0, 3);

  const stripW = w * 0.08;

  return `
    <!-- 좌측 컬러 띠 -->
    <rect x="0" y="0" width="${stripW}" height="${h}" fill="${color.accent}"/>
    <text x="${stripW/2}" y="${h*0.5}" text-anchor="middle"
          font-family="Pretendard, sans-serif" font-weight="900" letter-spacing="6"
          font-size="${w*0.035}" fill="white"
          transform="rotate(-90 ${stripW/2} ${h*0.5})">NOTICE · 공지</text>

    <!-- 상단 정보 줄 (날짜번호 + 분류) -->
    <g transform="translate(${stripW + w*0.05}, ${h*0.08})">
      <text font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.028}" fill="${color.ink}" opacity="0.55">Announcement</text>
      <line x1="0" y1="${w*0.025}" x2="${w*0.18}" y2="${w*0.025}" stroke="${color.ink}" stroke-width="2"/>
      <text y="${w*0.06}" font-family="Pretendard, sans-serif" font-weight="700"
            font-size="${w*0.02}" fill="${color.ink}" letter-spacing="3" opacity="0.75">${esc(event.host || '교육혁신원')}</text>
    </g>

    <!-- 큰 깨끗한 타이틀 (단색 ink) -->
    <g transform="translate(${stripW + w*0.05}, ${h*0.22})">
      ${titleLines.slice(0,4).map((line, i) => `
        <text y="${i * titleSize * 1.08}" font-family="Pretendard, sans-serif"
              font-weight="800" font-size="${titleSize}" fill="${color.ink}"
              letter-spacing="-0.025em">${esc(line)}</text>
      `).join('')}
    </g>

    <!-- 본문 -->
    ${subLines.length ? `
      <g transform="translate(${stripW + w*0.05}, ${h*0.5})">
        ${subLines.map((line, i) => `
          <text y="${i * w*0.04}" font-family="Pretendard, sans-serif"
                font-weight="500" font-size="${w*0.026}" fill="${color.ink}" opacity="0.78">${esc(line)}</text>
        `).join('')}
      </g>
    ` : ''}

    <!-- 룰선 + 정돈된 정보 블록 -->
    <line x1="${stripW + w*0.05}" y1="${h*0.66}" x2="${w*0.95}" y2="${h*0.66}"
          stroke="${color.ink}" stroke-opacity="0.18"/>

    <g transform="translate(${stripW + w*0.05}, ${h*0.7})">
      <text font-family="Pretendard, sans-serif" font-weight="700" letter-spacing="3"
            font-size="${w*0.018}" fill="${color.ink}" opacity="0.55">일시</text>
      <text y="${w*0.045}" font-family="Pretendard, sans-serif" font-weight="600"
            font-size="${w*0.024}" fill="${color.ink}">${esc(formatRange(event.startAt, event.endAt))}</text>
    </g>
    <g transform="translate(${stripW + w*0.05}, ${h*0.78})">
      <text font-family="Pretendard, sans-serif" font-weight="700" letter-spacing="3"
            font-size="${w*0.018}" fill="${color.ink}" opacity="0.55">장소</text>
      <text y="${w*0.045}" font-family="Pretendard, sans-serif" font-weight="600"
            font-size="${w*0.024}" fill="${color.ink}">${esc(event.venue || '-')}</text>
    </g>
    <g transform="translate(${w*0.55}, ${h*0.7})">
      <text font-family="Pretendard, sans-serif" font-weight="700" letter-spacing="3"
            font-size="${w*0.018}" fill="${color.ink}" opacity="0.55">대상</text>
      <text y="${w*0.045}" font-family="Pretendard, sans-serif" font-weight="600"
            font-size="${w*0.024}" fill="${color.ink}">${esc(event.audience || '-')}</text>
    </g>

    <line x1="${stripW + w*0.05}" y1="${h*0.9}" x2="${w*0.95}" y2="${h*0.9}"
          stroke="${color.ink}" stroke-opacity="0.18"/>
    <text x="${stripW + w*0.05}" y="${h - 22}" font-family="Pretendard, sans-serif"
          font-size="${w*0.02}" fill="${color.ink}" opacity="0.6">
      문의 ${esc(event.contact || '-')}
    </text>

    ${logoBlock(logoPos === 'tl' ? 'tr' : logoPos, w, h, color.ink, color.accent)}
  `;
}

// ================================================================
// 가로 배너 (banner-h) — 템플릿별 ACCENT 유지
// ================================================================
function layoutHorizontal(tpl, ctx) {
  const { event, image, color, w, h, logoPos } = ctx;
  const id = tpl.id;
  const accent = color.accent;
  const titleSize = autoTitleFontSize(event.title, h * 0.11);
  const titleLines = wrapByChars(event.title || '행사 제목', 10).slice(0, 2);

  // 템플릿별 좌측 비주얼 분기
  const leftW = w * 0.42;

  let leftVisual = '';
  if (id === 'T04') {
    // Competition: full bleed dark image
    leftVisual = `
      <g>${imageDef(image, 'gh-img', w, h)}</g>
      <rect width="${w}" height="${h}" fill="rgba(0,0,0,0.55)"/>
    `;
  } else if (id === 'T06') {
    // Festival: gradient + collage
    const hA = image?.hueA ?? 280;
    const hB = image?.hueB ?? 340;
    leftVisual = `
      <defs>
        <linearGradient id="gh-fest" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="hsl(${hA}, 88%, 70%)"/>
          <stop offset="100%" stop-color="hsl(${hB}, 75%, 38%)"/>
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#gh-fest)"/>
      <circle cx="${w*0.85}" cy="${h*0.25}" r="${h*0.22}" fill="${accent}" opacity="0.85"/>
      <circle cx="${w*0.12}" cy="${h*0.75}" r="${h*0.18}" fill="white" opacity="0.18"/>
      ${dotMatrix(w, h, '#fff', 0.1)}
    `;
  } else if (id === 'T07') {
    leftVisual = `
      <defs>
        <linearGradient id="gh-on" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#162640"/>
          <stop offset="100%" stop-color="#06101D"/>
        </linearGradient>
        <pattern id="gh-grid" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M28 0 L0 0 0 28" fill="none" stroke="rgba(120,180,255,0.08)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#gh-on)"/>
      <rect width="${w}" height="${h}" fill="url(#gh-grid)"/>
    `;
  } else if (id === 'T08') {
    leftVisual = `<rect width="${w}" height="${h}" fill="${color.bg}"/>`;
  } else {
    // T01/T02/T03/T05: 좌측 이미지 + 정보 영역
    leftVisual = `
      <g>
        <svg width="${leftW}" height="${h}" viewBox="0 0 ${leftW} ${h}">
          ${imageDef(image, 'gh-img', leftW, h)}
        </svg>
      </g>
      <rect x="${leftW}" y="0" width="${w - leftW}" height="${h}" fill="${color.bg}"/>
    `;
  }

  // 텍스트 시작 X
  const tx = (id === 'T04' || id === 'T06' || id === 'T07') ? w*0.05 : leftW + h*0.07;

  // 텍스트 색
  const dark = (id === 'T04' || id === 'T06' || id === 'T07' || color.bg === '#0F1A2B');
  const textColor = dark ? '#fff' : color.ink;

  // T08: 좌측 컬러 띠
  const noticeStrip = id === 'T08' ? `
    <rect x="0" y="0" width="${w*0.06}" height="${h}" fill="${accent}"/>
    <text x="${w*0.03}" y="${h/2}" text-anchor="middle"
          font-family="Pretendard, sans-serif" font-weight="900" letter-spacing="4"
          font-size="${h*0.045}" fill="white"
          transform="rotate(-90 ${w*0.03} ${h/2})">NOTICE</text>
  ` : '';

  // 라벨 텍스트
  const labels = {
    T01: 'Academic Seminar',
    T02: 'Invited Lecture',
    T03: 'Workshop',
    T04: 'Open Competition',
    T05: 'Recruitment',
    T06: 'festival ✦',
    T07: 'Online Webinar',
    T08: 'Announcement',
  };
  const eyebrow = labels[id] || tpl.name;

  const titleXAdjust = id === 'T08' ? w*0.09 : tx;
  const finalTx = id === 'T08' ? w*0.09 : tx;

  return `
    ${leftVisual}
    ${noticeStrip}

    <g transform="translate(${finalTx}, ${h*0.22})">
      <text font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${h*0.05}" fill="${accent}">${esc(eyebrow)}</text>
    </g>

    <g transform="translate(${finalTx}, ${h*0.4})">
      ${titleLines.map((line, i) => `
        <text y="${i * titleSize * 1.05}" font-family="Pretendard, sans-serif"
              font-weight="800" font-size="${titleSize}" fill="${textColor}"
              letter-spacing="-0.03em">${esc(line)}</text>
      `).join('')}
    </g>

    <g transform="translate(${finalTx}, ${h*0.76})">
      ${infoLine(0, 0, iconCalendar, formatRange(event.startAt, event.endAt), textColor, h*0.034)}
      ${infoLine(0, h*0.07, iconPin, event.venue || '-', textColor, h*0.034)}
    </g>

    ${id !== 'T04' && id !== 'T08' ? qrPlaceholder(w - h*0.26, h*0.6, h*0.28, dark ? '#fff' : color.ink) : ''}

    ${logoBlock(logoPos, w, h, dark ? '#fff' : color.ink, color.accent)}
  `;
}

// ================================================================
// 정사각 (ig-1x1) — 템플릿별 차별화 유지
// ================================================================
function layoutSquare(tpl, ctx) {
  const { event, image, color, w, h, logoPos } = ctx;
  const id = tpl.id;
  const titleSize = autoTitleFontSize(event.title, w * 0.11);
  const titleLines = wrapByChars(event.title || '행사 제목', 9);

  const labels = {
    T01: 'Academic Seminar',
    T02: 'Invited Lecture',
    T03: 'Workshop',
    T04: 'Challenge',
    T05: 'Recruitment',
    T06: 'festival ✦',
    T07: 'Live Online',
    T08: 'Notice',
  };
  const eyebrow = labels[id] || tpl.tone.split(' · ')[0];

  // 템플릿별 백그라운드 분기
  let bg = '';
  let textColor = '#fff';
  let isLightTheme = false;

  if (id === 'T01' || id === 'T08') {
    // 라이트 톤
    isLightTheme = true;
    textColor = color.ink;
    bg = `
      <rect width="${w}" height="${h}" fill="${color.bg}"/>
      ${id === 'T01' ? `
        <line x1="${w*0.08}" y1="${h*0.13}" x2="${w*0.92}" y2="${h*0.13}" stroke="${color.ink}" stroke-opacity="0.15"/>
        <line x1="${w*0.08}" y1="${h*0.87}" x2="${w*0.92}" y2="${h*0.87}" stroke="${color.ink}" stroke-opacity="0.15"/>
      ` : `
        <rect x="0" y="0" width="${w*0.09}" height="${h}" fill="${color.accent}"/>
      `}
    `;
  } else if (id === 'T06') {
    const hA = image?.hueA ?? 280;
    const hB = image?.hueB ?? 340;
    bg = `
      <defs>
        <linearGradient id="sq6" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="hsl(${hA},88%,70%)"/>
          <stop offset="100%" stop-color="hsl(${hB},75%,35%)"/>
        </linearGradient>
        ${grainFilter('sq6-grain', 1.2)}
      </defs>
      <rect width="${w}" height="${h}" fill="url(#sq6)"/>
      <circle cx="${w*0.85}" cy="${h*0.2}" r="${w*0.2}" fill="${color.accent}" opacity="0.9"/>
      <circle cx="${w*0.12}" cy="${h*0.78}" r="${w*0.1}" fill="white" opacity="0.2"/>
      ${dotMatrix(w, h, '#fff', 0.1)}
      <rect width="${w}" height="${h}" filter="url(#sq6-grain)" opacity="0.22" style="mix-blend-mode:overlay"/>
    `;
  } else if (id === 'T07') {
    bg = `
      <defs>
        <linearGradient id="sq7" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#162640"/>
          <stop offset="100%" stop-color="#06101D"/>
        </linearGradient>
        <pattern id="sq7-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0 L0 0 0 32" fill="none" stroke="rgba(120,180,255,0.08)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#sq7)"/>
      <rect width="${w}" height="${h}" fill="url(#sq7-grid)"/>
      <!-- live badge -->
      <g transform="translate(${w - w*0.27}, ${w*0.06})">
        <rect width="${w*0.22}" height="${w*0.07}" rx="${w*0.035}"
              fill="rgba(255,255,255,0.08)" stroke="${color.accent}" stroke-width="1.5"/>
        <circle cx="${w*0.03}" cy="${w*0.035}" r="${w*0.012}" fill="#FF4D5E"/>
        <text x="${w*0.06}" y="${w*0.045}"
              font-family="Pretendard, sans-serif" font-weight="800"
              font-size="${w*0.024}" fill="white" letter-spacing="3">LIVE NOW</text>
      </g>
    `;
  } else {
    // T02 Lecture, T03 Workshop, T04 Competition, T05 Recruit: 어두운 이미지 풀블리드
    bg = `
      <g>${imageDef(image, 'sq-img', w, h)}</g>
      <rect width="${w}" height="${h}" fill="rgba(0,0,0,${id === 'T04' ? 0.6 : 0.5})"/>
      <defs>
        <radialGradient id="sq-vig" cx="50%" cy="50%" r="70%">
          <stop offset="60%" stop-color="rgba(0,0,0,0)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0.6)"/>
        </radialGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#sq-vig)"/>
    `;
    if (id === 'T03') {
      // diagonal accent band
      bg += `<polygon points="0,${h*0.62} ${w},${h*0.45} ${w},${h*0.55} 0,${h*0.72}" fill="${color.accent}" opacity="0.92"/>`;
    }
    if (id === 'T05') {
      // 큰 원형 brand mark
      bg += `
        <circle cx="${w/2}" cy="${h*0.28}" r="${w*0.12}" fill="${color.bg}"/>
        <circle cx="${w/2}" cy="${h*0.28}" r="${w*0.09}" fill="${color.accent}"/>
        <text x="${w/2}" y="${h*0.305}" text-anchor="middle"
              font-family="Pretendard, sans-serif" font-weight="800"
              font-size="${w*0.05}" fill="${color.ink}">모집</text>
      `;
    }
  }

  const labelOffset = id === 'T08' ? w*0.13 : (id === 'T01' ? w*0.08 : w*0.07);

  return `
    ${bg}

    <g transform="translate(${labelOffset}, ${id === 'T01' ? h*0.22 : (isLightTheme ? h*0.18 : h*0.22)})">
      <text font-family="Bodoni Moda, serif" font-style="italic"
            font-size="${w*0.045}" fill="${color.accent}">${esc(eyebrow)}</text>
    </g>

    <g transform="translate(${labelOffset}, ${id === 'T01' ? h*0.4 : (isLightTheme ? h*0.32 : h*0.5)})">
      ${titleLines.slice(0,3).map((line, i) => `
        <text y="${i * titleSize * 1.02}"
              font-family="${id === 'T01' ? 'Bodoni Moda, serif' : 'Pretendard, sans-serif'}"
              font-weight="${id === 'T01' ? '700' : '800'}"
              font-size="${titleSize}" fill="${textColor}"
              letter-spacing="-0.03em">${esc(line)}</text>
      `).join('')}
    </g>

    <g transform="translate(${labelOffset}, ${h*0.74})">
      <text font-family="Pretendard, sans-serif" font-weight="700"
            font-size="${w*0.028}" fill="${textColor}">${esc(formatRange(event.startAt, event.endAt))}</text>
      <text y="${w*0.045}" font-family="Pretendard, sans-serif" font-weight="500"
            font-size="${w*0.024}" fill="${textColor}" opacity="0.85">${esc(event.venue || '-')}</text>
    </g>

    <text x="${labelOffset}" y="${h - 20}" 
          font-family="Pretendard, sans-serif" font-size="${w*0.02}" fill="${textColor}" opacity="0.65">
      ${esc(event.hashtag || event.host || '')}
    </text>

    ${logoBlock(logoPos, w, h, isLightTheme ? color.ink : '#fff', color.accent)}
  `;
}

// ----------------------------------------------------------------
// 라이브러리/스타일 썸네일 (Step3에서 사용)
// ----------------------------------------------------------------
export function renderImageSwatch(image, w = 160, h = 160) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
      ${imageDef(image, `sw-${image.id}`, w, h)}
    </svg>
  `;
}

export function getViewport(sizeCode) {
  return VIEWPORT[sizeCode] || VIEWPORT['a4-p'];
}

export function getSizeMeta(sizeCode) {
  return SIZES.find(s => s.code === sizeCode) || SIZES[0];
}
