-- +goose Up
-- THUMB-15: an account keeps at most one ready sample photo. Older ready rows are dropped and
-- the newest by confirmed_at stays (id breaks a tie); the objects of the dropped rows are left
-- in storage, which holds no UI that ever showed them. A pending row is not a photo and is not
-- touched. The partial unique index then makes a second ready row impossible.
DELETE FROM thumbnail_photos
WHERE status = 'ready'
  AND id <> (
      SELECT k.id FROM thumbnail_photos k
      WHERE k.user_id = thumbnail_photos.user_id AND k.status = 'ready'
      ORDER BY k.confirmed_at DESC, k.id DESC
      LIMIT 1
  );
CREATE UNIQUE INDEX thumbnail_photos_one_ready ON thumbnail_photos (user_id) WHERE status = 'ready';

-- +goose Down
DROP INDEX thumbnail_photos_one_ready;
