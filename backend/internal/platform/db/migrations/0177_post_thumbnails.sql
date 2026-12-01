-- +goose Up
-- THUMB-6, THUMB-11: the 대표 이미지 a post confirmed. One row per post, tied to the post by the
-- composite key every post-scoped table uses, so deleting the post deletes the row and a row
-- can never name another account's post. image_key names a copy of the run result under
-- thumbnails/posts/<user>/<slug>/ so the run sweep never reaches it. template_id is bare TEXT
-- with no foreign key on purpose: the template may be edited or deleted later and the
-- confirmed image must not change (THUMB-11). words is what the image was drawn with, empty
-- for 글자 없음.
CREATE TABLE post_thumbnails (
    post_slug    TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL,
    image_key    TEXT NOT NULL UNIQUE,
    template_id  TEXT,
    words        TEXT NOT NULL DEFAULT '',
    confirmed_at TEXT NOT NULL,
    FOREIGN KEY (post_slug, user_id) REFERENCES posts(slug, user_id) ON DELETE CASCADE
);
CREATE INDEX post_thumbnails_owner ON post_thumbnails (user_id);

-- +goose Down
DROP INDEX post_thumbnails_owner;
DROP TABLE post_thumbnails;
