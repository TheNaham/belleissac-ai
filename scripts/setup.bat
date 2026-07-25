@echo off
REM 벨이삭 언론사 이메일 자동화 시스템 - 설정 스크립트 (Windows)

setlocal enabledelayedexpansion

echo ================================
echo 벨이삭 이메일 자동화 시스템 설정
echo ================================
echo.

REM Python 버전 확인
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python이 설치되지 않았습니다.
    echo Python을 설치하세요: https://www.python.org/downloads/
    pause
    exit /b 1
)

echo ✓ Python 확인됨
python --version

REM 의존성 설치
echo.
echo 📦 Google API 라이브러리 설치 중...
python -m pip install -r requirements.txt
echo ✓ 의존성 설치 완료

REM credentials.json 확인
echo.
echo 🔐 Google Cloud 인증 설정
echo.

if not exist "credentials.json" (
    echo ⚠️  credentials.json을 찾을 수 없습니다.
    echo.
    echo 다음 단계를 완료하세요:
    echo.
    echo 1️⃣  Google Cloud Console 방문:
    echo    https://console.cloud.google.com
    echo.
    echo 2️⃣  새 프로젝트 생성
    echo.
    echo 3️⃣  Gmail API 활성화:
    echo    - 검색창에서 'Gmail API' 검색
    echo    - 활성화 클릭
    echo.
    echo 4️⃣  OAuth 2.0 클라이언트 ID 생성:
    echo    - 좌측 '인증 정보' 메뉴
    echo    - '+ 인증 정보 만들기' ^→ 'OAuth 클라이언트 ID'
    echo    - 애플리케이션 유형: '데스크톱 앱'
    echo    - JSON 다운로드
    echo.
    echo 5️⃣  파일명을 'credentials.json'으로 변경해서
    echo    프로젝트 루트에 저장
    echo.
    echo 완료 후 다시 실행하세요.
    pause
    exit /b 1
) else (
    echo ✓ credentials.json 확인됨
)

REM 설정 완료
echo.
echo ✅ 설정 완료!
echo.
echo 🚀 드래프트 생성 준비:
echo.
echo 명령어:
echo   python scripts/create-press-email-drafts.py
echo.
echo 옵션:
echo   --dry-run              : 미리보기 (실제 생성 안 함^)
echo   --json ^<파일^>          : 커스텀 JSON 파일 사용
echo   --credentials ^<파일^>   : 커스텀 인증파일 사용
echo.
echo 자세한 사용법:
echo   type PRESS_EMAIL_AUTOMATION.md
echo.
pause
