# 문법한입 N3

JLPT N3 문법을 빈칸 입력과 간격 반복으로 익히는 개인용 휴대폰 웹앱. React 18 + TypeScript + Vite + Tailwind + Zustand. 설명과 답변은 한국어로 한다.

## 명령
- 설치: `npm ci`
- 개발 서버: `npm run dev` (같은 와이파이의 휴대폰에서 보려면 `npm run dev -- --host`)
- 검사와 빌드: `npm run build` → `dist/app.js`, `dist/app.css`

## 구조
- `src/data/n3/*.json`: 카테고리 10개 × 문법 15개. 문법당 빈칸 문제 2개, 4지선다 1개
- `src/lib/answerChecker.ts`: 정답 판정. `acceptedAnswers` 중 하나와 일치해야 정답
- `src/lib/srsEngine.ts`, `src/constants/srsIntervals.ts`: 복습 간격
- `src/lib/cloudSync.ts`: 기기 간 동기화. `window.claude`가 있는 게시 페이지에서만 동작하고, 로컬에서는 이 기기에만 저장
- `page.html`: 게시용 페이지. `index.html`은 로컬 개발용

## 게시
- 주소: https://claude.ai/artifact/4d8Fou7whVQtPz33w31mtV (비공개, 이 주소를 유지할 것)
- `page.html`을 페이지로, `dist/app.js`와 `dist/app.css`를 `app.js`, `app.css`로 함께 올린다
- 사용 기능: db, user, downloads. 다시 올릴 때 빠뜨리지 않는다

## 지킬 것
- 문제 `id`와 저장 키(`munbeop-hanip-n3-store`)를 바꾸지 않는다. 바꾸면 학습 기록과 연결이 끊긴다
- 저장 데이터 모양을 바꾸면 `useAppStore.ts`, `cloudSync.ts`, `backup.ts`를 함께 고친다
- 새 일본어 예문과 설명은 문법, 후리가나, 번역을 검수한 뒤 넣는다
- 기능 하나가 끝나면 빌드를 확인하고 커밋한다

할 일은 `TODO.md`에 있다.
