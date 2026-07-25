# 벨이삭 언론사 이메일 자동화 시스템

10개 주요 수산·해양·식품 전문 언론사에 맞춤 이메일을 자동으로 생성하고 관리하는 시스템입니다.

## 📋 시스템 구성

- **`data/press-emails.json`** - 10개 언론사의 맞춤 이메일 데이터 (수신자, 제목, 본문)
- **`scripts/create-press-email-drafts.py`** - Python 기반 자동화 스크립트 (Gmail API 사용)
- **`scripts/create-press-email-drafts.js`** - Node.js 기반 자동화 스크립트 (Gmail API 사용)
- **`scripts/requirements.txt`** - Python 의존성 패키지

## 🚀 빠른 시작 (Python)

### 1단계: Google Cloud 프로젝트 설정

1. [Google Cloud Console](https://console.cloud.google.com)에 접속
2. 새 프로젝트 생성
3. **"Gmail API"** 활성화 (검색 후 Enable 클릭)
4. **"OAuth 2.0 클라이언트 ID"** 생성:
   - 왼쪽 메뉴: **"인증 정보"** → **"+ 인증 정보 만들기"** → **"OAuth 클라이언트 ID"**
   - 애플리케이션 유형: **"데스크톱 앱"**
   - JSON 파일 다운로드
   - 파일명을 **`credentials.json`**으로 변경해서 프로젝트 루트에 저장

### 2단계: 의존성 설치

```bash
cd scripts
pip install -r requirements.txt
cd ..
```

### 3단계: 드래프트 생성 (첫 실행)

```bash
python scripts/create-press-email-drafts.py
```

**첫 실행 시:**
- 브라우저가 열리고 Google 계정으로 로그인하라고 표시됨
- 벨이삭 이메일 계정(thenahammax@gmail.com)으로 로그인
- 권한 승인 클릭
- 자동으로 10개 언론사 이메일 드래프트 생성

### 4단계: Gmail에서 확인

Gmail 계정 접속 → **"작성"** 클릭하거나 검색 결과에서 **"작성 중인 메시지"**로 이동
→ 10개의 드래프트 확인 가능

각 드래프트에는:
- ✅ 매체별 맞춤 제목
- ✅ 매체별 맞춤 본문
- ✅ 수신자 주소 자동 입력
- ⚠️ 상장 사진 및 보도자료 파일 **수동으로 첨부 필요**

### 5단계: 파일 첨부 및 발송

Gmail의 각 드래프트:
1. 상장 사진 파일 첨부
2. 보도자료 PDF/HWP 첨부
3. 최종 검토
4. **"전송"** 클릭

## 🛠️ 고급 사용법 (Python)

### Dry-run 모드 (실제 생성하지 않고 미리보기)

```bash
python scripts/create-press-email-drafts.py --dry-run
```

→ 생성될 드래프트를 콘솔에 표시만 함 (Gmail에는 생성 안 함)

### 커스텀 JSON 파일 사용

```bash
python scripts/create-press-email-drafts.py --json custom_emails.json
```

### 커스텀 인증파일 경로

```bash
python scripts/create-press-email-drafts.py --credentials my-credentials.json
```

### 실행 결과 확인

스크립트 실행 후 **`draft_results.json`** 파일이 생성되며, 다음 정보 포함:
- 생성 성공한 드래프트 개수
- 각 드래프트의 Gmail ID
- 매체명 및 수신자 이메일

```json
{
  "total": 10,
  "success": 10,
  "failed": 0,
  "drafts": [
    {
      "id": 1,
      "outlet": "현대해양",
      "recipient": "hdhy@hdhy.co.kr",
      "draft_id": "abc123..."
    }
    // ... 9개 추가
  ]
}
```

## 📦 Node.js 버전 사용 (선택)

프로젝트가 Node.js 기반인 경우:

### 1단계: 의존성 설치

```bash
npm install googleapis @google-cloud/local-auth
```

### 2단계: 실행

```bash
node scripts/create-press-email-drafts.js
```

### 3단계: 옵션

```bash
# Dry-run 모드
node scripts/create-press-email-drafts.js --dry-run

# 커스텀 파일 경로
node scripts/create-press-email-drafts.js --json custom_emails.json --credentials my-creds.json
```

## 📧 이메일 데이터 커스터마이징

`data/press-emails.json` 파일을 직접 수정하여 언론사 목록을 변경할 수 있습니다.

### 구조

```json
{
  "metadata": {
    "company": "벨이삭",
    "representative": "정성열",
    "phone": "010-2847-3639",
    "email": "max@belleissac.cloud",
    "campaign": "캠페인명",
    "created_date": "2026-07-25"
  },
  "emails": [
    {
      "id": 1,
      "media_outlet": "현대해양",
      "recipient_email": "hdhy@hdhy.co.kr",
      "subject": "제목",
      "body": "본문"
    }
    // ... 추가 언론사
  ]
}
```

### 새 언론사 추가 예시

```json
{
  "id": 11,
  "media_outlet": "새로운 매체",
  "recipient_email": "contact@newmedia.com",
  "subject": "[벨이삭 x 새로운 매체] 맞춤 제목",
  "body": "맞춤 본문..."
}
```

그 후 스크립트 실행하면 새 드래프트 자동 생성됨.

## 🔐 보안 주의사항

1. **`credentials.json`** - Git에 커밋하지 말 것
   - `.gitignore`에 추가됨 (확인: `echo "credentials.json" >> .gitignore`)
   - 공개 저장소에 업로드 금지 (API 키 유출 위험)

2. **`token.json`** - 자동 생성되는 토큰
   - 첫 인증 후 자동 생성
   - Git에 커밋하지 말 것
   - `.gitignore`에 추가됨

3. 여러 계정에서 실행할 경우
   - 각 계정별 `credentials.json` 준비 필요
   - 또는 `token.json` 삭제 후 재인증

## ⚠️ 트러블슈팅

### 에러: "credentials.json을 찾을 수 없습니다"

**해결책:**
1. Google Cloud Console에서 `credentials.json` 다운로드
2. 프로젝트 루트에 저장
3. 파일명 확인 (정확히 `credentials.json`)

### 에러: "Gmail API가 활성화되지 않았습니다"

**해결책:**
1. [Google Cloud Console](https://console.cloud.google.com)
2. 검색창에서 "Gmail API" 검색
3. "Gmail API" 클릭 후 **"활성화"** 클릭

### 에러: "인증 실패 - 권한 부족"

**해결책:**
1. `token.json` 삭제
2. 스크립트 다시 실행
3. 브라우저 인증 창에서 **"고급"** → **"안전하지 않은 앱 접근 허용"** 클릭

### 드래프트가 생성되지 않음

**확인 사항:**
1. 인증 완료 메시지 확인
2. `draft_results.json` 파일에서 에러 메시지 확인
3. 이메일 주소 형식 확인 (메인 계정과 일치해야 함)

## 📝 워크플로우

```
1. 스크립트 실행
   ↓
2. Gmail 드래프트 10개 자동 생성
   ↓
3. Gmail 접속
   ↓
4. 각 드래프트에 파일 첨부
   - 상장 사진
   - 보도자료
   ↓
5. 최종 검토
   ↓
6. 전송
```

## 💡 팁

- **배치 발송**: 한 번에 모든 드래프트 생성 후, 시간을 두고 순차적으로 발송
- **A/B 테스트**: JSON 파일을 복사해서 다른 버전의 이메일로 테스트
- **추적**: `draft_results.json`에 생성된 Draft ID 저장 → 발송 후 추적 가능
- **보도자료 버전관리**: `press_releases/` 디렉토리에 버전별 파일 저장 권장

## 📞 지원

Gmail API 관련 문제:
- [Google Gmail API 문서](https://developers.google.com/gmail/api)
- [Google Cloud 인증 가이드](https://cloud.google.com/docs/authentication)

벨이삭 관련:
- 대표: 정성열
- 연락처: 010-2847-3639 / max@belleissac.cloud
