const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;
const FILE_API = `https://api.telegram.org/file/bot${TOKEN}`;

async function sendMessage(chatId, text) {
  const res = await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true })
  });
  if (!res.ok) {
    const err = await res.text();
    console.error("telegram sendMessage failed:", err);
  }
  return res;
}

// 텔레그램 photo 배열 중 가장 큰 해상도 파일을 다운로드해 base64로 반환
async function downloadLargestPhoto(photoArray) {
  const largest = photoArray[photoArray.length - 1];
  const fileInfoRes = await fetch(`${API}/getFile?file_id=${largest.file_id}`);
  const fileInfo = await fileInfoRes.json();
  if (!fileInfo.ok) throw new Error("getFile 실패: " + JSON.stringify(fileInfo));

  const fileRes = await fetch(`${FILE_API}/${fileInfo.result.file_path}`);
  const buf = Buffer.from(await fileRes.arrayBuffer());
  const ext = fileInfo.result.file_path.split(".").pop().toLowerCase();
  const mimeType = ext === "png" ? "image/png" : "image/jpeg";
  return { base64: buf.toString("base64"), mimeType };
}

module.exports = { sendMessage, downloadLargestPhoto };
