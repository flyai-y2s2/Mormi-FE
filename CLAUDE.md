@mormi-web/AGENTS.md

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 개요

Mormi-FE는 경계선지능 아동을 위한 "teachable agent" 수학 앱 모르미의 웹 프런트엔드입니다. 앱은 `mormi-web/`(Next.js 16 / React 19)에 있고 기본 브랜치는 `main`입니다. 문서, 주석, PR 본문은 대부분 한국어입니다.

```
브라우저 → Next.js /api/be/* 프록시 (서버 전용 BACKEND_ORIGIN)
        → Spring BE (Mormi-BE, 학습자 인증·진행도·보상)
        → FastAPI Mormi-AI (TurnContract 반환)
```

## 책임 경계 (이 저장소 쪽)

- **FE는 렌더링만 합니다.** 자유 발화를 채점하거나 문제를 만들지 않고, `TurnContract.visual`을 받은 그대로 그립니다. 문제, 정답, 힌트, 완료 판정은 Mormi-AI가, 인증·진행도·보상은 Spring BE가 맡습니다.
- 브라우저는 `learner_id`, 동의 여부, 서비스 키를 보내지 않습니다.
- 서버 전용 비밀값(`BACKEND_ORIGIN`, AI 키, 교사 리포트 비밀값)에는 `NEXT_PUBLIC_` 접두사를 붙이면 안 됩니다.

## 명령

```bash
cd mormi-web
npm install
cp .env.example .env.local        # BACKEND_ORIGIN에는 *배포된* Spring BE 주소를 넣음
npm run dev:vercel                # 일반 Next 개발 서버, :3000
npm run lint
npm run build:vercel              # next build --webpack (운영 이미지가 쓰는 빌드)
npm test                          # test:model + vinext build + node --test tests/*.test.mjs
node --experimental-transform-types --import ./tests/ts-resolver.mjs --test tests/api-client.test.mjs   # 테스트 하나만 실행
```

## 알아 둘 점

아래 `app/` 경로는 `mormi-web/` 기준입니다.

- 이 Next.js 버전은 호환되지 않는 변경이 있습니다(맨 위에서 가져온 `mormi-web/AGENTS.md`). Next 코드를 쓰기 전에 `mormi-web/node_modules/next/dist/docs/`(`npm install` 후에 생김)를 확인하고, 자동 생성되는 AGENTS.md 블록은 지우지 마세요.
- 빌드 도구가 두 개입니다. `dev`, `build`, `start`는 `vinext`(Vite, Cloudflare)를 쓰고, `*:vercel` 스크립트는 일반 Next를 씁니다. `npm test`는 vinext 빌드를 먼저 실행합니다.
- `main`에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가 `mormi-web` 이미지를 NCR에 올리고 NCP Web/WAS VM에 배포합니다. 운영 이미지는 `build:vercel` 빌드와 `next start`를 쓰고, vinext 경로(`build`/`start`)는 쓰지 않습니다. PR은 이미지 빌드만 확인합니다.
- `scripts/start-local-stack.sh`는 `BACKEND_ORIGIN`이 localhost면 실행을 거부합니다. FE는 배포된 BE에 붙여 쓰도록 되어 있습니다. `MORMI_START_LOCAL_AI=true`면 로컬 Mormi-AI도 함께 띄우지만, 개발 전용 `/ai-test` 화면용입니다(운영에서는 `MORMI_ENABLE_AI_TEST_PAGE=true`가 아니면 404).
- API 라우트: `app/api/be/[...path]`는 Spring으로 가는 운영 프록시, `app/api/mormi/*`는 AI로 바로 가는 개발용 BFF, `app/api/morami/respond`는 구버전 호환 경로입니다. AI `TurnContract`에 해당하는 FE 타입은 `MormiTurn`이고, 클라이언트(`startMormiConversation`, `submitMormiResponse`)와 함께 `app/mormi-dialogue.ts`에 있습니다.
- 주요 화면은 `app/MoramiApp.tsx`(온보딩, 집, 반복학습, 가르치기), `app/CafeJourney.tsx`, `app/amusement-park/AmusementPark.tsx`(놀이동산, `CafeTalkStage` 재사용)입니다. 카페 해금 설정은 `app/journey-config.ts`에 있습니다. 다음 카페 스테이지는 BE가 완료된 `stage_progress`를 돌려줄 때만 열립니다.

## 계약 문서

FE가 기대하는 BE 응답 형태는 `docs/backend-contract.md`에 있습니다. AI 계약은 Mormi-AI의 `docs/API_SPEC.md`, `docs/openapi.json`, `docs/VISUAL_CONTRACTS.md`, BE API 목록은 Mormi-BE의 `docs/API_LIST.md`입니다. 요청이나 응답 형태를 바꾸면 다른 저장소의 사용처도 함께 확인하세요.
