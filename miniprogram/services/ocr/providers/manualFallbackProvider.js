function manualFallback() {
  return {
    ok: false,
    provider: "manual",
    reason: "manual_entry_required",
    text: "",
  };
}

module.exports = {
  manualFallback,
};
