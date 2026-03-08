const DEFAULT_SERVER_URL = "http://127.0.0.1:8000/translate";

chrome.runtime.onInstalled.addListener(() => {
  console.log("Sentence Tooltip Translator installed");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "TRANSLATE_TEXT") {
    return;
  }

  const text = (message.text || "").trim();
  if (!text) {
    sendResponse({
      success: false,
      error: "Empty text"
    });
    return;
  }

  fetch(DEFAULT_SERVER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text,
      source_lang: "auto",
      target_lang: "ko"
    })
  })
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`HTTP ${response.status} ${body}`.trim());
      }
      return response.json();
    })
    .then((data) => {
      sendResponse({
        success: true,
        translated_text: data.translated_text || ""
      });
    })
    .catch((error) => {
      console.error("Translation request failed:", error);
      sendResponse({
        success: false,
        error: error.message || "Translation failed"
      });
    });

  return true;
});