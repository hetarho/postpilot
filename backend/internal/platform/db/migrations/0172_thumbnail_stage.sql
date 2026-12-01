-- +goose Up
-- The 썸네일 stage (THUMB-9, MODEL-14) joins the three stage CHECKs. SQLite cannot alter a
-- CHECK, so both tables are rebuilt with their rows copied as they stand.
CREATE TABLE model_selections_v4 (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stage       TEXT NOT NULL CHECK (stage IN ('observe', 'write', 'analyze', 'thumbnail')),
    slot        TEXT NOT NULL CHECK (slot IN ('active', 'candidate_a', 'candidate_b', 'candidate_c', 'candidate_d', 'candidate_e')),
    provider_id TEXT NOT NULL,
    model_id    TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (user_id, stage, slot)
);
INSERT INTO model_selections_v4 (user_id, stage, slot, provider_id, model_id, updated_at)
SELECT user_id, stage, slot, provider_id, model_id, updated_at FROM model_selections;
DROP TABLE model_selections;
ALTER TABLE model_selections_v4 RENAME TO model_selections;

CREATE TABLE recommendation_set_slots_v2 (
    set_id      TEXT NOT NULL REFERENCES recommendation_sets(id) ON DELETE CASCADE,
    stage       TEXT NOT NULL CHECK (stage IN ('observe', 'analyze', 'write', 'thumbnail')),
    slot        TEXT NOT NULL CHECK (slot IN ('active', 'candidate_a', 'candidate_b')),
    provider_id TEXT NOT NULL,
    model_id    TEXT NOT NULL,
    PRIMARY KEY (set_id, stage, slot),
    CHECK (stage NOT IN ('analyze', 'thumbnail') OR slot = 'active')
);
INSERT INTO recommendation_set_slots_v2 (set_id, stage, slot, provider_id, model_id)
SELECT set_id, stage, slot, provider_id, model_id FROM recommendation_set_slots;
DROP TABLE recommendation_set_slots;
ALTER TABLE recommendation_set_slots_v2 RENAME TO recommendation_set_slots;

-- +goose Down
CREATE TABLE recommendation_set_slots_v1 (
    set_id      TEXT NOT NULL REFERENCES recommendation_sets(id) ON DELETE CASCADE,
    stage       TEXT NOT NULL CHECK (stage IN ('observe', 'analyze', 'write')),
    slot        TEXT NOT NULL CHECK (slot IN ('active', 'candidate_a', 'candidate_b')),
    provider_id TEXT NOT NULL,
    model_id    TEXT NOT NULL,
    PRIMARY KEY (set_id, stage, slot),
    CHECK (stage <> 'analyze' OR slot = 'active')
);
INSERT INTO recommendation_set_slots_v1 (set_id, stage, slot, provider_id, model_id)
SELECT set_id, stage, slot, provider_id, model_id FROM recommendation_set_slots
WHERE stage <> 'thumbnail';
DROP TABLE recommendation_set_slots;
ALTER TABLE recommendation_set_slots_v1 RENAME TO recommendation_set_slots;

CREATE TABLE model_selections_v3 (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stage       TEXT NOT NULL CHECK (stage IN ('observe', 'write', 'analyze')),
    slot        TEXT NOT NULL CHECK (slot IN ('active', 'candidate_a', 'candidate_b', 'candidate_c', 'candidate_d', 'candidate_e')),
    provider_id TEXT NOT NULL,
    model_id    TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (user_id, stage, slot)
);
INSERT INTO model_selections_v3 (user_id, stage, slot, provider_id, model_id, updated_at)
SELECT user_id, stage, slot, provider_id, model_id, updated_at FROM model_selections
WHERE stage <> 'thumbnail';
DROP TABLE model_selections;
ALTER TABLE model_selections_v3 RENAME TO model_selections;
