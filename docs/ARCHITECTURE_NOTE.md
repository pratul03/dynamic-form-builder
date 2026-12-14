# How Form Updates Work & How Existing Submissions Stay Valid

**Author:** Pratul Makar (`pratul03`)

---

## 1. Single Active Form Enforcement
The system guarantees that **at most one form is active** at any moment using both database-level and transactional safeguards:
- **PostgreSQL Partial Unique Index:**
  ```sql
  CREATE UNIQUE INDEX uq_single_active_form
      ON forms (is_active)
      WHERE is_active = TRUE AND deleted_at IS NULL;
  ```
- **Transactional Switch:** When an Admin creates or updates a form (`POST /api/forms` or `PUT /api/forms/{id}`), the service runs inside a single `@Transactional` boundary: it first sets `is_active = false` on the currently active form (and flushes to PostgreSQL) before inserting and activating the new form.

---

## 2. How Form Updates Work (Immutable Versioning)
Rather than mutating existing `sections`, `questions`, or `question_options` rows in place—which would corrupt or orphan answers already submitted against earlier layouts—every form update publishes a **new immutable version** (`version = maxVersion + 1`):
1. The previous active form version is deactivated (`is_active = false`).
2. The updated form structure (sections, questions, `accessKey`s, bilingual options, units, flags, and `AUTO` formulas) is persisted as a new `forms` row with `is_active = true`.
3. `GET /api/forms/active` immediately returns the newly published version, so structural changes reflect directly for all users.

---

## 3. How Existing Submissions Stay Valid (Historical Integrity)
- **Version-Pinned Foreign Keys:** Every `submissions` row stores `form_id` pointing to the exact `forms.id` (version) that was active when the user submitted their answers. Each `submission_answers` row references `question_id` on that same immutable version and stores `access_key` + `answer_value` (`JSONB`).
- **Soft Delete / Deactivation Only:** Forms, sections, questions, and options are never hard-deleted when submissions may exist; they are marked `is_active = false` or `deleted_at = NOW()`.
- **Complete Historical Retrieval:**
  - `GET /api/forms/active` filters to `is_active = true AND deleted_at IS NULL` so users only see active fields.
  - `GET /api/submissions/{id}` loads the submission's pinned `form_id` **including any sections, questions, or options that were later deactivated**. As a result, historical submissions always render their exact original structure, bilingual labels, units, and answered values—even after multiple newer form versions are published.
