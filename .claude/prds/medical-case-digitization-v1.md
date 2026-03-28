---
name: medical-case-digitization-v1
description: WeChat Mini Program for personal case digitization with local-first storage
status: backlog
created: 2026-03-28T11:13:25Z
---

# PRD: medical-case-digitization-v1

## Executive Summary
Build a personal-use WeChat Mini Program to digitize medical case records from photos. V1 is local-first and includes photo capture, manual categorization, date-based management, duplicate warning, PIN lock, and Markdown export. OCR is manual-triggered and optional with fallback chain.

## Problem Statement
Case information is often fragmented across phone albums and paper documents. This causes difficult retrieval, duplicate records, and weak long-term backup. A lightweight local-first tool is needed for consistent, personal case management.

## User Stories
1. As a user, I can create a new case from camera or album in a few steps.
   - Acceptance: create flow is completed in 3 steps.

2. As a user, I can browse and find cases by date and category.
   - Acceptance: date-grouped list, category filter, keyword search are available.

3. As a user, I get duplicate warnings before saving.
   - Acceptance: duplicate warning appears when date + title match an existing case.

4. As a user, I can export all or selected cases.
   - Acceptance: export works for all and selected subsets in Markdown format.

5. As a user, I can protect access with PIN.
   - Acceptance: app requires PIN unlock before showing case data.

6. As a user, OCR helps reduce typing but never blocks save.
   - Acceptance: OCR failure still allows manual entry and save.

## Functional Requirements
1. Case CRUD
   - Fields: case_id, case_date, title, notes, category_id, image_paths, created_at, updated_at.

2. Image Intake
   - Support camera capture and album selection.
   - Persist images locally and bind to case records.

3. Manual Categories
   - Create, rename, delete category.
   - Assign one category per case in V1.

4. Browse and Search
   - Group list by date.
   - Search by title and notes.
   - Filter by category.

5. Duplicate Warning
   - Rule: same date + same title triggers a warning before save.
   - User can continue or cancel.

6. Export
   - Export all cases to Markdown.
   - Export selected cases to Markdown.
   - Include metadata and image references.

7. Security
   - PIN setup on first use.
   - PIN unlock required at app start.
   - PIN change supported.

8. OCR (Manual Trigger + Fallback)
   - OCR starts only when user taps "Recognize Text".
   - Fallback order: OCR.Space Free -> Baidu OCR free tier -> manual input.
   - OCR result is editable draft text and requires user confirmation before save.

## Non-Functional Requirements
- Local-first operation for core flows.
- OCR/network failure never blocks create/edit/save.
- 100-case dataset list/search response under 1 second.
- OCR providers are replaceable via interface abstraction.
- Product positioning is personal record management, not medical diagnosis.

## Success Criteria
- 95%+ of new case entries finished in 3 steps.
- Search/filter under 1 second for 100 cases.
- Duplicate warning catches 95%+ same date + title attempts.
- Markdown export success rate is 100% in test scope.
- Save flow success rate is 100% even when OCR fails.

## Constraints and Assumptions
- Target platform: WeChat Mini Program.
- V1 delivers Markdown export only.
- OCR uses free tiers and may face quota/rate limits.
- Single-user scenario only.

## Out of Scope
- PDF export (V2).
- Structured table OCR (V2).
- Biometric unlock and auto-lock timer (V2).
- Advanced duplicate detection via image hash/semantic match (V2).
- Multi-device cloud sync (V2).

## Dependencies
- WeChat Mini Program AppID and developer tool.
- OCR.Space API key.
- Baidu OCR account and free quota.
- Privacy policy and in-app disclosure text.
