-- +goose Up
-- MARKET-1..4, MARKET-10: the one cross-account surface. A listing is a snapshot taken at
-- the share check (MARKET-3): it copies what it carries into its own rows, and an example's
-- objects are copied under market/<listing>/, so nothing here references a live template, a
-- template example or another account's object. The sharer is shown only by the anonymous
-- handle number assigned on the first share (MARKET-10).
CREATE TABLE market_handles (
    user_id       TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    handle_number INTEGER NOT NULL UNIQUE
);

CREATE TABLE market_listings (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL CHECK (kind IN ('structure', 'thumbnail')),
    name         TEXT NOT NULL,
    category     TEXT NOT NULL CHECK (category IN ('food', 'cafe', 'stay', 'beauty', 'life')),
    body         TEXT,
    title_area   TEXT,
    request      TEXT,
    words        TEXT,
    custom_words TEXT,
    import_count INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL
);
CREATE INDEX market_listings_newest ON market_listings (created_at DESC, id);

CREATE TABLE market_listing_examples (
    listing_id TEXT NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    before_key TEXT NOT NULL,
    after_key  TEXT NOT NULL,
    words      TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (listing_id, position)
);

-- +goose Down
DROP TABLE market_listing_examples;
DROP INDEX market_listings_newest;
DROP TABLE market_listings;
DROP TABLE market_handles;
