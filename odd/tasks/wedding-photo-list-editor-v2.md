# Feature: wedding-photo-list-editor-v2

## Objective
Wire the create form and the per-wedding settings editor to the ordered wedding
photo list (`photos: string[]`) already carried by the wedding create/update
DTOs, with reordering and client validation. Branch:
`feature/wedding-photo-list-editor-v2`. Delivery: `ask-on-risk`. Test runner:
`npx vitest run` (jsdom).

## Problem / why
The backend accepts `photos` on `POST /api/weddings` and on
`PUT /api/weddings/{id}/settings`, and returns it on the admin wedding DTOs and
on the public photo endpoint. The admin UI has no way to author, order or clear
that list. The PUT is a full replace, so the frontend must always send it: a
missing list clears every stored photo.

## Source of truth
- Backend code (enforced behaviour): `../wedding-manager-api/src/WeddingManagerApi/Modules/Wedding/`
  — `WeddingFieldLimits.MaxPhotosPerWedding`, `WeddingPhotoUrl`,
  `WeddingPhotoListNormalizer`, `CreateWeddingRequest`, `UpdateWeddingSettingsRequest`,
  `WeddingDetailDto`.
- Docs: `../wedding-manager-api/docs/contracts/wedding-photo-list-editing.json`.
  NOTE: those docs say "max 50", but the running code enforces
  `MaxPhotosPerWedding = 5` (normalizer + integration tests). The client follows
  the enforced code.

## Specs
- S1 — `POST /api/weddings` (multipart, unchanged fields: `wedding | guestFile | features`).
  The `wedding` JSON accepts `"photos": ["https://.../1.jpg", "https://.../2.jpg"]`.
  Array position IS the display order (index 0 first).
- S2 — `PUT /api/weddings/{id}/settings` accepts `"photos": [ ... ]`. ALWAYS send the full
  list; it replaces the stored list entirely. An empty array clears all photos.
- S3 — `GET /api/weddings/{id}` and the `PUT .../settings` response return
  `photos: string[]`, always present (`[]` when none), ordered as stored. The
  settings form must hydrate from it so saving other settings never clears photos.
- S4 — `GET /api/public/weddings/{slug}/photos` is unchanged (`[{ "url": "..." }]`);
  the admin order is the public gallery order. The first photo is also the public
  page hero fallback when the wedding has no `hero_image`.
- S5 — Validation (400 `VALIDATION_ERROR`, nothing saved): max 5 photos per wedding;
  each URL an absolute `http://`/`https://` URL; each URL at most 2000 characters;
  blank/whitespace entries rejected; entries trimmed server-side; duplicates allowed.
- S6 — The list is sortable in both create and settings: add / remove / move up-down /
  HTML5 drag & drop. Order is positional (no photo ids, no reorder endpoint).
- S7 — Removing every photo saves `[]` (the array is always sent, never omitted).
- S8 — Client validation blocks submission with Catalan messages matching S5.
- S9 — `GET /api/weddings` (list) and the public wedding DTO stay untouched.

## Constraints
- UI copy Catalan; identifiers and comments English.
- Styling tokens only (`.claude/rules/styling.md`), no raw colors.
- Repo rule: ask the user before `git commit`.

## Tasks
- [x] T1 — Contract layer: `photos` on `UpdateWeddingSettingsPayload` and
  `WeddingSettingsDto`; `CreateWeddingOptions.photos` always serialized into the
  `wedding` JSON (S1-S3, S7). Route: inline. Tests:
  `src/services/wedding/api/admin-wedding.api.test.ts` (RED: 2 payload tests failed;
  GREEN: 4/4).
- [x] T2 — Photo helpers + `WeddingPhotosEditor` / `WeddingPhotoFields` custom form
  controls (S5, S6, S8). Route: inline. Tests:
  `src/pages/admin/components/weddingPhotoFields.test.ts`,
  `WeddingPhotosEditor.test.tsx`, `WeddingPhotoFields.test.tsx` (RED: modules absent;
  GREEN: 12 + 7 + 5).
- [x] T3 — Wire both drawers: create form + settings form, hydrate from GET, always
  send the list (S2, S3, S7). Route: inline. Test:
  `src/pages/admin/tabs/WeddingsTab.test.tsx` (RED: 2 failed; GREEN: 2/2).
- [x] T4 — MSW parity: `toSettingsDto` returns `photos`; POST and PUT parse/trim/validate
  the list and reject without saving (S1-S3, S5). Route: inline.
- [ ] T5 — Checks + independent verification: `npx vitest run`, `npx tsc -b`,
  `node node_modules/eslint/bin/eslint.js .`, `npm run build`,
  `bash tools/check-tokens.sh`. Route: delegated verification (Risk: high-risk item 1).
  Author checks: 20 test files / 102 tests passed; `tsc -b` exit 0; eslint 0 errors
  (4 pre-existing warnings); build OK; tokens OK. Verifier: in progress.

## Acceptance criteria
- Both drawers expose an ordered photo URL list; add/remove/reorder works.
- Create posts `photos` inside the `wedding` JSON.
- Settings hydration fills the list and saving other settings preserves it.
- Invalid URL, blank row, over-length and over-count block save in Catalan.
- Persisted order is preserved end to end (mock walkthrough).
- All checks pass.

## Log
- L1 (user request for the original feature, verbatim):
  "Backend change: the wedding photo list is now editable through the wedding DTOs.

  Source of truth: docs/openapi.json and docs/contracts/wedding-photo-list-editing.json
  (both already updated). No new endpoints were added — the photo list rides on the
  existing wedding create/edition payloads.

  CONTRACT

  1) POST /api/weddings  (multipart, unchanged fields: wedding | guestFile | features)
     The `wedding` JSON field now accepts:
       "photos": ["https://.../1.jpg", "https://.../2.jpg"]
     - Array of URL strings. Array position IS the display order (index 0 first).
     - The 201 response body (WeddingDetailDto) already returns them in that order.

  2) PUT /api/weddings/{id}/settings
     Now accepts:
       "photos": ["https://.../1.jpg", ...]
     - ALWAYS send the full list. It replaces the stored list entirely.
     - An empty array (or omitting the field) clears all photos.
     - The response (WeddingSettingsDto) returns the resulting `photos` array.

  3) GET /api/weddings/{id}      -> WeddingDetailDto.photos: string[]
     PUT .../settings response    -> WeddingSettingsDto.photos: string[]
     Both are always present ([] when there are none), ordered as stored.

  4) GET /api/public/weddings/{slug}/photos  -> UNCHANGED, still [{ "url": "..." }]
     Same order as above — so whatever order the admin saves is what the public page shows.

  VALIDATION (400 VALIDATION_ERROR, nothing is saved)
  - max 50 photos per wedding
  - each URL must be an absolute http:// or https:// URL
  - each URL max 2000 characters
  - blank/whitespace entry is rejected (do not send empty rows)
  - entries are trimmed server-side; duplicates are not blocked

  UI REQUIREMENT

  Photos must be sortable in both creation and edition. Since the array index is the
  display order, the UI must let the user reorder (drag & drop and/or move up/down) and
  serialize the list in the final display order on every save. Reordering is therefore a
  normal save of PUT /api/weddings/{id}/settings with the reordered array — there is no
  separate reorder endpoint and photos carry no ids, so order is purely positional.

  Please wire the create form and the settings editor to these shapes, and keep an
  empty array (not a missing field) when the user removes every photo.
  Two notes for you: the 50/2000/http(s) limits are still the ones I proposed — if you change them, the prompt's validation block needs the same edit. And because the PUT is a full replace, the frontend must always send the array, not just when it changed."
- L2 (current request, verbatim, 2026-12-01): "in admin panel -> weddings we need to
  manage \"photos\" list. So we can define the url used and stored in backend. There's
  already this value in the create and update dtos"
- 2026-12-01: Found an unmerged local branch `feature/wedding-photo-list-editor`
  (3 commits, 14 behind `main`, no tests) that already implemented this. Ported its
  files onto this branch instead of rewriting, then aligned them to the backend.
- 2026-12-01: Limit discrepancy resolved in favour of the enforced code:
  `WeddingFieldLimits.MaxPhotosPerWedding = 5` (normalizer throws above 5; integration
  tests use the constant), while the published docs still say 50. Client caps at 5;
  one constant to change if the backend proposal is reverted to 50.
- 2026-12-01: Test-first evidence. RED: the five new files failed on missing modules and
  on the create payload lacking `photos`; GREEN: 31/31 targeted tests. Then the full
  suite: 20 files / 102 tests passed. `npx tsc -b` exit 0; eslint 0 errors (4
  pre-existing warnings); `npm run build` OK; `tools/check-tokens.sh` OK.
- 2026-12-01: Deliberate deviation from the ported branch: `MAX_WEDDING_PHOTOS` is 5, not
  50. Backend behaviour wins over the stale OpenAPI text; the MSW `parsePhotos` mirrors
  `WeddingPhotoListNormalizer` messages and ordering.
- 2026-12-01: Repo rule in `CLAUDE.md` (user edit during this work): development must
  happen on a branch; only hotfixes on `main`. Working branch:
  `feature/wedding-photo-list-editor-v2`.
