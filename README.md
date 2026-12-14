# Dynamic Form Builder

**Owner / Author:** Pratul Makar ([@pratul03](https://github.com/pratul03)) — `pratulmakar02@gmail.com`

A full-stack **Dynamic Form Builder** built with **Java 21 (Spring Boot 3.4 + Maven)**, **PostgreSQL**, and **Next.js (App Router, TypeScript, Tailwind CSS)**. Forms are configured at runtime with nested sections, questions, bilingual options (`EN` / `हिन्दी`), `AUTO`-calculated formulas, strict validation, role-based access control (`ADMIN` / `USER`), and immutable versioned snapshots for historical submission integrity.

---

## Live Deployment
- **Frontend App (Vercel):** https://frontend-yd41.vercel.app
- **Backend API Base URL:** https://forms.54-206-239-42.sslip.io/api
- **Backend API Docs (Swagger UI):** https://forms.54-206-239-42.sslip.io/swagger-ui.html
- **OpenAPI 3 Spec (JSON):** https://forms.54-206-239-42.sslip.io/v3/api-docs
- **Health Check:** https://forms.54-206-239-42.sslip.io/actuator/health

---

## Tech Stack
- **Backend:** Java 21, Spring Boot 3.4.1, Maven (`./mvnw`), Spring Data JPA, Flyway, Spring Security (JWT), `exp4j`, SpringDoc OpenAPI (Swagger)
- **Database:** PostgreSQL 16+
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS

---

## Quick Start

### 1. Start PostgreSQL
Using Docker:
```bash
docker compose up -d
```
Or using local PostgreSQL: ensure database `formbuilder` exists on `localhost:5432` with user `postgres` / password `postgres` (or set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`).

### 2. Run the Backend (Spring Boot + Maven)
```bash
cd backend
./mvnw spring-boot:run
```
- API Base URL: `http://localhost:8080/api`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- **Seeded Demo Accounts:**
  - **Admin:** `admin` / `admin123`
  - **User:** `user` / `user123`
- **Seeded Forms (2 forms out of the box):**
  - **Active:** *Vahn360 Dealership & Vehicle Intake Form* (dealership onboarding, vehicle P&L with `AUTO` `netProfit` & `profitMargin` formulas, bilingual options, `DATE`, `CHECKBOX`, `TEXTAREA`).
  - **Historical / Sample:** *Health & Lifestyle Assessment* (includes `NUMBER` with units, `AUTO` BMI calculation, bilingual `DROPDOWN`/`RADIO`/`CHECKBOX`, `DATE`, `required`, and `non-editable` fields).

### 3. Run the Frontend (Next.js)
```bash
cd frontend
pnpm install
pnpm dev
```
- Frontend URL: `http://localhost:3000`

### 4. Run Backend Tests
Ensure `formbuilder_test` database exists in PostgreSQL:
```bash
cd backend
./mvnw test
```

---

## Key Assumptions & Design Decisions
1. **Single Active Form Enforcement:** Enforced at the PostgreSQL level with a partial unique index `uq_single_active_form` (`WHERE is_active = TRUE AND deleted_at IS NULL`) and transactional deactivation of the prior version.
2. **Historical Integrity:** Updating a form publishes a new immutable version (`version + 1`). Existing `submissions` remain linked to the exact `form_id` version active when submitted, and `GET /api/submissions/{id}` always returns the full historical structure (even for later-deactivated items).
3. **Bilingual Support:** `DROPDOWN`, `RADIO`, and `CHECKBOX` options support bilingual labels (`labelEn` and `labelHi`). `labelEn` is required; `labelHi` (Hindi) is optional and automatically falls back to `labelEn` when omitted. Form, section, and question Hindi fields also fall back to English if blank.
4. **No File/Image Uploads:** `IMAGE` and `FILE` field types are explicitly rejected by backend validation.
5. **Safe Auto-Calculation:** `AUTO` formulas use `exp4j` on the backend and a safe recursive-descent arithmetic parser on the frontend (no `eval()`), with cycle detection on save and authoritative server-side recomputation on submission.
