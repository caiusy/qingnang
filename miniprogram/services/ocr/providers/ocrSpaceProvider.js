function recognizeWithOcrSpace(imagePath, config) {
  return new Promise((resolve, reject) => {
    if (!config || !config.apiKey) {
      reject(new Error("OCR.Space API key is not configured"));
      return;
    }

    wx.uploadFile({
      url: "https://api.ocr.space/parse/image",
      filePath: imagePath,
      name: "filename",
      formData: {
        apikey: config.apiKey,
        language: config.language || "chs",
        isOverlayRequired: "false",
      },
      success: (res) => {
        try {
          const payload = JSON.parse(res.data || "{}");
          const parsed = payload.ParsedResults && payload.ParsedResults[0];
          const text = parsed ? String(parsed.ParsedText || "").trim() : "";
          if (!text) {
            reject(new Error("OCR.Space returned empty text"));
            return;
          }
          resolve({
            ok: true,
            provider: "ocr_space",
            text,
          });
        } catch (error) {
          reject(new Error(`OCR.Space response parse failed: ${error.message}`));
        }
      },
      fail: (error) => {
        reject(new Error(`OCR.Space request failed: ${error.errMsg || "unknown error"}`));
      },
    });
  });
}

module.exports = {
  recognizeWithOcrSpace,
};
