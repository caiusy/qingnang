const { ensureReadableImagePath } = require("./imagePath");

function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      success: resolve,
      fail: reject,
    });
  });
}

function readFileAsBase64(imagePath) {
  const fs = wx.getFileSystemManager();
  return fs.readFileSync(imagePath, "base64");
}

function parseErrorMessage(payload) {
  const messageRaw = payload && payload.ErrorMessage;
  if (Array.isArray(messageRaw)) {
    return messageRaw.map((m) => String(m)).join(" ");
  }
  return String(messageRaw || "").trim();
}

async function recognizeWithOcrSpace(imagePath, config) {
  if (!config || !config.apiKey) {
    throw new Error("OCR.Space API key is not configured");
  }

  const localPath = await ensureReadableImagePath(imagePath);
  const imageBase64 = readFileAsBase64(localPath);
  const response = await request({
    url: "https://api.ocr.space/parse/image",
    method: "POST",
    header: {
      "content-type": "application/x-www-form-urlencoded",
    },
    data: {
      apikey: config.apiKey,
      language: config.language || "chs",
      isOverlayRequired: "false",
      OCREngine: "2",
      detectOrientation: "true",
      scale: "true",
      base64Image: `data:image/jpeg;base64,${imageBase64}`,
    },
  });

  const payload = response.data || {};
  const errorMessage = parseErrorMessage(payload);
  if (payload.IsErroredOnProcessing && errorMessage) {
    throw new Error(`OCR.Space returned error: ${errorMessage}`);
  }

  const parsed = payload.ParsedResults && payload.ParsedResults[0];
  const text = parsed ? String(parsed.ParsedText || "").trim() : "";
  if (!text) {
    throw new Error("OCR.Space returned empty text");
  }

  return {
    ok: true,
    provider: "ocr_space",
    text,
  };
}

function testOcrSpaceCredentials(config) {
  return new Promise((resolve, reject) => {
    if (!config || !config.apiKey) {
      reject(new Error("OCR.Space API key is not configured"));
      return;
    }

    wx.request({
      url: "https://api.ocr.space/parse/imageurl",
      method: "POST",
      header: {
        "content-type": "application/x-www-form-urlencoded",
      },
      data: {
        apikey: config.apiKey,
        language: config.language || "chs",
        url: "https://ocr.space/Content/Images/receipt-ocr-original.jpg",
      },
      success: (res) => {
        const payload = res.data || {};
        const isErrored = Boolean(payload.IsErroredOnProcessing);
        const messages = Array.isArray(payload.ErrorMessage)
          ? payload.ErrorMessage.map((m) => String(m)).join(" ")
          : String(payload.ErrorMessage || "");

        if (isErrored && /api key|not valid|invalid/i.test(messages)) {
          reject(new Error("OCR.Space API key is invalid"));
          return;
        }

        const likelyTlsProblem = /TLS|network socket disconnected|secure TLS connection/i.test(messages);
        resolve({
          ok: true,
          provider: "ocr_space",
          message: likelyTlsProblem
            ? "OCR.Space reachable but current network/TLS may block upload API"
            : isErrored
              ? "OCR.Space reachable, key accepted"
              : "OCR.Space key is valid",
          detail: messages,
        });
      },
      fail: (error) => {
        reject(new Error(`OCR.Space test failed: ${error.errMsg || "unknown error"}`));
      },
    });
  });
}

module.exports = {
  recognizeWithOcrSpace,
  testOcrSpaceCredentials,
};
