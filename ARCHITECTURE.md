# Dynamic Form Builder — System Architecture, Workflows & Data Flow

**Author:** Pratul Makar ([@pratul03](https://github.com/pratul03))  
**Stack:** Next.js 16 (App Router, TypeScript, Tailwind CSS, Zustand, React Query, Boneyard.js) · Java 21 (Spring Boot 3.4.1, Maven, Spring Security + JWT `HttpOnly` Cookies, Resilience4j + Caffeine, `exp4j`, Flyway) · PostgreSQL 18

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    Browser["Next.js Frontend (localhost:3000)"]
    Proxy["Credentials: include (HttpOnly auth_token cookie)"]
    RL["RateLimitFilter (Resilience4j + Caffeine)"]
    JWT["JwtAuthenticationFilter (Cookie / Bearer)"]
    Sec["SecurityConfig + RBAC (ADMIN / USER)"]
    Ctrl["REST Controllers (Auth, Form, Submission)"]
    Svc["Service Layer (@Transactional + InputSanitizer + exp4j)"]
    Repo["Spring Data JPA + HikariCP Pool"]
    DB[("PostgreSQL (formbuilder)")]

    Browser --> Proxy --> RL --> JWT --> Sec --> Ctrl --> Svc --> Repo --> DB
```

### Layer Responsibilities
- **Frontend (`frontend/`):**
  - **State & Caching:** **Zustand** (`store/useAppStore.ts`) holds non-sensitive UI/session state (`username`, `role`, `language`); **React Query** (`@tanstack/react-query`) manages server state, caching, pagination, and cache invalidation; **Boneyard.js** (`LoadingSkeletons.tsx`) renders shimmer loading skeletons.
  - **Custom Accessible Components:** `FormInput`, `FormSelect`, `FormChoiceGroup`, `FormDatePicker`, `ConfirmDialog`, plus client-side `sanitizeText()` and safe recursive-descent `evaluateFormula()` (no `eval()`).
- **Backend Security & API (`backend/`):**
  - **Rate Limiting & DDoS Protection:** `RateLimitFilter` uses **Resilience4j `RateLimiter`** instances cached in a bounded **Caffeine** cache (`maximumSize=10,000`, `expireAfterAccess=15m`) with per-IP buckets (`15/min` auth, `60/min` writes, `120/min` reads).
  - **Authentication:** `AuthController` issues JWTs in **`HttpOnly`, `SameSite=Lax` cookies** (`auth_token`) on `POST /api/auth/login`, clears on `POST /api/auth/logout`, and hydrates sessions via `GET /api/auth/me`.
  - **Sanitization & Validation:** `InputSanitizer` strips XSS payloads (`<script>`, `javascript:`, `on*=`, HTML tags); Bean Validation + `FormService` / `SubmissionService` enforce domain rules; `GlobalExceptionHandler` returns uniform `ApiError` JSON.
  - **Observability:** Spring Boot Actuator exposes `/actuator/health` publicly and `/actuator/info`, `/actuator/metrics`, `/actuator/ratelimiters` to `ADMIN`.

---

## 2. Database Connection & Schema Data Flow

### Connection & Pooling Flow
1. **Startup & Schema Migration:** Spring Boot initializes **HikariCP** (`HikariDataSource`) against `jdbc:postgresql://localhost:5432/formbuilder`, then **Flyway** validates and applies `V1__init_schema.sql` and `V2__add_form_group_id.sql` before Hibernate validates entities (`ddl-auto: validate`).
2. **Transaction & N+1 Prevention:** `spring.jpa.open-in-view` is `false`. Services own `@Transactional` boundaries, and `Form.sections`, `Section.questions`, and `Question.options` use `@BatchSize(size = 50)` to batch-load nested trees without `MultipleBagFetchException`.

### Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ FORMS : creates
    USERS ||--o{ SUBMISSIONS : submits
    FORMS ||--o{ SECTIONS : contains
    SECTIONS ||--o{ QUESTIONS : contains
    FORMS ||--o{ QUESTIONS : scopes_access_key
    QUESTIONS ||--o{ QUESTION_OPTIONS : defines
    FORMS ||--o{ SUBMISSIONS : pins_version
    SUBMISSIONS ||--o{ SUBMISSION_ANSWERS : stores
    QUESTIONS ||--o{ SUBMISSION_ANSWERS : answers

    FORMS {
        uuid id PK
        uuid form_group_id
        int version
        boolean is_active
        timestamp deleted_at
    }
    QUESTIONS {
        uuid id PK
        uuid form_id FK
        varchar access_key
        varchar field_type
        varchar calculation_mode
        text calculation_expression
        boolean is_required
        boolean is_editable
        boolean is_active
    }
    SUBMISSION_ANSWERS {
        uuid id PK
        uuid submission_id FK
        uuid question_id FK
        varchar access_key
        jsonb answer_value
    }
```

### Key Database Guarantees
- **Single Active Form:** Partial unique index `uq_single_active_form ON forms (is_active) WHERE is_active = TRUE AND deleted_at IS NULL`.
- **Per-Form Versioning (`form_group_id`):** Creating a new form generates a fresh `form_group_id` at `v1`; updating an existing form increments `version` (`v1 → v2 → v3`) within the same `form_group_id`.
- **Alphanumeric Unique Keys:** `uq_question_form_access_key UNIQUE (form_id, access_key)` and `chk_question_access_key_alnum CHECK (access_key ~ '^[a-zA-Z0-9]+$')`.

---

## 3. End-to-End Application Workflows

### A. Authentication & Session Hydration Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant N as Next.js + Zustand
    participant B as Spring Boot AuthController
    participant DB as PostgreSQL (users)

    U->>N: Submit username & password (/login)
    N->>B: POST /api/auth/login (credentials: include)
    B->>DB: Verify BCrypt passwordHash
    B-->>N: Set-Cookie: auth_token (HttpOnly, SameSite=Lax) + {username, role}
    N->>N: Store {username, role} in Zustand (no JWT in localStorage)
    Note over U,N: On page refresh:
    N->>B: GET /api/auth/me (browser auto-sends auth_token cookie)
    B-->>N: {username, role} -> hydrate Zustand store
```

### B. Admin Form Creation & Update Flow

```mermaid
sequenceDiagram
    participant A as Admin (/admin/forms)
    participant B as FormController / FormService
    participant E as FormulaEvaluatorService (exp4j)
    participant DB as PostgreSQL

    A->>B: POST /api/forms or PUT /api/forms/{id}
    B->>B: InputSanitizer strips XSS + validate accessKeys & bilingual options
    B->>E: Validate AUTO formulas & detect circular dependencies
    B->>DB: Deactivate current active form (saveAndFlush)
    B->>DB: Insert new immutable Form version (is_active = true)
    B-->>A: 201/200 FormResponse (new version active)
    A->>A: React Query invalidates ["adminForms"] & ["activeForm"]
```

### C. User Form Fill, Live Calculation & Submission Flow

```mermaid
sequenceDiagram
    participant U as User (/)
    participant B as SubmissionController / SubmissionService
    participant E as FormulaEvaluatorService (exp4j)
    participant DB as PostgreSQL

    U->>B: GET /api/forms/active
    B-->>U: Active FormResponse (active sections, questions, bilingual options)
    U->>U: Live AUTO calculation in browser (formula.ts)
    U->>B: POST /api/submissions ({ answers })
    B->>DB: Load active Form & active Questions
    B->>B: Validate required fields, option values, DATE, NUMBER & sanitize TEXT
    B->>E: Re-compute AUTO fields in topological order (server authoritative)
    B->>DB: Save Submission (pinned to active form_id) + SubmissionAnswers (JSONB)
    B-->>U: 201 SubmissionResponse -> redirect to /submissions/{id}
```

### D. Historical Submission Integrity Flow
1. Admin publishes a newer form version (or deactivates a question/section via `PATCH .../deactivate`).
2. User opens `/submissions/{id}` (`GET /api/submissions/{id}`).
3. `SubmissionService` loads `submission.getForm()` with `includeInactive = true`, returning the **exact historical form structure and options** that existed at submission time alongside the stored `JSONB` answers.
