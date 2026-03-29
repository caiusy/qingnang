function isHttpUrl(path) {
  return /^https?:\/\//i.test(String(path || ""));
}

function canReadFile(path) {
  try {
    const fs = wx.getFileSystemManager();
    fs.readFileSync(path, "base64");
    return true;
  } catch (error) {
    return false;
  }
}

function downloadToLocal(url) {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
          resolve(res.tempFilePath);
          return;
        }
        reject(new Error(`Download failed with status ${res.statusCode}`));
      },
      fail: (error) => {
        reject(new Error(`downloadFile failed: ${error.errMsg || "unknown error"}`));
      },
    });
  });
}

function getImageInfoPath(src) {
  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src,
      success: (res) => {
        if (res && res.path) {
          resolve(res.path);
          return;
        }
        reject(new Error("getImageInfo returned empty path"));
      },
      fail: (error) => {
        reject(new Error(`getImageInfo failed: ${error.errMsg || "unknown error"}`));
      },
    });
  });
}

async function ensureReadableImagePath(rawPath) {
  const source = String(rawPath || "").trim();
  if (!source) {
    throw new Error("Image path is empty");
  }

  if (canReadFile(source)) {
    return source;
  }

  try {
    const infoPath = await getImageInfoPath(source);
    if (canReadFile(infoPath)) {
      return infoPath;
    }
  } catch (error) {
    // continue to other strategies
  }

  if (isHttpUrl(source)) {
    const downloaded = await downloadToLocal(source);
    if (canReadFile(downloaded)) {
      return downloaded;
    }
  }

  throw new Error(`Image path is not readable: ${source}`);
}

module.exports = {
  ensureReadableImagePath,
};
