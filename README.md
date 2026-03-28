# medical-case-miniapp-ccpm

Local-first WeChat Mini Program for personal medical case digitization.

## What is included

- CCPM planning workspace and completed V1 task set.
- Mini Program skeleton with:
  - PIN lock/unlock
  - Case CRUD with date grouping and search
  - Category management
  - Duplicate warning (same date + title)
  - Markdown export (all/selected)
  - OCR fallback chain: OCR.Space -> Baidu -> manual input

## Open in WeChat DevTools

1. Open WeChat DevTools.
2. Import this folder: `/Users/caius/medical-case-miniapp-ccpm`.
3. Use your own Mini Program `AppID` in `project.config.json`.
4. Ensure `miniprogramRoot` is `miniprogram/`.

## OCR setup

1. Copy example config:

```bash
cp miniprogram/config/ocr.local.example.js miniprogram/config/ocr.local.js
```

2. Fill keys in `miniprogram/config/ocr.local.js`.
3. Keep `ocr.local.js` local only (already in `.gitignore`).

## Tests

```bash
node tests/caseRepository.test.js
node tests/securityService.test.js
node tests/markdownExportService.test.js
node tests/ocrService.test.js
```

## Notes

- OCR is manual-trigger only from case edit page.
- If OCR providers fail or keys are missing, app falls back to manual entry.
- Export writes `.md` into Mini Program user data path and copies the path to clipboard.
