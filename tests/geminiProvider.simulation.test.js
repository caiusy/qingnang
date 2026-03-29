const assert = require("assert");
const {
  interpretTreatmentWithGemini,
  listGeminiModels,
  recognizeWithGemini,
  testGeminiCredentials,
} = require("../miniprogram/services/ocr/providers/geminiOcrProvider");

function installWxMock() {
  const sampleBase64 = Buffer.from("fake-image-binary").toString("base64");

  global.wx = {
    request(options) {
      const url = String(options.url || "");

      if (/\/v1(beta)?\/models$/.test(url)) {
        options.success({
          data: {
            models: [
              {
                name: "models/gemini-2.5-pro",
                displayName: "Gemini 2.5 Pro",
                inputTokenLimit: 1048576,
                outputTokenLimit: 65536,
                supportedGenerationMethods: ["generateContent"],
              },
              {
                name: "models/gemini-1.5-flash",
                displayName: "Gemini 1.5 Flash",
                inputTokenLimit: 1048576,
                outputTokenLimit: 8192,
                supportedGenerationMethods: ["generateContent"],
              },
              {
                name: "models/gemini-pro",
                displayName: "Gemini Pro",
                inputTokenLimit: 30720,
                outputTokenLimit: 2048,
                supportedGenerationMethods: ["generateContent"],
              },
            ],
          },
        });
        return;
      }

      const badModel = /models\/gemini-bad:generateContent/.test(url);
      if (badModel) {
        options.success({
          data: {
            error: {
              message: "Model not found",
            },
          },
        });
        return;
      }

      if (/generateContent/.test(url)) {
        const promptText =
          options.data &&
          options.data.contents &&
          options.data.contents[0] &&
          options.data.contents[0].parts &&
          options.data.contents[0].parts[0] &&
          options.data.contents[0].parts[0].text;

        if (/clinical note assistant/i.test(String(promptText || ""))) {
          options.success({
            data: {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: [
                          "核心说明：方药用于清热解毒、缓解咽痛与咳嗽。",
                          "用药要点：阿莫西林按医嘱足疗程，避免自行停药。",
                          "护理建议：多饮温水，清淡饮食，避免辛辣刺激。",
                          "复诊提示：3日内症状无缓解或加重请复诊。",
                          "风险提醒：若出现皮疹、呼吸困难等过敏表现应立即就医。",
                        ].join("\n"),
                      },
                    ],
                  },
                },
              ],
            },
          });
          return;
        }

        options.success({
          data: {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        plain_text: ["患者：张三", "日期：2026-03-28"].join("\n"),
                        table_markdown: [
                          "| 项目 | 结果 |",
                          "|---|---|",
                          "| 白细胞 | 7.3 |",
                          "| 血红蛋白 | 131 |",
                        ].join("\n"),
                        key_fields: {
                          patient: "张三",
                          visit_date: "2026-03-28 09:30",
                          diagnosis: "上呼吸道感染",
                          prescription: "阿莫西林 3 天",
                          treatment_advice: "多饮水，三日复查",
                        },
                      }),
                    },
                  ],
                },
              },
            ],
          },
        });
        return;
      }

      options.fail({ errMsg: `Unhandled request URL in test: ${url}` });
    },

    getFileSystemManager() {
      return {
        accessSync(filePath) {
          if (!filePath || /missing/.test(filePath)) {
            throw new Error("file not found");
          }
        },
        readFileSync(filePath, encoding) {
          if (encoding !== "base64") {
            throw new Error("encoding not supported in test");
          }
          if (!filePath || /missing/.test(filePath)) {
            throw new Error("file not found");
          }
          return sampleBase64;
        },
      };
    },

    getImageInfo(options) {
      options.fail({ errMsg: "not needed in this test" });
    },

    downloadFile(options) {
      options.fail({ errMsg: "not needed in this test" });
    },
  };
}

async function runGeminiProviderSimulation() {
  installWxMock();

  const models = await listGeminiModels({ apiKey: "fake-key" });
  assert.ok(models.length >= 2, "should list selectable Gemini models");
  assert.equal(models[0].name, "gemini-2.5-pro", "should normalize model names");

  const testResult = await testGeminiCredentials({ apiKey: "fake-key", model: "gemini-1.5-flash" });
  assert.equal(testResult.ok, true, "credential test should pass with mocked key");
  assert.ok(/Recommended model/i.test(testResult.message), "should return recommended model info");

  const recognized = await recognizeWithGemini("/tmp/local-image.jpg", {
    apiKey: "fake-key",
    model: "gemini-bad",
  });

  assert.equal(recognized.ok, true, "OCR should succeed via fallback model");
  assert.equal(recognized.provider, "gemini", "provider should be gemini");
  assert.equal(recognized.model, "gemini-2.5-pro", "should fallback to discovered best model");
  assert.ok(recognized.text.includes("| 项目 | 结果 |"), "should preserve table markdown text");
  assert.equal(recognized.structured.keyFields.patient, "张三", "should parse structured key fields");
  assert.equal(recognized.structured.keyFields.prescription, "阿莫西林 3 天", "should keep prescription field");

  const interpretation = await interpretTreatmentWithGemini(
    { apiKey: "fake-key", model: "gemini-2.5-pro" },
    {
      examResult: "白细胞升高",
      prescription: "阿莫西林 3 天",
      treatmentAdvice: "多饮水，三日复查",
    }
  );
  assert.equal(interpretation.ok, true, "interpretation should succeed");
  assert.ok(interpretation.markdown.includes("AI解读"), "interpretation markdown should include heading");
}

runGeminiProviderSimulation()
  .then(() => {
    console.log("geminiProvider.simulation.test.js passed");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
