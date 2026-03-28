const assert = require("assert");
const { createSecurityService } = require("../miniprogram/services/securityService");
const { createMemoryStorage } = require("../miniprogram/services/storageAdapter");

function runSecurityServiceTests() {
  const adapter = createMemoryStorage("test:security");
  const security = createSecurityService(adapter);

  assert.equal(security.isPinSet(), false, "pin should not be set initially");

  security.setupPin("123456");
  assert.equal(security.isPinSet(), true, "pin should be set after setup");

  let result = security.verifyPin("123456");
  assert.equal(result.ok, true, "correct pin should unlock");

  result = security.verifyPin("111111");
  assert.equal(result.ok, false, "wrong pin should fail");
  assert.equal(result.reason, "invalid_pin", "wrong pin should return invalid reason");

  result = security.updatePin("123456", "654321");
  assert.equal(result.ok, true, "pin update should succeed with old pin");

  result = security.verifyPin("654321");
  assert.equal(result.ok, true, "new pin should be valid");
}

runSecurityServiceTests();
console.log("securityService.test.js passed");
