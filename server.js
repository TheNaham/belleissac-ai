require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// 정적 파일 제공
app.use(express.static(__dirname));

// Claude API 프록시
app.post('/api/claude', async (req, res) => {
  try {
    const { system, userMsg, maxTokens = 2000 } = req.body;
    const claudeKey = process.env.CLAUDE_API_KEY;
    const model = process.env.CLAUDE_MODEL || 'claude-haiku-4-5-20251001';

    if (!claudeKey) {
      return res.status(400).json({ error: 'Claude API 키 설정 필요' });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': claudeKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: userMsg }]
      })
    });

    if (!response.ok) {
      const error = await response.text();
      return res.status(response.status).json({ error });
    }

    const data = await response.json();
    const text = data.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gemini API 프록시 (선택)
app.post('/api/gemini-image', async (req, res) => {
  try {
    const { prompt } = req.body;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!geminiKey) {
      return res.status(400).json({ error: 'Gemini API 키 설정 필요' });
    }

    // Gemini API 호출 로직
    res.json({ message: 'Gemini 이미지 생성 준비 중' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ 서버 실행: http://localhost:${PORT}`);
});
