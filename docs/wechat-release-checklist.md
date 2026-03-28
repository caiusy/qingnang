# WeChat Deployment and Release Checklist

## Development

1. Open project in WeChat DevTools.
2. Confirm `project.config.json` uses your real `appid`.
3. Run through key flows on simulator and device preview:
   - PIN setup/unlock
   - Create/edit/delete case
   - Duplicate warning
   - Export all/selected markdown
   - OCR manual trigger and fallback

## Pre-release

1. Verify OCR keys are configured in local-only file `miniprogram/config/ocr.local.js`.
2. Confirm no secrets are committed (`ocr.local.js` is ignored).
3. Re-run node tests in `tests/`.

## Submit for review

1. Upload code in WeChat DevTools.
2. Add version notes clearly describing this as personal case management tool.
3. Ensure privacy policy text is complete and matches actual data usage.
4. Submit for review and publish after approval.
