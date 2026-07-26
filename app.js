// ============================================================
// 벨이삭 AI 에이전트 — 앱 로직
// API 키는 localStorage에만 저장되고, 브라우저에서 직접 Claude/Gemini API를 호출합니다.
// ============================================================

const store = {
  get(key, fallback = "") {
    return localStorage.getItem(key) ?? fallback;
  },
  set(key, val) {
    localStorage.setItem(key, val);
  }
};

const state = {
  claudeKey: store.get("bi_claude_key"),
  claudeModel: store.get("bi_claude_model", "claude-sonnet-5"),
  geminiKey: store.get("bi_gemini_key"),
  blogText: "",
  threadsText: "",
  scriptText: "",
  imagePromptsText: "",
  generatedImages: [],   // [{ prompt, dataUrl }]
  dubbingAudioUrl: "",
  dubbingVoice: "Kore"
};

// 발행 이력 관리
const history = {
  get() {
    const raw = localStorage.getItem("bi_publish_history") || "[]";
    return JSON.parse(raw);
  },
  save(entry) {
    const list = this.get();
    list.unshift({ ...entry, id: Date.now(), createdAt: new Date().toISOString() });
    localStorage.setItem("bi_publish_history", JSON.stringify(list.slice(0, 50))); // 최근 50개만 보관
  },
  clear() {
    localStorage.setItem("bi_publish_history", "[]");
  }
};

// ---------- History dialog ----------
const historyDlg = document.getElementById("historyDialog");
document.getElementById("btnHistory").onclick = () => {
  const list = history.get();
  const html = list.length === 0
    ? "<p class='empty-note' style='padding:20px;'>발행 이력이 없습니다.</p>"
    : list.map(h => {
      const date = new Date(h.createdAt).toLocaleString('ko-KR');
      return `
        <div class="handoff-card" style="margin-bottom: 10px;">
          <h3 style="font-size:13px;margin:0 0 6px;">${h.keyword || h.type}</h3>
          <p class="empty-note" style="margin:0;font-size:12px;">${date}</p>
          <p class="empty-note" style="margin:8px 0 0;font-size:11px;opacity:0.7;">${h.content}</p>
        </div>
      `;
    }).join("");
  document.getElementById("history-list").innerHTML = html;
  historyDlg.showModal();
};
document.getElementById("history-close").onclick = () => historyDlg.close();
document.getElementById("history-clear").onclick = () => {
  if (confirm("발행 이력을 모두 삭제할까요?")) {
    history.clear();
    document.getElementById("history-list").innerHTML = "<p class='empty-note' style='padding:20px;'>삭제되었습니다.</p>";
  }
};

// ---------- Settings dialog ----------
const dlg = document.getElementById("settingsDialog");
document.getElementById("btnSettings").onclick = () => {
  document.getElementById("cfg-claude-key").value = state.claudeKey;
  document.getElementById("cfg-claude-model").value = state.claudeModel;
  document.getElementById("cfg-gemini-key").value = state.geminiKey;
  dlg.showModal();
};
document.getElementById("cfg-close").onclick = () => dlg.close();
document.getElementById("cfg-save").onclick = () => {
  state.claudeKey = document.getElementById("cfg-claude-key").value.trim();
  state.claudeModel = document.getElementById("cfg-claude-model").value;
  state.geminiKey = document.getElementById("cfg-gemini-key").value.trim();
  store.set("bi_claude_key", state.claudeKey);
  store.set("bi_claude_model", state.claudeModel);
  store.set("bi_gemini_key", state.geminiKey);
  dlg.close();
};

// ---------- Step navigation ----------
document.querySelectorAll("#stepsNav button").forEach(btn => {
  btn.onclick = () => showStep(btn.dataset.step);
});
function showStep(n) {
  document.querySelectorAll("#stepsNav button").forEach(b => b.classList.toggle("active", b.dataset.step === n));
  document.querySelectorAll("[data-panel]").forEach(p => p.classList.toggle("hidden", p.dataset.panel !== n));
}
showStep("1");

document.getElementById("btnReset").onclick = () => {
  if (!confirm("모든 입력/결과를 초기화할까요?")) return;
  ["s1-output","s2-output","s3-output","s4-prompt-output"].forEach(id => document.getElementById(id).textContent = "");
  document.getElementById("s1-keyword").value = "";
  document.getElementById("s1-info").value = "";
  document.getElementById("s4-grid").innerHTML = "";
  document.getElementById("s5-audio-wrap").innerHTML = "";
  state.blogText = state.threadsText = state.scriptText = state.imagePromptsText = "";
  showStep("1");
};

// ---------- Claude API ----------
async function callClaude(system, userMsg, { maxTokens = 2000 } = {}) {
  if (!state.claudeKey) {
    alert("먼저 ⚙️ API 설정에서 Claude API 키를 입력해주세요.");
    throw new Error("no key");
  }
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "x-api-key": state.claudeKey,
      "anthropic-version": "2023-06-01",
      
    },
    body: JSON.stringify({
      model: state.claudeModel,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMsg }]
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude API 오류 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.content.filter(b => b.type === "text").map(b => b.text).join("\n");
  } catch (err) {
    console.error("Claude API Error:", err);
    throw err;
  }
}

// ---------- Gemini API (image + tts) ----------
async function callGeminiImage(prompt) {
  if (!state.geminiKey) throw new Error("Gemini API 키가 설정되지 않았습니다.");
  const model = "gemini-2.5-flash-image";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${state.geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt + IMAGE_STYLE_SUFFIX }] }]
      })
    }
  );
  if (!res.ok) throw new Error(`Gemini 이미지 오류 (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const part = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!part) throw new Error("이미지 데이터를 받지 못했습니다.");
  return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
}

async function callGeminiTTS(text, voice) {
  if (!state.geminiKey) throw new Error("Gemini API 키가 설정되지 않았습니다.");
  const model = "gemini-2.5-flash-preview-tts";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${state.geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
        }
      })
    }
  );
  if (!res.ok) throw new Error(`Gemini TTS 오류 (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const part = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!part) throw new Error("오디오 데이터를 받지 못했습니다.");
  return `data:audio/wav;base64,${part.inlineData.data}`;
}

// ---------- Step 1: Blog ----------
// SKU 프리셋 선택 핸들러
document.getElementById("s1-sku-preset").onchange = () => {
  const skuName = document.getElementById("s1-sku-preset").value;
  if (skuName) {
    document.getElementById("s1-keyword").value = `더나함 ${skuName} 후기`;
    document.getElementById("s1-info").value = getSKUInfo(skuName);
  } else {
    document.getElementById("s1-keyword").value = "";
    document.getElementById("s1-info").value = "";
  }
};

document.getElementById("s1-run").onclick = async () => {
  const keyword = document.getElementById("s1-keyword").value.trim();
  if (!keyword) return alert("제품/키워드를 입력해주세요.");
  const info = document.getElementById("s1-info").value.trim();
  const language = document.getElementById("s1-language").value;
  setStatus("s1-status", "생성 중...");
  try {
    let fullText = "";

    // 국문 생성
    if (language === "ko" || language === "ko+en") {
      const koText = await callClaude(PROMPTS.blog.system, PROMPTS.blog.user(keyword, info), { maxTokens: 2500 });
      fullText = koText;
    }

    // 영문 생성 (ko+en 또는 en)
    if (language === "en" || language === "ko+en") {
      const enText = await callClaude(PROMPTS.blogEN.system, PROMPTS.blogEN.user(keyword, info), { maxTokens: 2500 });
      fullText = language === "ko+en" ? fullText + "\n\n---\n\n## ENGLISH VERSION\n\n" + enText : enText;
    }

    state.blogText = fullText;
    document.getElementById("s1-output").textContent = fullText;
    document.getElementById("pkg-1").textContent = fullText;
    // 발행 이력 저장
    history.save({
      type: "blog",
      keyword,
      content: fullText.slice(0, 300) + (fullText.length > 300 ? "..." : ""),
      status: "draft"
    });
    setStatus("s1-status", "완료 ✓");
  } catch (e) { setStatus("s1-status", ""); alert(e.message); }
};
document.getElementById("s1-copy").onclick = () => copyEl("s1-output");

// ---------- Step 2: Threads ----------
document.getElementById("s2-run").onclick = async () => {
  if (!state.blogText) return alert("먼저 ①단계에서 블로그 글을 생성해주세요.");
  setStatus("s2-status", "생성 중...");
  try {
    const text = await callClaude(PROMPTS.threads.system, PROMPTS.threads.user(state.blogText), { maxTokens: 600 });
    state.threadsText = text;
    document.getElementById("s2-output").textContent = text;
    document.getElementById("pkg-2").textContent = text;
    // 발행 이력 저장
    history.save({
      type: "threads",
      keyword: document.getElementById("s1-keyword").value.trim(),
      content: text.slice(0, 200) + (text.length > 200 ? "..." : ""),
      status: "draft"
    });
    setStatus("s2-status", "완료 ✓");
  } catch (e) { setStatus("s2-status", ""); alert(e.message); }
};
document.getElementById("s2-copy").onclick = () => copyEl("s2-output");

// ---------- Step 3: Shorts script ----------
document.getElementById("s3-run").onclick = async () => {
  if (!state.blogText) return alert("먼저 ①단계에서 블로그 글을 생성해주세요.");
  setStatus("s3-status", "기획 중...");
  try {
    const text = await callClaude(PROMPTS.shorts.system, PROMPTS.shorts.user(state.blogText), { maxTokens: 1200 });
    state.scriptText = text;
    document.getElementById("s3-output").textContent = text;
    document.getElementById("pkg-3").textContent = text;
    // 발행 이력 저장
    history.save({
      type: "shorts",
      keyword: document.getElementById("s1-keyword").value.trim(),
      content: "쇼츠 대본 기획 완료",
      status: "draft"
    });
    setStatus("s3-status", "완료 ✓");
  } catch (e) { setStatus("s3-status", ""); alert(e.message); }
};
document.getElementById("s3-copy").onclick = () => copyEl("s3-output");

// ---------- Step 4: Image prompts + generation ----------
document.getElementById("s4-prompts").onclick = async () => {
  if (!state.scriptText) return alert("먼저 ③단계에서 쇼츠 대본을 기획해주세요.");
  setStatus("s4-status", "생성 중...");
  try {
    const text = await callClaude(PROMPTS.imagePrompts.system, PROMPTS.imagePrompts.user(state.scriptText), { maxTokens: 800 });
    state.imagePromptsText = text;
    document.getElementById("s4-prompt-output").textContent = text;
    setStatus("s4-status", "완료 ✓");
  } catch (e) { setStatus("s4-status", ""); alert(e.message); }
};

document.getElementById("s4-gen").onclick = async () => {
  const raw = document.getElementById("s4-prompt-output").textContent.trim();
  if (!raw) return alert("먼저 이미지 프롬프트를 생성해주세요.");
  if (!state.geminiKey) return alert("⚙️ API 설정에서 Gemini API 키를 입력해주세요.");
  const lines = raw.split("\n").map(l => l.replace(/^\d+\.\s*/, "").trim()).filter(Boolean);
  const grid = document.getElementById("s4-grid");
  grid.innerHTML = "";
  state.generatedImages = [];
  setStatus("s4-status", `이미지 생성 중 (0/${lines.length})...`);
  for (let i = 0; i < lines.length; i++) {
    try {
      const url = await callGeminiImage(lines[i]);
      state.generatedImages.push({ prompt: lines[i], dataUrl: url });
      const img = document.createElement("img");
      img.src = url;
      img.title = lines[i];
      grid.appendChild(img);
    } catch (e) {
      console.error(e);
    }
    setStatus("s4-status", `이미지 생성 중 (${i + 1}/${lines.length})...`);
  }
  setStatus("s4-status", "완료 ✓");
};

// ---------- Step 5: TTS dubbing ----------
document.getElementById("s5-run").onclick = async () => {
  if (!state.scriptText) return alert("먼저 ③단계에서 쇼츠 대본을 기획해주세요.");
  if (!state.geminiKey) return alert("⚙️ API 설정에서 Gemini API 키를 입력해주세요.");
  const voice = document.getElementById("s5-voice").value;
  // 대본에서 내레이션 대사만 대략 추출 (표의 마지막 컬럼 텍스트를 이어붙임)
  const narration = state.scriptText
    .split("\n")
    .filter(l => l.includes("|"))
    .map(l => l.split("|").pop().trim())
    .filter(l => l && !/^-+$/.test(l))
    .join(" ");
  setStatus("s5-status", "더빙 생성 중...");
  try {
    const audioUrl = await callGeminiTTS(narration || state.scriptText, voice);
    state.dubbingAudioUrl = audioUrl;
    state.dubbingVoice = voice;
    const wrap = document.getElementById("s5-audio-wrap");
    wrap.innerHTML = "";
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = audioUrl;
    const dl = document.createElement("a");
    dl.href = audioUrl;
    dl.download = "belleissac_narration.wav";
    dl.textContent = "⬇ mp3/wav 다운로드";
    dl.className = "btn";
    dl.style.display = "inline-block";
    dl.style.marginTop = "10px";
    wrap.append(audio, document.createElement("br"), dl);
    // 발행 이력 저장
    history.save({
      type: "dubbing",
      keyword: document.getElementById("s1-keyword").value.trim(),
      content: `더빙 음성 생성 완료 (${voice})`,
      status: "draft"
    });
    setStatus("s5-status", "완료 ✓");
  } catch (e) { setStatus("s5-status", ""); alert(e.message); }
};

// ---------- Scene parsing (shared by CapCut export + Veo) ----------
function parseScenes() {
  // scriptText는 "| 장면 | 시간 | 화면 설명 | 내레이션 |" 형태의 마크다운 표
  const rows = state.scriptText
    .split("\n")
    .filter(l => l.includes("|"))
    .map(l => l.split("|").map(c => c.trim()).filter(Boolean))
    .filter(cells => cells.length >= 3 && !/^-+$/.test(cells[0]) && !/^장면$/.test(cells[0]));
  return rows.map((cells, i) => ({
    scene: cells[0] || String(i + 1),
    time: cells[1] || "",
    imageDesc: cells[2] || "",
    narration: cells[3] || ""
  }));
}

function dataUrlToBase64(dataUrl) {
  return dataUrl.split(",")[1];
}

// ---------- 🅐 CapCut 파이프라인 에셋 패키지 ----------
document.getElementById("s5-export-capcut").onclick = async () => {
  if (typeof JSZip === "undefined") return alert("JSZip 로드에 실패했습니다. 인터넷 연결을 확인해주세요.");
  if (!state.generatedImages.length) return alert("먼저 ④단계에서 이미지를 생성해주세요.");
  setStatus("s5-export-status", "패키지 구성 중...");
  try {
    const zip = new JSZip();
    const scenes = parseScenes();

    state.generatedImages.forEach((img, i) => {
      const ext = img.dataUrl.includes("png") ? "png" : "jpg";
      zip.file(`images/scene_${String(i + 1).padStart(2, "0")}.${ext}`, dataUrlToBase64(img.dataUrl), { base64: true });
    });

    if (state.dubbingAudioUrl) {
      zip.file("audio/narration.wav", dataUrlToBase64(state.dubbingAudioUrl), { base64: true });
    }

    const manifest = {
      project: "The Naham / 벨이삭",
      created_at: new Date().toISOString(),
      voice: state.dubbingVoice,
      script_raw: state.scriptText,
      blog_source: state.blogText.slice(0, 300) + (state.blogText.length > 300 ? "..." : ""),
      scenes: scenes.map((s, i) => ({
        index: i + 1,
        scene_label: s.scene,
        time: s.time,
        image_description: s.imageDesc,
        narration: s.narration,
        image_file: state.generatedImages[i] ? `images/scene_${String(i + 1).padStart(2, "0")}.${state.generatedImages[i].dataUrl.includes("png") ? "png" : "jpg"}` : null
      })),
      audio_file: state.dubbingAudioUrl ? "audio/narration.wav" : null,
      note: "이 파일을 260713 CAPCUTAUTO 입력 폴더에 넣으면 pyJianYingDraft + ffmpeg 파이프라인이 자막·컷 편집을 적용해 9:16 영상을 자동 생성합니다."
    };
    zip.file("scene_manifest.json", JSON.stringify(manifest, null, 2));

    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "belleissac_capcut_package.zip";
    a.click();
    setStatus("s5-export-status", "다운로드 완료 ✓");
  } catch (e) {
    setStatus("s5-export-status", "");
    alert("패키지 생성 실패: " + e.message);
  }
};

// ---------- 🅑 Veo 영상 생성 (옵션) ----------
async function callVeoGenerate(prompt, model) {
  const startRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:predictLongRunning?key=${state.geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instances: [{ prompt }], parameters: { aspectRatio: "9:16" } })
    }
  );
  if (!startRes.ok) throw new Error(`Veo 요청 오류 (${startRes.status}): ${await startRes.text()}`);
  const { name: opName } = await startRes.json();

  // 폴링 (최대 ~3분, 5초 간격)
  for (let i = 0; i < 36; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const opRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${opName}?key=${state.geminiKey}`
    );
    if (!opRes.ok) throw new Error(`Veo 상태 조회 오류 (${opRes.status})`);
    const op = await opRes.json();
    if (op.done) {
      const video = op.response?.generateVideoResponse?.generatedSamples?.[0]?.video
                 || op.response?.videos?.[0];
      const uri = video?.uri || video?.video?.uri;
      if (!uri) throw new Error("Veo 결과에서 영상 URI를 찾지 못했습니다.");
      const videoRes = await fetch(`${uri}&key=${state.geminiKey}`);
      const blob = await videoRes.blob();
      return URL.createObjectURL(blob);
    }
  }
  throw new Error("Veo 생성 시간이 초과되었습니다 (3분).");
}

document.getElementById("s5-veo-run").onclick = async () => {
  if (!state.geminiKey) return alert("⚙️ API 설정에서 Gemini API 키를 입력해주세요.");
  const scenes = parseScenes();
  if (!scenes.length) return alert("먼저 ③단계에서 쇼츠 대본을 기획해주세요.");
  const model = document.getElementById("s5-veo-model").value;
  const grid = document.getElementById("s5-veo-grid");
  grid.innerHTML = "";
  for (let i = 0; i < scenes.length; i++) {
    setStatus("s5-veo-status", `장면 ${i + 1}/${scenes.length} 생성 중... (1~2분 소요)`);
    try {
      const prompt = (scenes[i].imageDesc || scenes[i].narration) + IMAGE_STYLE_SUFFIX;
      const videoUrl = await callVeoGenerate(prompt, model);
      const video = document.createElement("video");
      video.src = videoUrl;
      video.controls = true;
      video.muted = true;
      grid.appendChild(video);
    } catch (e) {
      console.error(e);
      const fail = document.createElement("div");
      fail.className = "empty-note";
      fail.textContent = `장면 ${i + 1}: 실패 (${e.message})`;
      grid.appendChild(fail);
    }
  }
  setStatus("s5-veo-status", "완료 ✓");
};

// ---------- Helpers ----------
function setStatus(id, msg) { document.getElementById(id).textContent = msg; }
function copyEl(id) {
  const text = document.getElementById(id).textContent;
  if (!text) return;
  navigator.clipboard.writeText(text);
  setStatus(id.replace("output", "status"), "복사됨 ✓");
}
