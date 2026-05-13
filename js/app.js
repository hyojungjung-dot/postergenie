// 위저드 + 라우팅 + 상태 관리
// ----------------------------------------------------------------
// 해시 라우팅: #/step1 ~ #/step4, #/result
// 상태(state)는 단일 객체에 보관하고, 변경 시 render() 호출
// ----------------------------------------------------------------

import {
  TEMPLATES, SIZES, STYLE_PRESETS, LIBRARY, LIB_CATEGORIES,
  COLOR_VARIANTS, LOGO_POSITIONS, FORMATS, DEFAULT_EVENT,
} from './data.js';
import { renderPoster, renderImageSwatch, getViewport, getSizeMeta } from './preview.js';

// ============= 상태 =============
const state = {
  step: 1,
  event: { ...DEFAULT_EVENT },
  templateId: 'T01',
  imageId: null,
  imageTab: 'ai',
  styleSel: 'minimal',
  aiKeyword: '',
  aiResults: [],
  aiLoading: false,
  libCat: 'all',
  sizes: ['a4-p', 'ig-1x1'],
  format: 'PNG',
  colorId: 'brand',
  logoPos: 'tl',
  previewSize: 'a4-p',
  resultActive: 'a4-p',
};

// ============= 토스트 =============
function toast(msg, type = 'default') {
  let host = document.querySelector('.toast-container');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toast-container';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span class="toast__icon">i</span><span>${msg}</span>`;
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 240);
  }, 2800);
}

// ============= DOM 헬퍼 =============
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ============= 라우팅 =============
const ROUTES = ['step1', 'step2', 'step3', 'step4', 'result'];

function getRoute() {
  const h = location.hash.replace('#/', '');
  return ROUTES.includes(h) ? h : 'step1';
}

function go(route) {
  location.hash = `#/${route}`;
}

window.addEventListener('hashchange', () => {
  syncStateFromRoute();
  render();
});

function syncStateFromRoute() {
  const r = getRoute();
  if (r === 'result') return;
  const idx = ROUTES.indexOf(r) + 1;
  state.step = idx;
}

// ============= 진입 =============
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('app-root')) return;
  syncStateFromRoute();
  render();
});

// ============= 렌더 메인 =============
function render() {
  const root = $('#app-root');
  if (!root) return;
  const r = getRoute();

  if (r === 'result') {
    root.innerHTML = renderResultPage();
    bindResult();
  } else {
    root.innerHTML = `
      ${renderStepper()}
      <div class="wizard">
        <div class="wizard__form">
          ${renderStep(state.step)}
          ${renderWizardNav()}
        </div>
        <aside class="wizard__preview">
          ${renderPreviewBox()}
        </aside>
      </div>
      ${renderOverlay()}
    `;
    bindStep(state.step);
    bindNav();
    bindOverlay();
  }
}

// ============= 스테퍼 =============
function renderStepper() {
  const labels = [
    { n: 1, sub: 'INFO',     label: '행사 정보' },
    { n: 2, sub: 'TEMPLATE', label: '템플릿' },
    { n: 3, sub: 'IMAGE',    label: '이미지' },
    { n: 4, sub: 'EXPORT',   label: '미리보기 & 출력' },
  ];
  return `
    <div class="container">
      <div class="stepper">
        ${labels.map((s, i) => {
          const isActive = state.step === s.n;
          const isDone   = state.step > s.n;
          const cls = `step ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`;
          return `
            ${i > 0 ? '<span class="step__bar"></span>' : ''}
            <div class="${cls}" data-go="step${s.n}">
              <span class="step__num">${isDone ? '✓' : s.n}</span>
              <div class="stack">
                <span class="step__sub">Step 0${s.n}</span>
                <span class="step__label">${s.label}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function bindStepper() {
  $$('.step').forEach(el => {
    el.addEventListener('click', () => {
      const dest = el.dataset.go;
      if (dest) go(dest);
    });
  });
}

// ============= 위저드 네비 =============
function renderWizardNav() {
  const nextLabel = state.step === 4 ? '포스터 생성' : '다음 단계';
  return `
    <div class="wizard__nav">
      <button class="btn btn--ghost" id="prev-btn"
              ${state.step === 1 ? 'disabled' : ''}>← 이전</button>
      <button class="btn btn--primary" id="next-btn">
        ${nextLabel} <span class="arrow">→</span>
      </button>
    </div>
  `;
}

function bindNav() {
  bindStepper();
  $('#prev-btn')?.addEventListener('click', () => {
    if (state.step > 1) go(`step${state.step - 1}`);
  });
  $('#next-btn')?.addEventListener('click', () => {
    if (state.step === 4) {
      runRender();
      return;
    }
    if (!validateStep(state.step)) return;
    go(`step${state.step + 1}`);
  });
}

function validateStep(step) {
  if (step === 1) {
    const e = state.event;
    if (!e.title?.trim())   { toast('행사명을 입력해 주세요.', 'error'); return false; }
    if (!e.startAt)         { toast('시작 일시를 입력해 주세요.', 'error'); return false; }
    if (!e.venue?.trim())   { toast('장소를 입력해 주세요.', 'error'); return false; }
    if (!e.contact?.trim()) { toast('문의처를 입력해 주세요.', 'error'); return false; }
  }
  if (step === 2 && !state.templateId) {
    toast('템플릿을 선택해 주세요.', 'error'); return false;
  }
  return true;
}

// ============= 단계별 렌더 =============
function renderStep(step) {
  if (step === 1) return renderStep1();
  if (step === 2) return renderStep2();
  if (step === 3) return renderStep3();
  if (step === 4) return renderStep4();
  return '';
}

function bindStep(step) {
  if (step === 1) bindStep1();
  if (step === 2) bindStep2();
  if (step === 3) bindStep3();
  if (step === 4) bindStep4();
}

// ---------------- Step 1: 행사 정보 ----------------
function renderStep1() {
  const e = state.event;
  const titleLen = (e.title || '').length;
  const titleWarn = titleLen > 20;
  return `
    <header class="wizard__form-head">
      <h1>행사 정보를 입력하세요</h1>
      <p>입력하는 즉시 우측 미리보기에 반영됩니다. 필수 항목은 <span style="color:var(--brand-accent)">*</span> 표시.</p>
    </header>

    <section class="form-group">
      <h3 class="form-group__title">기본 정보</h3>
      <div class="field form-group__span2">
        <label class="field__label" for="f-title">행사명<span class="req">*</span></label>
        <input class="input" id="f-title" data-field="title" value="${attr(e.title)}" placeholder="예: 교육혁신 콜로키움 2026" maxlength="40"/>
        <div class="row row--between">
          <span class="field__hint">한 줄로 임팩트 있게 작성하면 더 잘 어울려요.</span>
          <span class="field__counter ${titleWarn ? 'warn' : ''}">${titleLen} / 권장 20자</span>
        </div>
      </div>
      <div class="field form-group__span2">
        <label class="field__label" for="f-sub">부제</label>
        <input class="input" id="f-sub" data-field="subtitle" value="${attr(e.subtitle)}" placeholder="행사를 한 문장으로 설명해 주세요"/>
      </div>
    </section>

    <section class="form-group">
      <h3 class="form-group__title">일시 · 장소</h3>
      <div class="field">
        <label class="field__label" for="f-start">시작 일시<span class="req">*</span></label>
        <input class="input" type="datetime-local" id="f-start" data-field="startAt" value="${attr(e.startAt)}"/>
      </div>
      <div class="field">
        <label class="field__label" for="f-end">종료 일시</label>
        <input class="input" type="datetime-local" id="f-end" data-field="endAt" value="${attr(e.endAt)}"/>
      </div>
      <div class="field form-group__span2">
        <label class="field__label" for="f-venue">장소<span class="req">*</span></label>
        <input class="input" id="f-venue" data-field="venue" value="${attr(e.venue)}" placeholder="예: 교육혁신관 401호 또는 Zoom"/>
      </div>
    </section>

    <section class="form-group">
      <h3 class="form-group__title">대상 · 운영</h3>
      <div class="field">
        <label class="field__label" for="f-aud">대상</label>
        <input class="input" id="f-aud" data-field="audience" value="${attr(e.audience)}" placeholder="예: 교수자 및 대학원생"/>
      </div>
      <div class="field">
        <label class="field__label" for="f-host">주최</label>
        <input class="input" id="f-host" data-field="host" value="${attr(e.host)}" placeholder="예: 교육혁신원"/>
      </div>
      <div class="field">
        <label class="field__label" for="f-contact">문의처<span class="req">*</span></label>
        <input class="input" id="f-contact" data-field="contact" value="${attr(e.contact)}" placeholder="예: cti@univ.ac.kr"/>
      </div>
      <div class="field">
        <label class="field__label" for="f-apply">신청 링크</label>
        <input class="input" id="f-apply" data-field="applyUrl" value="${attr(e.applyUrl)}" placeholder="https://..."/>
      </div>
      <div class="field form-group__span2">
        <label class="field__label" for="f-tag">해시태그</label>
        <input class="input" id="f-tag" data-field="hashtag" value="${attr(e.hashtag)}" placeholder="#교육혁신원 #2026봄"/>
      </div>
    </section>
  `;
}

function bindStep1() {
  $$('[data-field]').forEach(el => {
    el.addEventListener('input', () => {
      state.event[el.dataset.field] = el.value;
      updatePreview();
      if (el.dataset.field === 'title') {
        const cnt = el.closest('.field').querySelector('.field__counter');
        const len = el.value.length;
        cnt.textContent = `${len} / 권장 20자`;
        cnt.classList.toggle('warn', len > 20);
      }
    });
  });
}

// ---------------- Step 2: 템플릿 선택 ----------------
function renderStep2() {
  return `
    <header class="wizard__form-head">
      <h1>템플릿을 선택하세요</h1>
      <p>입력하신 행사 정보가 미리 적용된 8종 디자인 중 하나를 골라 주세요.</p>
    </header>
    <div class="tpl-grid">
      ${TEMPLATES.map(t => {
        const sel = state.templateId === t.id;
        const svg = renderPoster({
          template: t, event: state.event, image: getCurrentImage(),
          color: getCurrentColor(), sizeCode: 'a4-p', logoPos: state.logoPos,
        });
        return `
          <article class="tpl-card ${sel ? 'is-selected' : ''}" data-tpl="${t.id}" tabindex="0">
            <div class="tpl-card__check">✓</div>
            <div class="tpl-card__frame">${svg}</div>
            <div class="tpl-card__meta">
              <div class="tpl-card__name">${t.id} · ${t.name}</div>
              <div class="tpl-card__tone">${t.tone}</div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function bindStep2() {
  $$('.tpl-card').forEach(el => {
    el.addEventListener('click', () => {
      state.templateId = el.dataset.tpl;
      render();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
    });
  });
}

// ---------------- Step 3: 이미지 선택 ----------------
function renderStep3() {
  return `
    <header class="wizard__form-head">
      <h1>대표 이미지를 선택하세요</h1>
      <p>AI로 생성하거나 큐레이션 라이브러리에서 고를 수 있습니다.</p>
    </header>

    <div class="tabs" role="tablist">
      <button class="tab ${state.imageTab === 'ai' ? 'is-active' : ''}" data-tab="ai">✨ AI 생성</button>
      <button class="tab ${state.imageTab === 'lib' ? 'is-active' : ''}" data-tab="lib">📚 라이브러리</button>
    </div>

    <div class="tab-panel ${state.imageTab === 'ai' ? 'is-active' : ''}" id="tab-ai">
      ${renderAITab()}
    </div>
    <div class="tab-panel ${state.imageTab === 'lib' ? 'is-active' : ''}" id="tab-lib">
      ${renderLibTab()}
    </div>
  `;
}

function renderAITab() {
  const chips = STYLE_PRESETS.map(p => `
    <button class="chip ${state.styleSel === p.id ? 'is-active' : ''}" data-style="${p.id}">${p.label}</button>
  `).join('');

  let resultsHTML = '';
  if (state.aiLoading) {
    resultsHTML = `
      <div class="image-grid">
        ${Array.from({length: 4}).map(() => `<div class="skeleton-card"></div>`).join('')}
      </div>
      <p class="text-muted" style="text-align:center;margin-top:14px;font-size:13px">AI가 ${state.aiKeyword || '컨셉'} 이미지를 생성하는 중...</p>
    `;
  } else if (state.aiResults.length) {
    resultsHTML = `
      <div class="image-grid">
        ${state.aiResults.map(img => `
          <div class="image-card ${state.imageId === img.id ? 'is-selected' : ''}" data-img="${img.id}">
            ${renderImageSwatch(img)}
          </div>
        `).join('')}
      </div>
    `;
  } else {
    resultsHTML = `
      <div class="empty-state" style="padding: 40px 20px">
        <div style="font-size:36px">✨</div>
        <h3>키워드와 스타일을 골라 생성해 보세요</h3>
        <p>입력한 행사 정보가 자동으로 프롬프트에 보강됩니다.</p>
      </div>
    `;
  }

  return `
    <div class="row row--gap-2" style="margin-bottom:14px">
      <input class="input" id="ai-kw" placeholder="예: 도서관, 따뜻한 빛, 책장" value="${attr(state.aiKeyword)}" style="flex:1"/>
      <button class="btn btn--ink" id="ai-gen">생성</button>
    </div>
    <div class="style-chips">${chips}</div>
    ${resultsHTML}
  `;
}

function renderLibTab() {
  const cats = LIB_CATEGORIES.map(c => `
    <button class="chip ${state.libCat === c.id ? 'is-active' : ''}" data-cat="${c.id}">${c.label}</button>
  `).join('');
  const filtered = state.libCat === 'all' ? LIBRARY : LIBRARY.filter(i => i.cat === state.libCat);
  return `
    <div class="style-chips">${cats}</div>
    <div class="image-grid">
      ${filtered.map(img => `
        <div class="image-card ${state.imageId === img.id ? 'is-selected' : ''}" data-img="${img.id}">
          ${renderImageSwatch(img)}
        </div>
      `).join('')}
    </div>
  `;
}

function bindStep3() {
  $$('.tab').forEach(el => {
    el.addEventListener('click', () => {
      state.imageTab = el.dataset.tab;
      render();
    });
  });
  $$('.chip[data-style]').forEach(el => {
    el.addEventListener('click', () => {
      state.styleSel = el.dataset.style;
      render();
    });
  });
  $$('.chip[data-cat]').forEach(el => {
    el.addEventListener('click', () => {
      state.libCat = el.dataset.cat;
      render();
    });
  });
  $('#ai-kw')?.addEventListener('input', (e) => { state.aiKeyword = e.target.value; });
  $('#ai-gen')?.addEventListener('click', () => {
    state.aiLoading = true;
    state.aiResults = [];
    render();
    setTimeout(() => {
      const stylePreset = STYLE_PRESETS.find(p => p.id === state.styleSel) || STYLE_PRESETS[0];
      state.aiResults = generateMockAI(state.aiKeyword, stylePreset);
      state.aiLoading = false;
      render();
      toast('AI 이미지 4장을 생성했어요.', 'success');
    }, 1800);
  });
  $$('.image-card').forEach(el => {
    el.addEventListener('click', () => {
      state.imageId = el.dataset.img;
      updatePreview();
      $$('.image-card').forEach(c => c.classList.toggle('is-selected', c.dataset.img === state.imageId));
    });
  });
}

function generateMockAI(keyword, style) {
  // 키워드와 스타일에서 의사 hue 계산
  const seed = (keyword.length * 13 + Date.now()) % 360;
  const patterns = ['mesh', 'wave', 'curves', 'rays', 'sun', 'flow'];
  return Array.from({ length: 4 }).map((_, i) => ({
    id: `AI-${Date.now()}-${i}`,
    title: `${keyword || 'concept'} ${i + 1}`,
    hueA: (style.hue + i * 25 + seed) % 360,
    hueB: (style.hue + 180 + i * 17) % 360,
    pattern: patterns[i % patterns.length],
  }));
}

// ---------------- Step 4: 미리보기 & 출력 ----------------
function renderStep4() {
  return `
    <header class="wizard__form-head">
      <h1>미리보기와 출력 옵션</h1>
      <p>여러 사이즈와 색상 변형을 한 번에 생성할 수 있습니다.</p>
    </header>

    <div class="size-tabs">
      ${SIZES.map(s => `
        <button class="size-tab ${state.previewSize === s.code ? 'is-active' : ''}" data-size="${s.code}">${s.name}</button>
      `).join('')}
    </div>
    <div class="preview-box" style="margin-bottom: 28px">
      <div class="preview-box__label">
        <span>${getSizeMeta(state.previewSize).name} · ${getSizeMeta(state.previewSize).w} × ${getSizeMeta(state.previewSize).h}</span>
        <span class="text-muted">미리보기</span>
      </div>
      ${renderPreviewFrame(state.previewSize, 380)}
    </div>

    <div class="option-section">
      <h4>출력 사이즈 (다중 선택)</h4>
      <div class="grid grid--2" style="gap:6px">
        ${SIZES.map(s => `
          <label class="checkbox">
            <input type="checkbox" data-osz="${s.code}" ${state.sizes.includes(s.code) ? 'checked' : ''}/>
            <span class="checkbox__label">${s.name}</span>
            <span class="checkbox__hint">${s.label}</span>
          </label>
        `).join('')}
      </div>
    </div>

    <div class="option-section">
      <h4>파일 포맷</h4>
      <div class="radio-pill-group">
        ${FORMATS.map(f => `
          <button class="radio-pill ${state.format === f ? 'is-active' : ''}" data-fmt="${f}">${f}</button>
        `).join('')}
      </div>
    </div>

    <div class="option-section">
      <h4>색상 변형</h4>
      <div class="color-swatch-row">
        ${COLOR_VARIANTS.map(c => `
          <button class="color-swatch ${state.colorId === c.id ? 'is-active' : ''}" data-cv="${c.id}">
            <span class="color-swatch__dot" style="background:linear-gradient(135deg, ${c.bg} 0%, ${c.bg} 50%, ${c.ink} 50%, ${c.ink} 100%); position:relative;">
              <span style="position:absolute;right:-3px;bottom:-3px;width:14px;height:14px;border-radius:999px;background:${c.accent};box-shadow:0 0 0 2px white"></span>
            </span>
            <span class="color-swatch__name">${c.name}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="option-section">
      <h4>로고 위치</h4>
      <div class="radio-pill-group">
        ${LOGO_POSITIONS.map(l => `
          <button class="radio-pill ${state.logoPos === l.id ? 'is-active' : ''}" data-lp="${l.id}">${l.name}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function bindStep4() {
  $$('.size-tab').forEach(el => {
    el.addEventListener('click', () => {
      state.previewSize = el.dataset.size;
      render();
    });
  });
  $$('[data-osz]').forEach(el => {
    el.addEventListener('change', () => {
      const v = el.dataset.osz;
      if (el.checked) {
        if (!state.sizes.includes(v)) state.sizes.push(v);
      } else {
        state.sizes = state.sizes.filter(s => s !== v);
      }
    });
  });
  $$('[data-fmt]').forEach(el => {
    el.addEventListener('click', () => {
      state.format = el.dataset.fmt;
      $$('[data-fmt]').forEach(b => b.classList.toggle('is-active', b.dataset.fmt === state.format));
    });
  });
  $$('[data-cv]').forEach(el => {
    el.addEventListener('click', () => {
      state.colorId = el.dataset.cv;
      render();
    });
  });
  $$('[data-lp]').forEach(el => {
    el.addEventListener('click', () => {
      state.logoPos = el.dataset.lp;
      render();
    });
  });
}

// ============= 미리보기 박스 =============
function renderPreviewBox() {
  return `
    <div class="preview-box">
      <div class="preview-box__label">
        <span>실시간 미리보기</span>
        <span>${getCurrentTemplate().id} · ${getSizeMeta(state.previewSize).name}</span>
      </div>
      ${renderPreviewFrame(state.previewSize, 360)}
      <div class="row row--gap-2" style="margin-top:14px;justify-content:center;flex-wrap:wrap">
        ${SIZES.map(s => `
          <button class="size-tab ${state.previewSize === s.code ? 'is-active' : ''}" data-prev-size="${s.code}">${s.name}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderPreviewFrame(sizeCode, maxWidth) {
  const v = getViewport(sizeCode);
  const ratio = v.h / v.w;
  const w = Math.min(maxWidth, 380);
  const h = Math.round(w * ratio);
  const svg = renderPoster({
    template: getCurrentTemplate(),
    event: state.event,
    image: getCurrentImage(),
    color: getCurrentColor(),
    sizeCode,
    logoPos: state.logoPos,
  });
  return `<div class="preview-frame" style="width:${w}px;height:${h}px">${svg}</div>`;
}

function updatePreview() {
  // sticky 미리보기 박스만 갱신 (Step1 입력 빈도 높음)
  const aside = $('.wizard__preview');
  if (!aside) return;
  aside.innerHTML = renderPreviewBox();
  $$('[data-prev-size]').forEach(el => {
    el.addEventListener('click', () => {
      state.previewSize = el.dataset.prevSize;
      updatePreview();
    });
  });
}

// ============= 렌더링 오버레이 (진행률) =============
function renderOverlay() {
  return `
    <div class="render-overlay" id="render-overlay">
      <div class="render-overlay__inner">
        <h3>포스터를 합성하는 중입니다</h3>
        <p>선택하신 ${state.sizes.length}개 사이즈를 동시에 생성하고 있어요.</p>
        <div class="progress-bar"><div class="progress-bar__fill" id="prog-fill" style="width:0%"></div></div>
        <div class="render-pct" id="prog-pct">0%</div>
      </div>
    </div>
  `;
}

function bindOverlay() {/* 별도 바인딩 없음 */}

function runRender() {
  if (state.sizes.length === 0) {
    toast('출력 사이즈를 1개 이상 선택해 주세요.', 'error');
    return;
  }
  const ov = $('#render-overlay');
  ov.classList.add('is-open');
  let p = 0;
  const fill = $('#prog-fill');
  const pct = $('#prog-pct');
  const tick = setInterval(() => {
    p += 4 + Math.random() * 6;
    if (p >= 100) {
      p = 100;
      clearInterval(tick);
      fill.style.width = '100%';
      pct.textContent = '100%';
      setTimeout(() => {
        ov.classList.remove('is-open');
        state.resultActive = state.sizes[0];
        go('result');
      }, 380);
    } else {
      fill.style.width = p + '%';
      pct.textContent = Math.floor(p) + '%';
    }
  }, 110);
}

// ============= 결과 페이지 =============
function renderResultPage() {
  const tpl = getCurrentTemplate();
  const img = getCurrentImage();
  const color = getCurrentColor();
  const main = renderPoster({
    template: tpl, event: state.event, image: img, color,
    sizeCode: state.resultActive, logoPos: state.logoPos,
  });
  const slug = makeSlug();
  const shareUrl = `share/${slug}`;
  return `
    <div class="container">
      <div class="row row--between row--center" style="padding: 24px 0;">
        <div class="row row--center row--gap-3">
          <span class="tag tag--brand">${tpl.id} · ${tpl.name}</span>
          <span class="tag">${getCurrentColor().name}</span>
          <span class="tag tag--mute">${state.format}</span>
        </div>
        <div class="row row--center row--gap-2">
          <a class="btn btn--ghost" href="dashboard.html">내 작업으로</a>
          <a class="btn btn--ink" href="#/step1" id="restart">+ 새 포스터 만들기</a>
        </div>
      </div>

      <div class="result">
        <div>
          <div class="result__hero">
            <div class="result__main" id="result-main">${main}</div>
            <div class="result__thumbs">
              ${state.sizes.map(sc => {
                const t = renderPoster({
                  template: tpl, event: state.event, image: img, color,
                  sizeCode: sc, logoPos: state.logoPos,
                });
                return `<div class="result__thumb ${state.resultActive === sc ? 'is-active' : ''}" data-rsize="${sc}" title="${getSizeMeta(sc).name}">${t}</div>`;
              }).join('')}
            </div>
            <div class="row row--gap-2" style="justify-content:center;flex-wrap:wrap">
              ${state.sizes.map(sc => `
                <span class="tag ${state.resultActive === sc ? 'tag--brand' : 'tag--mute'}">${getSizeMeta(sc).name}</span>
              `).join('')}
            </div>
          </div>
        </div>

        <aside class="result__side">
          <div class="side-card">
            <h4>다운로드</h4>
            <div class="dl-row">
              <button class="btn btn--primary" data-dl="PNG">PNG 받기</button>
              <button class="btn btn--ghost" data-dl="PDF">PDF 받기</button>
              <button class="btn btn--ghost" data-dl="ZIP">ZIP 일괄</button>
            </div>
          </div>

          <div class="side-card">
            <h4>공유 링크</h4>
            <div class="share-link">
              <input id="share-url" readonly value="${shareUrl}"/>
              <button class="btn btn--ink btn--sm" id="copy-link">복사</button>
            </div>
            <div style="margin-top:14px">
              <div class="qr-frame">
                <svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
                  ${qrSvgRect(0, 0, 128)}
                </svg>
              </div>
            </div>
          </div>

          <div class="side-card">
            <h4>만료일</h4>
            <input type="date" class="input" id="expire-dt" value="${defaultExpire()}"/>
            <p class="text-muted" style="font-size:12px;margin-top:8px">기본 90일 후 만료. 최대 1년까지 설정 가능합니다.</p>
          </div>
        </aside>
      </div>
    </div>
  `;
}

function bindResult() {
  $$('.result__thumb').forEach(el => {
    el.addEventListener('click', () => {
      state.resultActive = el.dataset.rsize;
      render();
    });
  });
  $$('[data-dl]').forEach(el => {
    el.addEventListener('click', () => {
      toast(`${el.dataset.dl} 다운로드는 곧 지원 예정입니다.`, 'success');
    });
  });
  $('#copy-link')?.addEventListener('click', () => {
    const i = $('#share-url');
    i.select();
    navigator.clipboard?.writeText(i.value);
    toast('공유 링크를 복사했어요.', 'success');
  });
  $('#restart')?.addEventListener('click', (e) => {
    e.preventDefault();
    Object.assign(state, {
      step: 1, templateId: 'T01', imageId: null, aiResults: [],
      sizes: ['a4-p', 'ig-1x1'], previewSize: 'a4-p', resultActive: 'a4-p',
    });
    state.event = { ...DEFAULT_EVENT };
    go('step1');
  });
}

// ============= 헬퍼: 현재 선택 객체 =============
function getCurrentTemplate() { return TEMPLATES.find(t => t.id === state.templateId) || TEMPLATES[0]; }
function getCurrentColor()    { return COLOR_VARIANTS.find(c => c.id === state.colorId) || COLOR_VARIANTS[0]; }
function getCurrentImage() {
  if (!state.imageId) return null;
  const lib = LIBRARY.find(i => i.id === state.imageId);
  if (lib) return lib;
  const ai = state.aiResults.find(i => i.id === state.imageId);
  return ai || null;
}

function attr(s) { return String(s ?? '').replace(/"/g, '&quot;'); }

function defaultExpire() {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return d.toISOString().slice(0, 10);
}

function makeSlug() {
  const t = (state.event.title || 'poster')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9가-힣\-]/g, '')
    .slice(0, 18);
  return `${t}-${Math.random().toString(36).slice(2, 7)}`;
}

// 결과 페이지 QR (재사용)
function qrSvgRect(x, y, size) {
  const cells = 14, cs = size / cells;
  let g = '';
  const corner = (cx, cy) => `
    <rect x="${cx}" y="${cy}" width="${cs*3}" height="${cs*3}" fill="#0F4C81"/>
    <rect x="${cx + cs*0.6}" y="${cy + cs*0.6}" width="${cs*1.8}" height="${cs*1.8}" fill="white"/>
    <rect x="${cx + cs}" y="${cy + cs}" width="${cs}" height="${cs}" fill="#0F4C81"/>
  `;
  g += corner(x + cs*0.5, y + cs*0.5);
  g += corner(x + size - cs*3.5, y + cs*0.5);
  g += corner(x + cs*0.5, y + size - cs*3.5);
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if ((r < 3 && c < 3) || (r < 3 && c > cells - 4) || (r > cells - 4 && c < 3)) continue;
      const seed = (r * 41 + c * 23 + 11) % 100;
      if (seed < 50) g += `<rect x="${x + c*cs}" y="${y + r*cs}" width="${cs*0.95}" height="${cs*0.95}" fill="#0F4C81"/>`;
    }
  }
  return g;
}

// ============= 외부에서 쓰는 토스트 (랜딩/대시보드 공용) =============
window.posterToast = toast;
