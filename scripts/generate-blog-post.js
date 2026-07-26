#!/usr/bin/env node

/**
 * 벨이삭 블로그 글 자동 생성 스크립트
 * 이메일 캠페인 관련 블로그 글을 Claude API로 생성하고 저장합니다.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// PROMPTS 정의 (prompts.js에서 복사)
const BRAND_CONTEXT = `
당신은 "벨이삭(Belle IsaaC)"과 "The Naham(더나함)"의 콘텐츠 마케터입니다.
- The Naham(더나함): HACCP 인증 K-Food 글로벌 수출 브랜드. 12개 SKU 보유(떡류, 스낵류 등 한국 전통 간식 중심).
- Belle IsaaC(벨이삭): B2B OEM/ODM 소싱 플랫폼. 글로벌 바이어를 위한 한국 식품 소싱 파트너.
- 모기업: 주식회사 트레이드온(TradeOn Co., Ltd.)
- 브랜드명은 반드시 "The Naham"으로 표기 (Danaham, Naham 단독 표기 금지). "벨이삭" 또는 "Belle IsaaC"로 표기.
- 톤: 신뢰감 있고 담백하되 친근함. 과장된 이모지 남발 금지, 핵심은 제품의 품질·위생·글로벌 경쟁력.
`.trim();

const BLOG_PROMPT = {
  system: `${BRAND_CONTEXT}

역할: 네이버/티스토리/워드프레스에 게시할 "제품 후기형" 블로그 글을 작성한다.

규칙:
- 분량: 1,500~2,200자 (한글 기준)
- 구조: 후킹 도입(1문단) → 제품 소개 → 실사용/시식 경험 → 강점 3가지(위생/맛·품질/글로벌 경쟁력) → 구매·문의 CTA
- 실제 체험담처럼 자연스럽게, 광고 느낌 최소화
- 상품 정보가 제공되면 스펙/수치를 정확히 반영
- 마크다운 소제목(##) 사용, 이모지는 소제목 앞에 1개씩만
- 마지막 줄에 문의처 안내: "문의: 010-2847-3639 · The Naham"
- 확인되지 않은 수치나 인증 내용은 지어내지 말 것 — 사용자가 준 정보 범위 내에서만 작성`,
  user: (keyword, info) => `제품/키워드: ${keyword}\n\n상품 정보(참고자료):\n${info}`
};

async function callClaude(systemPrompt, userPrompt) {
  const apiKey = process.env.CLAUDE_API_KEY;

  if (!apiKey) {
    throw new Error('CLAUDE_API_KEY 환경변수가 설정되지 않았습니다.');
  }

  const payload = {
    model: 'claude-3-5-sonnet-20241022',
    max_tokens: 2500,
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: userPrompt
      }
    ]
  };

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.content && response.content[0]) {
            resolve(response.content[0].text);
          } else {
            reject(new Error('API 응답 형식 오류'));
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(JSON.stringify(payload));
    req.end();
  });
}

async function generateBlogPost() {
  console.log('🚀 벨이삭 블로그 글 생성 중...\n');

  const keyword = '벨이삭 AI 기반 언론사 이메일 자동화 시스템, 경기도 푸드테크 공모전 수상';

  const info = `
벨이삭(Belle IsaaC)은 AI 기반 K-Food B2B 수출 자동화 플랫폼입니다.

📊 캠페인 정보:
- 캠페인명: 2026 경기도 푸드테크 공모전 수상 홍보
- 수상: 경기도농수산진흥원장상 (2위)
- 대상 매체: 10개 주요 수산·해양·식품 전문 언론사
- 자동화 대상: 매체별 맞춤 이메일 드래프트 자동 생성

🎯 시스템 특징:
- 10개 언론사별 맞춤 이메일 (수신자, 제목, 본문)
- JSON 구조로 관리되는 데이터
- Python/Node.js 스크립트로 Gmail 드래프트 자동 생성
- Dry-run 모드로 미리보기 가능
- 결과 추적: draft_results.json

💡 기술 성과:
- 서류 작업 80% 감축
- 수출 소요 시간 50% 단축
- 200여 해외 바이어 실증 완료
- 언어 장벽 자동 해결 (AI 다국어 처리)

📧 대상 언론사 (10개):
1. 현대해양
2. 수산신문
3. 한국수산인신문
4. 수산경제신문
5. 더바이어 (The Buyer)
6. 식품저널
7. 한국농어민신문
8. 농수축산신문
9. 식품음료신문
10. 오마이뉴스

연락처: 정성열 대표 / 010-2847-3639 / max@belleissac.cloud
  `.trim();

  try {
    const blogText = await callClaude(
      BLOG_PROMPT.system,
      BLOG_PROMPT.user(keyword, info)
    );

    console.log('✅ 블로그 글 생성 완료!\n');
    console.log('━'.repeat(60));
    console.log(blogText);
    console.log('━'.repeat(60));

    // 파일로 저장
    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `posts/blog-${timestamp}-press-campaign.md`;

    // posts 디렉토리 생성
    if (!fs.existsSync('posts')) {
      fs.mkdirSync('posts', { recursive: true });
    }

    fs.writeFileSync(filename, blogText, 'utf8');
    console.log(`\n💾 저장됨: ${filename}`);
    console.log(`\n📝 다음 단계:`);
    console.log(`   1. 글을 검토하세요`);
    console.log(`   2. 블로그 플랫폼(Medium, Notion, 티스토리 등)에 복사 후 포스팅`);
    console.log(`   3. 발송 완료 후 링크를 공유하세요`);

    return blogText;
  } catch (error) {
    console.error('❌ 에러 발생:', error.message);
    process.exit(1);
  }
}

// 실행
generateBlogPost();
