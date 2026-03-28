const DEFAULT_NAMESPACE = "mcd:v1";

function createMemoryStorage(namespace = DEFAULT_NAMESPACE) {
  const data = new Map();

  function withNamespace(key) {
    return `${namespace}:${key}`;
  }

  return {
    get(key) {
      const namespaced = withNamespace(key);
      return data.has(namespaced) ? data.get(namespaced) : null;
    },

    set(key, value) {
      data.set(withNamespace(key), value);
      return true;
    },

    remove(key) {
      return data.delete(withNamespace(key));
    },

    keys(prefix = "") {
      const namespacedPrefix = withNamespace(prefix);
      return Array.from(data.keys())
        .filter((k) => k.startsWith(namespacedPrefix))
        .map((k) => k.replace(`${namespace}:`, ""));
    },
  };
}

function createWxStorage(namespace = DEFAULT_NAMESPACE) {
  if (typeof wx === "undefined") {
    throw new Error("wx runtime is not available");
  }

  function withNamespace(key) {
    return `${namespace}:${key}`;
  }

  return {
    get(key) {
      try {
        const value = wx.getStorageSync(withNamespace(key));
        return value === "" ? null : value;
      } catch (error) {
        throw new Error(`Failed to read key '${key}': ${error.message}`);
      }
    },

    set(key, value) {
      try {
        wx.setStorageSync(withNamespace(key), value);
        return true;
      } catch (error) {
        throw new Error(`Failed to write key '${key}': ${error.message}`);
      }
    },

    remove(key) {
      try {
        wx.removeStorageSync(withNamespace(key));
        return true;
      } catch (error) {
        throw new Error(`Failed to remove key '${key}': ${error.message}`);
      }
    },

    keys(prefix = "") {
      try {
        const info = wx.getStorageInfoSync();
        const namespacedPrefix = withNamespace(prefix);
        return info.keys
          .filter((k) => k.startsWith(namespacedPrefix))
          .map((k) => k.replace(`${namespace}:`, ""));
      } catch (error) {
        throw new Error(`Failed to list storage keys: ${error.message}`);
      }
    },
  };
}

module.exports = {
  DEFAULT_NAMESPACE,
  createMemoryStorage,
  createWxStorage,
};
