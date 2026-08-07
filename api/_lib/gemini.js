const { CARD_EXTRACT_PROMPT } = require("./prompts");

// 명함 이미지를 Gemini Vision에 넣어 구조화 JSON 추출
async function extractCardInfo({ base64, mimeType }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY 미설정");

  const model = process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: CARD_EXTRACT_PROMPT },
              { inline_data: { mime_type: mimeType, data: base64 } }
            ]
          }
        ],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error("Gemini 명함 인식 실패: " + err);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "{}";

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    parsed = match ? JSON.parse(match[0]) : {};
  }

  return {
    name: parsed.name || "",
    title: parsed.title || "",
    company: parsed.company || "",
    email: parsed.email || "",
    phone: parsed.phone || "",
    country: parsed.country || "",
    address: parsed.address || "",
    website: parsed.website || "",
    notes: parsed.notes || ""
  };
}

module.exports = { extractCardInfo };
