const { sendMessage, downloadLargestPhoto } = require("./_lib/telegram");
const { extractCardInfo } = require("./_lib/gemini");
const { generateEmailDrafts } = require("./_lib/claude");
const { appendCardRow } = require("./_lib/sheets");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(200).send("BelleissaCTelegram_bot webhook alive");
    return;
  }

  // 주의: 서버리스 함수는 응답을 보내면 곧 인스턴스가 정지될 수 있으므로,
  // 아래 처리를 모두 끝낸 뒤(finally)에 응답한다.
  // Vercel Hobby 플랜은 함수 실행이 기본 10초로 제한됨 — vercel.json의 maxDuration 참고.
  try {
    const update = req.body;
    const message = update?.message;
    if (!message) return;

    const chatId = message.chat.id;

    if (message.text === "/start") {
      await sendMessage(
        chatId,
        "안녕하세요! 벨이삭 명함 스캔 봇입니다 🌾\n" +
        "박람회에서 받은 명함 사진을 보내주시면 자동으로 정보를 인식하고, " +
        "국문/영문 첫 접촉 이메일 초안까지 만들어 드립니다."
      );
      return;
    }

    if (!message.photo) return;

    await sendMessage(chatId, "📇 명함 인식 중입니다...");

    const photoFile = await downloadLargestPhoto(message.photo);
    const card = await extractCardInfo(photoFile);

    if (!card.name && !card.company && !card.email) {
      await sendMessage(chatId, "⚠️ 명함에서 정보를 읽지 못했습니다. 더 선명한 사진으로 다시 시도해주세요.\n" + (card.notes || ""));
      return;
    }

    const summary =
      `✅ 명함 인식 완료\n` +
      `이름: ${card.name || "-"}\n` +
      `직함: ${card.title || "-"}\n` +
      `회사: ${card.company || "-"}\n` +
      `이메일: ${card.email || "-"}\n` +
      `전화: ${card.phone || "-"}\n` +
      `국가: ${card.country || "-"}\n` +
      (card.notes ? `비고: ${card.notes}\n` : "");
    await sendMessage(chatId, summary);

    const saved = await appendCardRow(card, chatId).catch(err => {
      console.error("sheets append 실패:", err);
      return false;
    });
    if (!saved) {
      await sendMessage(chatId, "ℹ️ Google Sheets 저장은 아직 미설정 상태라 건너뛰었습니다. (관리자에게 환경변수 설정 요청)");
    }

    if (!card.email) {
      await sendMessage(chatId, "이메일 주소를 찾지 못해 이메일 초안 생성은 생략했습니다.");
      return;
    }

    await sendMessage(chatId, "✍️ 국문/영문 이메일 초안 작성 중입니다...");
    const draft = await generateEmailDrafts(card);
    await sendMessage(chatId, draft);
  } catch (err) {
    console.error("telegram-webhook error:", err);
    const chatId = req.body?.message?.chat?.id;
    if (chatId) {
      await sendMessage(chatId, "❌ 처리 중 오류가 발생했습니다: " + err.message).catch(() => {});
    }
  } finally {
    res.status(200).json({ ok: true });
  }
};
