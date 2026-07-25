#!/usr/bin/env python3
"""
벨이삭 언론사 이메일 드래프트 자동 생성 스크립트
Gmail API를 사용하여 구조화된 이메일 데이터에서 드래프트를 자동 생성합니다.
"""

import json
import os
import base64
from email.mime.text import MIMEText
from pathlib import Path
import sys

try:
    from google.auth.transport.requests import Request
    from google.oauth2.service_account import Credentials
    from google.auth.oauthlib.flow import InstalledAppFlow
    from google.oauth2 import service_account
    import google.auth
    from googleapiclient.discovery import build
except ImportError:
    print("Google API 라이브러리가 설치되지 않았습니다.")
    print("설치 명령어: pip install google-auth-oauthlib google-auth-httplib2 google-api-python-client")
    sys.exit(1)


class PressEmailDraftGenerator:
    """Gmail 드래프트 생성기"""

    SCOPES = ['https://www.googleapis.com/auth/gmail.compose']

    def __init__(self, credentials_file='credentials.json'):
        """
        Args:
            credentials_file: Google OAuth 2.0 인증파일 경로
        """
        self.credentials_file = credentials_file
        self.service = None
        self.user_email = None

    def authenticate(self):
        """Gmail API 인증"""
        creds = None

        # token.json에 저장된 토큰 확인
        if os.path.exists('token.json'):
            from google.auth.transport.requests import Request
            from google.oauth2.service_account import Credentials as SACredentials
            creds = google.auth.load_credentials_from_file('token.json', self.SCOPES)[0]

        # 새로 인증 필요
        if not creds or not creds.valid:
            if creds and creds.expired and creds.refresh_token:
                creds.refresh(Request())
            else:
                if not os.path.exists(self.credentials_file):
                    raise FileNotFoundError(
                        f"'{self.credentials_file}'를 찾을 수 없습니다.\n"
                        "https://console.cloud.google.com에서 OAuth 2.0 클라이언트 ID를 생성하세요."
                    )
                flow = InstalledAppFlow.from_client_secrets_file(
                    self.credentials_file, self.SCOPES
                )
                creds = flow.run_local_server(port=0)

            # 토큰 저장
            with open('token.json', 'w') as token:
                token.write(creds.to_json())

        self.service = build('gmail', 'v1', credentials=creds)

        # 현재 사용자 이메일 조회
        profile = self.service.users().getProfile(userId='me').execute()
        self.user_email = profile.get('emailAddress')
        print(f"✓ 인증 완료: {self.user_email}")

    def create_draft(self, to_email, subject, body):
        """
        Gmail 드래프트 생성

        Args:
            to_email: 수신자 이메일
            subject: 제목
            body: 본문

        Returns:
            draft_id (str)
        """
        if not self.service:
            raise RuntimeError("먼저 authenticate()를 호출하세요.")

        message = MIMEText(body)
        message['to'] = to_email
        message['subject'] = subject

        raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()

        draft_body = {
            'message': {
                'raw': raw_message
            }
        }

        try:
            draft = self.service.users().drafts().create(
                userId='me',
                body=draft_body
            ).execute()

            draft_id = draft['id']
            print(f"✓ 드래프트 생성: {to_email}")
            return draft_id
        except Exception as e:
            print(f"✗ 드래프트 생성 실패 ({to_email}): {str(e)}")
            return None

    def load_emails_from_json(self, json_file):
        """JSON 파일에서 이메일 데이터 로드"""
        with open(json_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return data

    def create_all_drafts(self, json_file):
        """모든 이메일 드래프트 생성"""
        data = self.load_emails_from_json(json_file)
        metadata = data.get('metadata', {})
        emails = data.get('emails', [])

        print(f"\n{'='*60}")
        print(f"캠페인: {metadata.get('campaign')}")
        print(f"회사: {metadata.get('company')}")
        print(f"{'='*60}\n")

        results = {
            'total': len(emails),
            'success': 0,
            'failed': 0,
            'drafts': []
        }

        for email in emails:
            draft_id = self.create_draft(
                email['recipient_email'],
                email['subject'],
                email['body']
            )

            if draft_id:
                results['success'] += 1
                results['drafts'].append({
                    'id': email['id'],
                    'outlet': email['media_outlet'],
                    'recipient': email['recipient_email'],
                    'draft_id': draft_id
                })
            else:
                results['failed'] += 1

        # 결과 출력
        print(f"\n{'='*60}")
        print(f"결과: {results['success']}/{results['total']} 드래프트 생성 성공")
        print(f"{'='*60}\n")

        # 결과 저장
        with open('draft_results.json', 'w', encoding='utf-8') as f:
            json.dump(results, f, ensure_ascii=False, indent=2)

        print("✓ 결과가 'draft_results.json'에 저장되었습니다.")
        return results


def main():
    """메인 함수"""
    import argparse

    parser = argparse.ArgumentParser(
        description='벨이삭 언론사 이메일 드래프트 자동 생성'
    )
    parser.add_argument(
        '--json',
        default='data/press-emails.json',
        help='이메일 데이터 JSON 파일 경로 (기본값: data/press-emails.json)'
    )
    parser.add_argument(
        '--credentials',
        default='credentials.json',
        help='Google OAuth 인증파일 경로 (기본값: credentials.json)'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='실제 생성하지 않고 미리보기만 표시'
    )

    args = parser.parse_args()

    # dry-run 모드
    if args.dry_run:
        print("🔍 Dry-run 모드: 실제 드래프트는 생성하지 않습니다.\n")
        generator = PressEmailDraftGenerator()
        data = generator.load_emails_from_json(args.json)

        for email in data.get('emails', []):
            print(f"📧 {email['media_outlet']}")
            print(f"   수신자: {email['recipient_email']}")
            print(f"   제목: {email['subject']}")
            print()
        return

    # 실제 드래프트 생성
    try:
        generator = PressEmailDraftGenerator(args.credentials)
        generator.authenticate()
        results = generator.create_all_drafts(args.json)

        if results['failed'] > 0:
            sys.exit(1)
    except FileNotFoundError as e:
        print(f"오류: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"오류: {e}")
        sys.exit(1)


if __name__ == '__main__':
    main()
