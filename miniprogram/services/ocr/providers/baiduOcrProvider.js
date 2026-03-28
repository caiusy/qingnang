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

async function getAccessToken(config) {
  const tokenRes = await request({
    url: "https://aip.baidubce.com/oauth/2.0/token",
    method: "POST",
    data: {
      grant_type: "client_credentials",
      client_id: config.apiKey,
      client_secret: config.secretKey,
    },
  });

  const token = tokenRes.data && tokenRes.data.access_token;
  if (!token) {
    throw new Error("Baidu OCR access token fetch failed");
  }
  return token;
}

async function recognizeWithBaidu(imagePath, config) {
  if (!config || !config.apiKey || !config.secretKey) {
    throw new Error("Baidu OCR API key/secret is not configured");
  }

  const imageBase64 = readFileAsBase64(imagePath);
  const accessToken = await getAccessToken(config);

  const ocrRes = await request({
    url: `https://aip.baidubce.com/rest/2.0/ocr/v1/general_basic?access_token=${accessToken}`,
    method: "POST",
    header: {
      "content-type": "application/x-www-form-urlencoded",
    },
    data: {
      image: imageBase64,
      language_type: "CHN_ENG",
    },
  });

  const words = (ocrRes.data && ocrRes.data.words_result) || [];
  const text = words.map((item) => item.words).join("\n").trim();
  if (!text) {
    throw new Error("Baidu OCR returned empty text");
  }

  return {
    ok: true,
    provider: "baidu",
    text,
  };
}

module.exports = {
  recognizeWithBaidu,
};
