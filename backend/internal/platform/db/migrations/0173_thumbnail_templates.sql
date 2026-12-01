-- +goose Up
-- THUMB-4: an owner-scoped thumbnail template and its examples (the photo before and the
-- result after). UNIQUE (id, user_id) is the composite target the examples point at, so an
-- example can never name another account's template, and UNIQUE (user_id, name) keeps the
-- display names unique per account (TMPL-3 style). The objects the keys name live in storage,
-- never in a row.
CREATE TABLE thumbnail_templates (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name         TEXT NOT NULL,
    request      TEXT NOT NULL,
    words        TEXT NOT NULL CHECK (words IN ('title', 'custom', 'none')),
    custom_words TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    UNIQUE (id, user_id),
    UNIQUE (user_id, name)
);

CREATE TABLE thumbnail_examples (
    id          TEXT PRIMARY KEY,
    template_id TEXT NOT NULL,
    user_id     TEXT NOT NULL,
    before_key  TEXT NOT NULL,
    after_key   TEXT NOT NULL,
    words       TEXT NOT NULL DEFAULT '',
    position    INTEGER NOT NULL,
    created_at  TEXT NOT NULL,
    FOREIGN KEY (template_id, user_id) REFERENCES thumbnail_templates (id, user_id) ON DELETE CASCADE
);
CREATE INDEX thumbnail_examples_template ON thumbnail_examples (template_id, position);

-- +goose Down
DROP INDEX thumbnail_examples_template;
DROP TABLE thumbnail_examples;
DROP TABLE thumbnail_templates;
