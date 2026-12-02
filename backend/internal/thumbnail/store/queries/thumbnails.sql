-- ASCII only: sqlc slices these statements by byte offset but counts in runes, so a
-- multi-byte character anywhere above rotates every generated query text.
--
-- Thumbnail templates and their examples. The account owns both; every statement names
-- user_id, so a same-shaped id from another account reaches nothing rather than someone
-- else's template.

-- name: InsertThumbnailTemplate :exec
INSERT INTO thumbnail_templates (id, user_id, name, request, words, custom_words, created_at, updated_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?);

-- name: ListThumbnailTemplates :many
SELECT id, user_id, name, request, words, custom_words, created_at, updated_at
FROM thumbnail_templates
WHERE user_id = ?
ORDER BY updated_at DESC, id;

-- name: GetThumbnailTemplate :one
SELECT id, user_id, name, request, words, custom_words, created_at, updated_at
FROM thumbnail_templates
WHERE id = ? AND user_id = ?;

-- One statement per present field, run in one transaction, so an omitted field is never
-- named and no read-modify-write can restore a stale value.

-- name: UpdateThumbnailTemplateName :execrows
UPDATE thumbnail_templates SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?;

-- name: UpdateThumbnailTemplateRequest :execrows
UPDATE thumbnail_templates SET request = ?, updated_at = ? WHERE id = ? AND user_id = ?;

-- name: UpdateThumbnailTemplateWords :execrows
UPDATE thumbnail_templates SET words = ?, updated_at = ? WHERE id = ? AND user_id = ?;

-- name: UpdateThumbnailTemplateCustomWords :execrows
UPDATE thumbnail_templates SET custom_words = ?, updated_at = ? WHERE id = ? AND user_id = ?;

-- name: DeleteThumbnailTemplate :execrows
DELETE FROM thumbnail_templates WHERE id = ? AND user_id = ?;

-- name: ListThumbnailExamples :many
SELECT id, template_id, user_id, before_key, after_key, words, position, created_at
FROM thumbnail_examples
WHERE user_id = ?
ORDER BY template_id, position DESC, id;

-- name: ListThumbnailExamplesOf :many
SELECT id, template_id, user_id, before_key, after_key, words, position, created_at
FROM thumbnail_examples
WHERE template_id = ? AND user_id = ?
ORDER BY position DESC, id;

-- name: GetThumbnailExample :one
SELECT id, template_id, user_id, before_key, after_key, words, position, created_at
FROM thumbnail_examples
WHERE id = ? AND template_id = ? AND user_id = ?;

-- name: NextThumbnailExamplePosition :one
SELECT CAST(COALESCE(MAX(position), 0) + 1 AS INTEGER) FROM thumbnail_examples
WHERE template_id = ? AND user_id = ?;

-- name: InsertThumbnailExample :exec
INSERT INTO thumbnail_examples (id, template_id, user_id, before_key, after_key, words, position, created_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?);

-- name: DeleteThumbnailExample :execrows
DELETE FROM thumbnail_examples WHERE id = ? AND template_id = ? AND user_id = ?;

-- name: TouchThumbnailTemplate :execrows
UPDATE thumbnail_templates SET updated_at = ? WHERE id = ? AND user_id = ?;

-- The owner's own sample photos (THUMB-5). A pending row is a handshake not yet confirmed.

-- name: InsertThumbnailPhoto :exec
INSERT INTO thumbnail_photos (id, user_id, filename, object_key, content_type, status, put_expires_at, created_at)
VALUES (?, ?, ?, ?, ?, 'pending', ?, ?);

-- name: GetThumbnailPhoto :one
SELECT id, user_id, filename, object_key, content_type, bytes, width, height, status, put_expires_at, created_at, confirmed_at
FROM thumbnail_photos
WHERE id = ? AND user_id = ?;

-- Only a pending row changes, so a repeated confirm leaves the first measurement standing.

-- name: ConfirmThumbnailPhoto :execrows
UPDATE thumbnail_photos
SET status = 'ready', bytes = ?, width = ?, height = ?, confirmed_at = ?
WHERE id = ? AND user_id = ? AND status = 'pending';

-- The account keeps one ready photo (THUMB-15): confirming a new one removes the others and
-- answers their object keys so the service can delete the objects.

-- name: DeleteOtherReadyThumbnailPhotos :many
DELETE FROM thumbnail_photos
WHERE user_id = ? AND status = 'ready' AND id <> ?
RETURNING object_key;

-- The owner takes the kept photo away; its object key is answered so the service can delete
-- the object.

-- name: DeleteThumbnailPhoto :many
DELETE FROM thumbnail_photos
WHERE id = ? AND user_id = ?
RETURNING object_key;

-- name: ListReadyThumbnailPhotos :many
SELECT id, user_id, filename, object_key, content_type, bytes, width, height, status, put_expires_at, created_at, confirmed_at
FROM thumbnail_photos
WHERE user_id = ? AND status = 'ready'
ORDER BY created_at DESC, id DESC;

-- The confirmed cover image of a post. One row per post; a second set replaces the first.

-- name: GetPostThumbnail :one
SELECT post_slug, user_id, image_key, template_id, words, confirmed_at
FROM post_thumbnails
WHERE post_slug = ? AND user_id = ?;

-- name: UpsertPostThumbnail :exec
INSERT INTO post_thumbnails (post_slug, user_id, image_key, template_id, words, confirmed_at)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT (post_slug) DO UPDATE SET
    image_key = excluded.image_key,
    template_id = excluded.template_id,
    words = excluded.words,
    confirmed_at = excluded.confirmed_at;

-- name: DeletePostThumbnail :execrows
DELETE FROM post_thumbnails WHERE post_slug = ? AND user_id = ?;

-- name: PostThumbnailKeyHeld :one
SELECT EXISTS (SELECT 1 FROM post_thumbnails WHERE user_id = ? AND image_key = ?);
