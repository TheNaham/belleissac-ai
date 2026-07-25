#!/usr/bin/env node

/**
 * 벨이삭 언론사 이메일 드래프트 자동 생성 스크립트 (Node.js)
 * Gmail API를 사용하여 구조화된 이메일 데이터에서 드래프트를 자동 생성합니다.
 */

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const { authenticate } = require('@google-cloud/local-auth');

class PressEmailDraftGenerator {
  constructor(credentialsPath = 'credentials.json') {
    this.credentialsPath = credentialsPath;
    this.SCOPES = ['https://www.googleapis.com/auth/gmail.compose'];
    this.service = null;
    this.userEmail = null;
  }

  async authenticate() {
    let auth;

    try {
      auth = await authenticate({
        scopes: this.SCOPES,
        keyfilePath: this.credentialsPath,
      });
    } catch (err) {
      if (err.code === 'ENOENT') {
        throw new Error(
          `'${this.credentialsPath}'를 찾을 수 없습니다.\n` +
          'https://console.cloud.google.com에서 OAuth 2.0 클라이언트 ID를 생성하세요.'
        );
      }
      throw err;
    }

    this.service = google.gmail({ version: 'v1', auth });

    // 현재 사용자 이메일 조회
    const profile = await this.service.users.getProfile({ userId: 'me' });
    this.userEmail = profile.data.emailAddress;
    console.log(`✓ 인증 완료: ${this.userEmail}`);
  }

  /**
   * Gmail 드래프트 생성
   * @param {string} toEmail - 수신자 이메일
   * @param {string} subject - 제목
   * @param {string} body - 본문
   * @returns {Promise<string>} draft_id
   */
  async createDraft(toEmail, subject, body) {
    if (!this.service) {
      throw new Error('먼저 authenticate()를 호출하세요.');
    }

    // 이메일 메시지 구성
    const email = [
      `To: ${toEmail}`,
      `Subject: ${subject}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'MIME-Version: 1.0',
      '',
      body,
    ].join('\n');

    // Base64 인코딩
    const encodedEmail = Buffer.from(email)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    try {
      const draft = await this.service.users.drafts.create({
        userId: 'me',
        requestBody: {
          message: {
            raw: encodedEmail,
          },
        },
      });

      console.log(`✓ 드래프트 생성: ${toEmail}`);
      return draft.data.id;
    } catch (err) {
      console.error(`✗ 드래프트 생성 실패 (${toEmail}): ${err.message}`);
      return null;
    }
  }

  /**
   * JSON 파일에서 이메일 데이터 로드
   */
  loadEmailsFromJson(jsonFile) {
    const data = fs.readFileSync(jsonFile, 'utf8');
    return JSON.parse(data);
  }

  /**
   * 모든 이메일 드래프트 생성
   */
  async createAllDrafts(jsonFile) {
    const data = this.loadEmailsFromJson(jsonFile);
    const metadata = data.metadata || {};
    const emails = data.emails || [];

    console.log('\n' + '='.repeat(60));
    console.log(`캠페인: ${metadata.campaign}`);
    console.log(`회사: ${metadata.company}`);
    console.log('='.repeat(60) + '\n');

    const results = {
      total: emails.length,
      success: 0,
      failed: 0,
      drafts: [],
    };

    for (const email of emails) {
      const draftId = await this.createDraft(
        email.recipient_email,
        email.subject,
        email.body
      );

      if (draftId) {
        results.success += 1;
        results.drafts.push({
          id: email.id,
          outlet: email.media_outlet,
          recipient: email.recipient_email,
          draft_id: draftId,
        });
      } else {
        results.failed += 1;
      }
    }

    // 결과 출력
    console.log('\n' + '='.repeat(60));
    console.log(`결과: ${results.success}/${results.total} 드래프트 생성 성공`);
    console.log('='.repeat(60) + '\n');

    // 결과 저장
    fs.writeFileSync(
      'draft_results.json',
      JSON.stringify(results, null, 2),
      'utf8'
    );

    console.log("✓ 결과가 'draft_results.json'에 저장되었습니다.");
    return results;
  }
}

/**
 * 메인 함수
 */
async function main() {
  const args = process.argv.slice(2);
  const jsonFile = args.includes('--json')
    ? args[args.indexOf('--json') + 1]
    : 'data/press-emails.json';
  const credentialsFile = args.includes('--credentials')
    ? args[args.indexOf('--credentials') + 1]
    : 'credentials.json';
  const dryRun = args.includes('--dry-run');

  // dry-run 모드
  if (dryRun) {
    console.log('🔍 Dry-run 모드: 실제 드래프트는 생성하지 않습니다.\n');
    const generator = new PressEmailDraftGenerator();
    const data = generator.loadEmailsFromJson(jsonFile);

    for (const email of data.emails || []) {
      console.log(`📧 ${email.media_outlet}`);
      console.log(`   수신자: ${email.recipient_email}`);
      console.log(`   제목: ${email.subject}`);
      console.log();
    }
    return;
  }

  // 실제 드래프트 생성
  try {
    const generator = new PressEmailDraftGenerator(credentialsFile);
    await generator.authenticate();
    const results = await generator.createAllDrafts(jsonFile);

    if (results.failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error(`오류: ${err.message}`);
    process.exit(1);
  }
}

main();
