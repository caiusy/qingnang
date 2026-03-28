const PIN_META_KEY = "security:pin:meta";
const MAX_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 30 * 1000;

function nowMs() {
  return Date.now();
}

function simpleHash(input) {
  const text = String(input);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function validatePin(pin) {
  if (!/^\d{4,8}$/.test(String(pin || ""))) {
    throw new Error("PIN must be 4-8 digits");
  }
}

function createSecurityService(adapter, options = {}) {
  if (!adapter) {
    throw new Error("Storage adapter is required");
  }

  const hashPin = options.hashPin || simpleHash;

  function loadMeta() {
    return (
      adapter.get(PIN_META_KEY) || {
        pin_hash: null,
        failed_attempts: 0,
        lock_until: 0,
        updated_at: null,
      }
    );
  }

  function saveMeta(meta) {
    adapter.set(PIN_META_KEY, meta);
  }

  function isLocked() {
    const meta = loadMeta();
    return Number(meta.lock_until || 0) > nowMs();
  }

  function isPinSet() {
    const meta = loadMeta();
    return Boolean(meta.pin_hash);
  }

  function setupPin(pin) {
    validatePin(pin);
    const meta = loadMeta();
    const next = {
      ...meta,
      pin_hash: hashPin(String(pin)),
      failed_attempts: 0,
      lock_until: 0,
      updated_at: new Date().toISOString(),
    };
    saveMeta(next);
    return true;
  }

  function verifyPin(pin) {
    validatePin(pin);
    const meta = loadMeta();

    if (!meta.pin_hash) {
      return { ok: false, reason: "pin_not_set" };
    }

    if (Number(meta.lock_until || 0) > nowMs()) {
      return { ok: false, reason: "locked", lock_until: meta.lock_until };
    }

    if (hashPin(String(pin)) === meta.pin_hash) {
      saveMeta({
        ...meta,
        failed_attempts: 0,
        lock_until: 0,
        updated_at: new Date().toISOString(),
      });
      return { ok: true };
    }

    const failedAttempts = Number(meta.failed_attempts || 0) + 1;
    const lockUntil = failedAttempts >= MAX_ATTEMPTS ? nowMs() + LOCK_WINDOW_MS : 0;
    saveMeta({
      ...meta,
      failed_attempts: failedAttempts,
      lock_until: lockUntil,
      updated_at: new Date().toISOString(),
    });

    return {
      ok: false,
      reason: lockUntil ? "locked" : "invalid_pin",
      failed_attempts: failedAttempts,
      lock_until: lockUntil,
    };
  }

  function updatePin(currentPin, nextPin) {
    const verified = verifyPin(currentPin);
    if (!verified.ok) {
      return verified;
    }
    setupPin(nextPin);
    return { ok: true };
  }

  return {
    isLocked,
    isPinSet,
    setupPin,
    updatePin,
    verifyPin,
  };
}

module.exports = {
  PIN_META_KEY,
  createSecurityService,
  simpleHash,
};
