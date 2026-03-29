# QingNang iOS Template

This folder contains a SwiftUI iOS app template rebuilt from the current miniapp workflow.

## Included flows

- PIN setup/unlock
- Local-first case CRUD (JSON in app sandbox)
- Duplicate check by `patient + caseDate + title`
- Search/filter by patient/title/notes/exam/treatment
- Markdown export text generation
- OCR/AI hooks (UI + placeholder service, easy to replace with real API)

## Run in Xcode

1. Open Xcode and create a new iOS App project named `QingNang`.
2. Replace the generated Swift files with the files in this folder.
3. Ensure deployment target is iOS 16.0+.
4. Build and run on simulator/device.

## GitHub naming

Suggested repository name: `qingnang`.
