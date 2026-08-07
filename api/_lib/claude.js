const { emailDraftPrompt } = require("./prompts");

// 명함 정보 기반 국/영문 첫 접촉 이메일 초안 생성
async function generateEmailDrafts(card) {
  const key = process.env.CLAUDE_API_KEY;
  if (!key) throw new Error("CLAUDE_API_KEY 미설정");

  const model = process.env.CLAUDE_MODEL || "claude-sonnet-5";
  const { system, user } = emailDraftPrompt(card);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content: user }]
    })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error("Claude 이메일 초안 생성 실패: " + err);
  }

  const data = await res.json();
  return data.content.filter(b => b.type === "text").map(b => b.text).join("\n").trim();
}

module.exports = { generateEmailDrafts };
