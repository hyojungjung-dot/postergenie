# 교육혁신원 포스터 자동 생성 — 프로토타입

행사 정보를 입력하면 8종의 BI 일관 템플릿 위에 컨셉 이미지가 합성되어, 4가지 사이즈로 한 번에 출력되는 정적 프로토타입입니다.

## 구성

- `index.html` — 랜딩 (가치제안 · 템플릿 갤러리 · CTA)
- `app.html` — 4단계 위저드 (`#/step1` ~ `#/step4`) + 결과(`#/result`)
- `dashboard.html` — 행사별 작업 목록 (Mock 데이터)
- `styles/main.css` — 디자인 토큰 + 컴포넌트 스타일
- `js/data.js` — 템플릿 8종, 사이즈 4종, 라이브러리 12장, 스타일 프리셋 8종
- `js/preview.js` — Canvas/SVG 기반 포스터 합성 엔진
- `js/app.js` — 위저드 상태/라우팅/이벤트 바인딩

## 실행

```bash
python3 -m http.server 3000 --bind 0.0.0.0 --directory /workspace/poster-app
```

위 명령으로 정적 서버를 띄우면, 오른쪽 미리보기 패널에서 바로 확인할 수 있습니다.

## 사용 흐름

`index.html` → "포스터 만들기" → Step1 행사 정보 → Step2 템플릿 → Step3 이미지(AI/라이브러리) → Step4 출력 옵션 → 결과 화면 → 다운로드/공유.

## 기술

빌드 도구·프레임워크 없이 Vanilla ES Modules + CSS Custom Properties로 작성되었습니다. 외부 의존성은 Pretendard 웹폰트(CDN)와 Bodoni Moda(Google Fonts)뿐이며, 모든 포스터·이미지·QR은 SVG로 직접 그려집니다.
