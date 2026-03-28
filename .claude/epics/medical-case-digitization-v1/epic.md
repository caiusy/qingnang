---
name: medical-case-digitization-v1
status: completed
created: 2026-03-28T11:13:25Z
updated: 2026-03-28T11:47:56Z
progress: 100%
prd: .claude/prds/medical-case-digitization-v1.md
github: (will be set on sync)
---

# Epic: medical-case-digitization-v1

## Overview
Deliver a usable V1 WeChat Mini Program for personal medical case management with local-first storage, date/category management, duplicate warning, Markdown export, and PIN access protection.

## Architecture Decisions
1. Local-first data and file storage.
2. Service boundaries: CaseRepository, CategoryRepository, ExportService, SecurityService, OCRService.
3. OCR provider abstraction with deterministic fallback chain.

## Technical Approach
### Frontend Components
- Unlock screen (PIN setup/unlock/change).
- Case list page (date grouping, filter, search).
- Case editor page (camera/album, fields, OCR button).
- Export page (all vs selected export).
- Settings page (category management, OCR status hints).

### Backend Services
- No mandatory backend for V1 business logic.
- OCR can be called via provider APIs with secure key strategy.

### Infrastructure
- WeChat developer tool + device preview testing.
- Release via standard code upload, review, and publish flow.

## Implementation Strategy
1. Ship core case flow first without OCR dependency.
2. Add OCR as optional enhancement with safe fallback.
3. Keep modules replaceable for V2 upgrades.

## Task Breakdown Preview
- 001 Data model and local storage
- 002 Case capture CRUD and category management
- 003 Date grouping and search
- 004 Duplicate warning by date and title
- 005 Markdown export (all and selected)
- 006 PIN lock and access control
- 007 OCR abstraction with OCR.Space
- 008 Baidu fallback and manual fallback

## Dependencies
- 001 -> 002/003/004/005/007
- 002 -> 004/005
- 007 -> 008
- 006 can run in parallel with 003/004/005

## Success Criteria (Technical)
- Core save/edit/browse/export works offline-first.
- OCR failures never block save flow.
- Export output is stable and readable.
- PIN lock reliably gates access.

## Estimated Effort
- Total tasks: 8
- Estimated effort: 20-28 hours

## Tasks Created
- [x] 001.md - Data model and local storage (parallel: false)
- [x] 002.md - Case CRUD and categories (parallel: false)
- [x] 003.md - Date list and search (parallel: true)
- [x] 004.md - Duplicate warning (parallel: true)
- [x] 005.md - Markdown export (parallel: true)
- [x] 006.md - PIN lock (parallel: true)
- [x] 007.md - OCR.Space integration (parallel: false)
- [x] 008.md - Baidu fallback and manual fallback (parallel: false)

Total tasks: 8
Parallel tasks: 4
Sequential tasks: 4
Estimated total effort: 20-28 hours
