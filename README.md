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

## 텔레그램 명함 스캔 봇 (BelleissaCTelegram_bot)

박람회에서 받은 명함을 사진으로 찍어 텔레그램 봇에 보내면:
1. Gemini Vision이 명함에서 이름/직함/회사/이메일/전화/국가 등을 JSON으로 추출
2. Google Sheets(`명함DB` 탭)에 한 행으로 자동 저장
3. Claude가 상대 국가의 비즈니스 문화를 고려한 국문/영문 첫 접촉 이메일 초안을 작성해 봇이 텔레그램으로 회신

> 실제 바이어에게 메일을 자동 발송하지는 않습니다 — 초안까지만 만들어 드리며, 검토 후 직접 보내는 것을 권장합니다.

관련 파일: `api/telegram-webhook.js`, `api/_lib/*.js`

### 설정 방법
1. **환경변수 준비** (Vercel 프로젝트 → Settings → Environment Variables, 로컬은 `.env`)
   - `TELEGRAM_BOT_TOKEN` — BotFather에서 발급받은 토큰
   - `GEMINI_API_KEY`, `GEMINI_VISION_MODEL`(기본 `gemini-2.5-flash`)
   - `CLAUDE_API_KEY`, `CLAUDE_MODEL`(기본 `claude-sonnet-5`)
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_SHEET_TAB`(기본 `명함DB`)
     - Google Cloud Console에서 서비스 계정 생성 → JSON 키 발급 → `client_email`/`private_key` 값을 각각 위 변수에 입력
     - 대상 Google Sheet를 해당 서비스 계정 이메일에 "편집자"로 공유
     - 시트에 `명함DB`라는 탭을 만들고 1행에 헤더(timestamp, name, title, company, email, phone, country, address, website, notes, chat_id) 작성
2. **배포**: 이 저장소를 Vercel에 배포하면 `/api/telegram-webhook`이 자동으로 서버리스 함수로 활성화됩니다.
   - ⚠️ `vercel.json`에 `maxDuration: 60`을 설정해뒀는데, 이는 **Vercel Pro 이상 플랜**이 필요합니다. Hobby 플랜이면 10초로 강제 제한되어 이미지 인식+이메일 생성이 타임아웃될 수 있습니다.
3. **텔레그램 webhook 등록** (배포 후 1회만 실행):
   ```bash
   curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<your-vercel-domain>/api/telegram-webhook"
   ```
4. 텔레그램에서 `BelleissaCTelegram_bot`을 검색해 `/start` 후 명함 사진을 전송해 테스트

## 다음에 보완하면 좋은 부분
- [ ] 상품 이미지 고정(레퍼런스 기반 일관된 캐릭터/제품 유지) — Gemini image-to-image 편집 API 필요
- [ ] 발행 이력 저장 (localStorage 또는 Google Sheets 연동)
- [ ] 더나함 12 SKU 프리셋 드롭다운 (매번 타이핑하지 않도록)
- [ ] 영문/국문 동시 생성 옵션 (해외 바이어용 콘텐츠 확장 시)
