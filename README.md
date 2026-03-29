# qingnang

Local-first WeChat Mini Program for personal medical case digitization.

## iOS template

- New SwiftUI template is available at `ios/QingNang/`.
- It keeps the same core model and local-first flow, and uses `patient + date + title` as dedupe key.

## What is included

- CCPM planning workspace and completed V1 task set.
- Mini Program skeleton with:
  - PIN lock/unlock
  - Case CRUD with date grouping and search
  - Structured case fields: patient + exam result + treatment advice
  - Category management
  - Duplicate warning (same date + title)
  - Markdown export (all/selected)
  - AI interpretation for prescription/treatment advice (Gemini, manual trigger)
  - OCR fallback chain: Gemini -> OCR.Space -> Baidu -> manual input

## Open in WeChat DevTools

1. Open WeChat DevTools.
2. Import this folder: `/Users/caius/medical-case-miniapp-ccpm`.
3. Use your own Mini Program `AppID` in `project.config.json`.
4. Ensure `miniprogramRoot` is `miniprogram/`.

## OCR setup

默认不内置可用 Key。请在小程序里配置：

1. 打开「设置」页面。
2. 在「OCR 接口配置」中填写 Gemini / OCR.Space / 百度 OCR 的 key。
3. 先点「自动获取模型」加载 Gemini 可用模型并选择。
4. 点「测试 Gemini OCR」确认 key 与模型有效，再按需测试其它引擎。
5. 点击「保存 OCR 配置」。

可选：你也可以通过本地文件预填配置（仅开发环境）：

```bash
cp miniprogram/config/ocr.local.example.js miniprogram/config/ocr.local.js
```

`ocr.local.js` 会被 `.gitignore` 忽略，不会提交。

## Tests

```bash
node tests/caseRepository.test.js
node tests/securityService.test.js
node tests/markdownExportService.test.js
node tests/ocrService.test.js
node tests/ocrSettingsService.test.js
node tests/recordExtractor.test.js
node tests/caseClassifier.test.js
```

## Notes

- OCR is manual-trigger only from case edit page.
- If OCR providers fail or keys are missing, app falls back to manual entry.
- Export writes `.md` into Mini Program user data path and copies the path to clipboard.
