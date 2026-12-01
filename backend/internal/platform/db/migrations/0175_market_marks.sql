-- +goose Up
-- MARKET-11, MARKET-7: what each viewer did with a listing, and who imported it. A mark is per
-- viewer and never reaches another account; a report also hides the listing for its reporter
-- and stays stored for a later operator flow (MARKET-13). An import row is the copy's source
-- mark and makes the listing's import count rise once per importer (MARKET-6, MARKET-7).
CREATE TABLE market_viewer_marks (
    listing_id      TEXT NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kept            INTEGER NOT NULL DEFAULT 0 CHECK (kept IN (0, 1)),
    hidden          INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    reported_reason TEXT,
    reported_at     TEXT,
    PRIMARY KEY (listing_id, user_id)
);
CREATE INDEX market_viewer_marks_user ON market_viewer_marks (user_id);

CREATE TABLE market_imports (
    listing_id  TEXT NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    imported_at TEXT NOT NULL,
    PRIMARY KEY (listing_id, user_id)
);

-- +goose Down
DROP TABLE market_imports;
DROP INDEX market_viewer_marks_user;
DROP TABLE market_viewer_marks;
