# 벨이삭 AI 에이전트 (Belle IsaaC AI Agent)

빵로그(bbanglog-ai.vercel.app) 워크플로우를 벤치마킹해 **The Naham / 벨이삭** 브랜드로 새로 만든
6단계 콘텐츠 자동화 앱입니다. 코드는 전부 새로 작성되었으며, 원본 사이트의 실제 소스는 사용하지 않았습니다.

## 폴더 구조
```
belleissac-ai/
├── index.html   # 화면 (6단계 워크플로우 UI)
├── app.js       # 로직 (Claude/Gemini API 호출, 상태관리)
├── prompts.js   # 6단계별 시스템 프롬프트 (브랜드 커스터마이징 지점)
└── vercel.json  # 정적 배포 설정
```

## 동작 방식
- API 키(Claude, Gemini)는 **브라우저 localStorage에만** 저장됩니다. 서버가 없는 순수 정적 사이트입니다.
- ①블로그 → ②스레드 → ③쇼츠 대본은 Claude API(`/v1/messages`)를 직접 호출합니다.
- ④이미지는 Gemini `gemini-2.5-flash-image`(나노바나나 계열), ⑤더빙은 Gemini TTS를 호출합니다.
- ⑤단계는 두 가지 경로를 제공합니다 (순서대로 노출):
  - **🅐 CapCut 파이프라인으로 넘기기 (기본·무료)** — 더빙 mp3 + 생성된 이미지 + `scene_manifest.json`(장면·이미지·대사 매핑)을 zip 하나로 묶어 다운로드합니다. 압축을 풀어 `260713 CAPCUTAUTO`(pyJianYingDraft + ffmpeg) 입력 폴더에 넣으면 자막·컷 편집이 자동 적용됩니다.
  - **🅑 Veo로 실제 영상 생성 (옵션·유료)** — 장면별로 Veo(`veo-3.1-fast-generate-preview` / `veo-3.1-generate-preview`)를 호출해 정지 이미지 대신 실제로 움직이는 클립을 만듭니다. 장면당 1~2분·소액 과금. 생성된 mp4는 합성되지 않은 원본 클립이며, 최종 더빙·자막 합성은 여전히 CapCut 파이프라인에서 처리하는 걸 추천합니다 (Veo 클립을 이미지 대신 소스로 넣으면 됨).

## 로컬 확인
정적 파일이라 별도 빌드가 필요 없습니다. 아무 정적 서버로 열면 됩니다:
```bash
npx serve .
# 또는
python3 -m http.server 8080
```

## Vercel 배포
1. 이 폴더를 GitHub 저장소로 push
2. Vercel → New Project → 저장소 선택 → Framework Preset: **Other** (빌드 명령 없음)
3. Deploy → `belleissac-ai.vercel.app` 형태의 주소로 배포됨
4. 배포 후 Vercel 프로젝트 설정에서 원하는 도메인(예: belleissac.store 서브도메인)으로 연결 가능

## Claude Cowork에서 이어서 작업하기
이 폴더를 Cowork 세션에 업로드한 뒤 아래처럼 요청하면 이어서 확장할 수 있습니다:
- "prompts.js의 블로그 프롬프트를 더나함 SKU별로 분기해줘"
- "app.js에 발행 이력을 localStorage에 저장하는 기능 추가해줘"
- "이미지 4단계에 상품 이미지 고정(레퍼런스 이미지) 기능 추가해줘 — Gemini image edit 사용"
- "Veo API 연동해서 실제 영상 합성 단계 추가해줘"

## 최근 추가된 기능 ✨
- [x] **더나함 12 SKU 프리셋** — 드롭다운에서 선택하면 제품명 + 상세 정보 자동 입력
- [x] **발행 이력 저장** — 생성된 포스팅을 자동으로 localStorage에 저장 (최근 50개 유지)
- [x] **발행 이력 조회** — "📋 발행 이력" 버튼으로 지난 생성물 확인 및 관리
- [x] **영문/국문 동시 생성** — "국문만" / "국문+영문" / "영문만" 옵션 선택 가능

## 다음에 보완하면 좋은 부분
- [ ] 상품 이미지 고정(레퍼런스 기반 일관된 캐릭터/제품 유지) — Gemini image-to-image 편집 API 필요
- [ ] Google Sheets 연동 발행 이력 (클라우드 백업)
