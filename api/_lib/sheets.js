const { google } = require("googleapis");

// 명함 데이터를 Google Sheet 한 행으로 append
// 시트 헤더(1행)에 맞춰 순서를 아래와 같이 고정:
// timestamp | name | title | company | email | phone | country | address | website | notes | chat_id
async function appendCardRow(card, chatId) {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  const sheetId = process.env.GOOGLE_SHEET_ID;

  if (!email || !rawKey || !sheetId) {
    console.warn("Google Sheets 연동 미설정 — 저장 건너뜀");
    return false;
  }

  const privateKey = rawKey.replace(/\\n/g, "\n");
  const auth = new google.auth.JWT(email, null, privateKey, [
    "https://www.googleapis.com/auth/spreadsheets"
  ]);
  const sheets = google.sheets({ version: "v4", auth });

  const sheetName = process.env.GOOGLE_SHEET_TAB || "명함DB";

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `${sheetName}!A:K`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [[
        new Date().toISOString(),
        card.name, card.title, card.company, card.email, card.phone,
        card.country, card.address, card.website, card.notes,
        String(chatId)
      ]]
    }
  });

  return true;
}

module.exports = { appendCardRow };
