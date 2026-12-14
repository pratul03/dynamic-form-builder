CREATE TABLE users (
    id            UUID PRIMARY KEY,
    username      VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('ADMIN', 'USER')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE forms (
    id             UUID PRIMARY KEY,
    title          VARCHAR(255) NOT NULL,
    title_hi       VARCHAR(255),
    description    TEXT,
    description_hi TEXT,
    version        INT          NOT NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_by     UUID         REFERENCES users(id),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at     TIMESTAMPTZ
);

-- Enforce that at most ONE non-deleted form can be active at any time
CREATE UNIQUE INDEX uq_single_active_form
    ON forms (is_active)
    WHERE is_active = TRUE AND deleted_at IS NULL;

CREATE TABLE sections (
    id             UUID PRIMARY KEY,
    form_id        UUID         NOT NULL REFERENCES forms(id),
    title          VARCHAR(255) NOT NULL,
    title_hi       VARCHAR(255),
    description    TEXT,
    description_hi TEXT,
    display_order  INT          NOT NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at     TIMESTAMPTZ
);

CREATE INDEX idx_sections_form_id ON sections(form_id);

CREATE TABLE questions (
    id                     UUID PRIMARY KEY,
    section_id             UUID         NOT NULL REFERENCES sections(id),
    form_id                UUID         NOT NULL REFERENCES forms(id),
    access_key             VARCHAR(64)  NOT NULL,
    label                  VARCHAR(500) NOT NULL,
    label_hi               VARCHAR(500),
    placeholder            VARCHAR(255),
    placeholder_hi         VARCHAR(255),
    default_value          VARCHAR(500),
    field_type             VARCHAR(32)  NOT NULL CHECK (field_type IN ('TEXT', 'TEXTAREA', 'NUMBER', 'DROPDOWN', 'RADIO', 'CHECKBOX', 'DATE')),
    unit                   VARCHAR(32),
    is_required            BOOLEAN      NOT NULL DEFAULT FALSE,
    is_editable            BOOLEAN      NOT NULL DEFAULT TRUE,
    is_active              BOOLEAN      NOT NULL DEFAULT TRUE,
    calculation_mode       VARCHAR(16)  NOT NULL DEFAULT 'MANUAL' CHECK (calculation_mode IN ('MANUAL', 'AUTO')),
    calculation_expression TEXT,
    display_order          INT          NOT NULL,
    deleted_at             TIMESTAMPTZ,
    CONSTRAINT uq_question_form_access_key UNIQUE (form_id, access_key),
    CONSTRAINT chk_question_access_key_alnum CHECK (access_key ~ '^[a-zA-Z0-9]+$')
);

CREATE INDEX idx_questions_section_id ON questions(section_id);
CREATE INDEX idx_questions_form_id ON questions(form_id);

CREATE TABLE question_options (
    id            UUID PRIMARY KEY,
    question_id   UUID         NOT NULL REFERENCES questions(id),
    option_value  VARCHAR(128) NOT NULL,
    label_en      VARCHAR(255) NOT NULL,
    label_hi      VARCHAR(255) NOT NULL,
    display_order INT          NOT NULL,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at    TIMESTAMPTZ,
    CONSTRAINT uq_option_question_value UNIQUE (question_id, option_value)
);

CREATE INDEX idx_options_question_id ON question_options(question_id);

CREATE TABLE submissions (
    id           UUID PRIMARY KEY,
    form_id      UUID        NOT NULL REFERENCES forms(id),
    submitted_by UUID        REFERENCES users(id),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_submissions_form_id ON submissions(form_id);
CREATE INDEX idx_submissions_submitted_by ON submissions(submitted_by);

CREATE TABLE submission_answers (
    id            UUID PRIMARY KEY,
    submission_id UUID        NOT NULL REFERENCES submissions(id),
    question_id   UUID        NOT NULL REFERENCES questions(id),
    access_key    VARCHAR(64) NOT NULL,
    answer_value  JSONB       NOT NULL,
    CONSTRAINT uq_submission_answer_question UNIQUE (submission_id, question_id)
);

CREATE INDEX idx_submission_answers_submission_id ON submission_answers(submission_id);
