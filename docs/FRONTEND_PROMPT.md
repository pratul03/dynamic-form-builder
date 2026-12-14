# Next.js Frontend Generation Prompt (Dynamic Form Builder)

Copy and paste the prompt below into your other AI tool to build the Next.js frontend in `frontend/` so it connects 1:1 with the Spring Boot backend at `http://localhost:8080/api`.

---

```text
Build a complete, production-clean Next.js (App Router, TypeScript, Tailwind CSS) frontend in `./frontend` for a **Dynamic Form Builder** application that connects to an existing Spring Boot + PostgreSQL backend running at `http://localhost:8080/api` (configured via `NEXT_PUBLIC_API_URL=http://localhost:8080/api` in `.env.local`).

### 1. Tech & Setup Requirements
- Next.js 15 (App Router), TypeScript (strict), Tailwind CSS.
- No external heavy UI library needed (clean Tailwind components + `lucide-react` icons if helpful).
- Persist JWT token, username, and role (`ADMIN` | `USER`) in `localStorage` and expose via a React `AuthContext`.
- Create a typed API client (`src/lib/api.ts`) that automatically attaches `Authorization: Bearer <token>` and parses the backend's standardized `ApiError` JSON:
  ```ts
  export interface ApiError {
    timestamp: string;
    status: number;
    error: string;
    message: string;
    fieldErrors: Record<string, string>;
  }
  ```

### 2. Exact Backend API Contract

#### Auth
- `POST /api/auth/login`
  - Request: `{ username: string, password: string }`
  - Response: `{ token: string, username: string, role: "ADMIN" | "USER" }`
  - Seeded demo accounts (display quick-fill buttons on `/login`):
    - Admin: `admin` / `admin123`
    - User: `user` / `user123`

#### Forms
- `GET /api/forms/active` (Public/User; returns active form with active sections, questions, options; returns `404` if no active form exists)
- `GET /api/forms/active?includeInactive=true` (**ADMIN only**; includes `isActive: false` sections/questions/options for editing)
- `POST /api/forms` (**ADMIN only**; creates & publishes a new active form, deactivating previous)
- `PUT /api/forms/{id}` (**ADMIN only**; publishes a new active version with updated structure while keeping historical submissions intact)
- `GET /api/forms?page=0&size=20` (**ADMIN only**; returns Spring `Page<FormSummaryResponse>`)
- `GET /api/forms/{id}` (**ADMIN only**; returns `FormResponse` for any version)
- `DELETE /api/forms/{id}` (**ADMIN only**; soft-deletes form)
- `PATCH /api/forms/{id}/sections/{sectionId}/deactivate` (**ADMIN only**; `204`)
- `PATCH /api/forms/{id}/questions/{questionId}/deactivate` (**ADMIN only**; `204`)

#### Submissions
- `POST /api/submissions` (**Authenticated USER or ADMIN**)
  - Request: `{ answers: Array<{ accessKey: string, value: string | number | string[] | null }> }`
  - Response (`201`): `SubmissionResponse`
- `GET /api/submissions?page=0&size=20` (**Authenticated**; USER sees own, ADMIN sees all; returns Spring `Page<SubmissionSummaryResponse>`)
- `GET /api/submissions/{id}` (**Authenticated**; returns `SubmissionResponse` with the exact historical `FormResponse` snapshot + `answers`)

### 3. Exact TypeScript Interfaces (`src/types/form.ts`)
```ts
export type FieldType = "TEXT" | "TEXTAREA" | "NUMBER" | "DROPDOWN" | "RADIO" | "CHECKBOX" | "DATE";
export type CalculationMode = "MANUAL" | "AUTO";

export interface OptionDto {
  id?: string;
  value: string;
  labelEn: string;
  labelHi: string;
  displayOrder: number;
  isActive: boolean;
}

export interface QuestionDto {
  id?: string;
  accessKey: string;
  label: string;
  labelHi?: string | null;
  placeholder?: string | null;
  placeholderHi?: string | null;
  defaultValue?: string | null;
  fieldType: FieldType;
  unit?: string | null;
  isRequired: boolean;
  isEditable: boolean;
  isActive: boolean;
  calculationMode: CalculationMode;
  calculationExpression?: string | null;
  displayOrder: number;
  options: OptionDto[];
}

export interface SectionDto {
  id?: string;
  title: string;
  titleHi?: string | null;
  description?: string | null;
  descriptionHi?: string | null;
  displayOrder: number;
  isActive: boolean;
  questions: QuestionDto[];
}

export interface FormDto {
  id: string;
  title: string;
  titleHi?: string | null;
  description?: string | null;
  descriptionHi?: string | null;
  version: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  sections: SectionDto[];
}

export interface SubmissionAnswerDto {
  questionId: string;
  accessKey: string;
  value: unknown;
}

export interface SubmissionDto {
  id: string;
  formId: string;
  formVersion: number;
  submittedBy: string;
  submittedAt: string;
  form: FormDto;
  answers: SubmissionAnswerDto[];
}
```

### 4. Pages & Features to Build

1. **Global Top Navbar**:
   - App title ("Dynamic Form Builder"), Language Toggle (`EN` | `हिन्दी`), Navigation links:
     - **Active Form** (`/`)
     - **Submissions** (`/submissions`)
     - **Form Builder** (`/admin/forms` — shown only when `role === "ADMIN"`)
   - Current user badge + Login / Logout button (`/login`).

2. **`/login` — Login Page**:
   - Username & password form calling `POST /api/auth/login`.
   - One-click "Demo Admin (`admin`)" and "Demo User (`user`)" fill buttons for fast testing.

3. **`/` — Active Form Filler (User View)**:
   - Fetches `GET /api/forms/active`. If `404`, render a clean empty state ("No active form is currently published").
   - Bilingual rendering: When language is `HI`, display `titleHi` / `descriptionHi` / `labelHi` / `placeholderHi` / `option.labelHi` with automatic fallback to English if `*_hi` is null/blank.
   - Render all active sections and questions in `displayOrder`:
     - `TEXT`, `TEXTAREA`, `NUMBER`, `DATE`, `DROPDOWN`, `RADIO`, `CHECKBOX` (NO image/file inputs).
     - Show `unit` suffix badge (e.g. `KG`, `%`, `cm`) on the right side of inputs when defined.
     - Show `*` required indicator when `isRequired === true`.
     - If `isEditable === false` and `calculationMode === "MANUAL"`, pre-fill with `defaultValue` and disable editing.
     - If `calculationMode === "AUTO"`, render as read-only with an `AUTO` badge and compute its value live whenever dependent `accessKey` values change!
       - **Important**: Implement a safe recursive-descent arithmetic parser (`src/lib/formula.ts`) supporting `+`, `-`, `*`, `/`, `(`, `)`, numeric literals, and `accessKey` variables (DO NOT use `eval()` or `new Function()`). Support chained `AUTO` fields and guard against division by zero.
   - On submit:
     - If not logged in, prompt/redirect to `/login`.
     - Send `POST /api/submissions` with `{ answers }`.
     - Display inline `fieldErrors` from `ApiError` under matching `accessKey` fields, and redirect to `/submissions/{id}` on success.

4. **`/admin/forms` — Admin Form Builder & Version Manager**:
   - Guarded: if not `ADMIN`, show access denied or redirect to `/login`.
   - Loads `GET /api/forms/active?includeInactive=true` into an editable state (or allows starting a fresh blank form).
   - Nested editor:
     - Form metadata: `title`, `titleHi`, `description`, `descriptionHi`.
     - Add / remove / reorder / toggle `isActive` on **Sections**.
     - Add / remove / reorder **Questions** inside each section with:
       - `accessKey` (live validation: `^[a-zA-Z0-9]+$` and unique across form)
       - `label`, `labelHi`, `placeholder`, `placeholderHi`, `defaultValue`
       - `fieldType` (`TEXT | TEXTAREA | NUMBER | DROPDOWN | RADIO | CHECKBOX | DATE`)
       - `unit`
       - Toggles: `isRequired`, `isEditable`, `isActive`
       - `calculationMode` (`MANUAL` | `AUTO`) + `calculationExpression` input (with helper hint showing available `accessKey`s)
       - When `fieldType` is `DROPDOWN`, `RADIO`, or `CHECKBOX`: nested **Options** editor (`value`, `labelEn`, `labelHi`, `isActive`).
   - "Publish New Version" button calls `PUT /api/forms/{activeId}` (or `POST /api/forms` if no active form exists) and shows the new version number.
   - Version History table below/side using `GET /api/forms`, showing version, title, `ACTIVE`/`INACTIVE` badge, and soft-delete button (`DELETE /api/forms/{id}`).

5. **`/submissions` & `/submissions/[id]` — Submissions History & Historical Detail**:
   - `/submissions`: Paginated table from `GET /api/submissions` showing Form Title, Version badge (`v1`, `v2`), Submitted By, Timestamp, Answer Count, and "View" link.
   - `/submissions/[id]`: Fetches `GET /api/submissions/{id}` and renders the **exact historical `form` structure** returned inside the submission alongside the user's submitted answers (read-only), respecting the `EN` / `HI` language toggle.
```
