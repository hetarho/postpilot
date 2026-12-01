-- +goose Up
-- THUMB-5: a photo the owner adds on the template screen. It belongs to the account and to no
-- post, and it is never shown to another account. UNIQUE (id, user_id) lets a later holder
-- point at it without naming another account's photo. The object lives in storage under
-- thumbnails/photos/<user>/<id>.<ext>; a pending row is a PUT URL that may not have been used
-- yet and is never listed. Nothing deletes a ready photo (THUMB-15 is open).
CREATE TABLE thumbnail_photos (
    id             TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename       TEXT NOT NULL,
    object_key     TEXT NOT NULL UNIQUE,
    content_type   TEXT NOT NULL,
    bytes          INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0),
    width          INTEGER NOT NULL DEFAULT 0,
    height         INTEGER NOT NULL DEFAULT 0,
    status         TEXT NOT NULL CHECK (status IN ('pending', 'ready')),
    put_expires_at TEXT NOT NULL,
    created_at     TEXT NOT NULL,
    confirmed_at   TEXT,
    UNIQUE (id, user_id)
);
CREATE INDEX thumbnail_photos_owner ON thumbnail_photos (user_id, status, created_at);

-- +goose Down
DROP INDEX thumbnail_photos_owner;
DROP TABLE thumbnail_photos;
