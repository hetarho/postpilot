-- ASCII only: sqlc slices these statements by byte offset but counts in runes, so a
-- multi-byte character anywhere above rotates every generated query text.
--
-- Market listings are read by every account (MARKET-1); writes name the sharer. A read
-- returns the sharer's handle number and never a column of users (MARKET-10).

-- name: GetMarketHandle :one
SELECT handle_number FROM market_handles WHERE user_id = ?;

-- name: InsertMarketHandle :one
INSERT INTO market_handles (user_id, handle_number)
SELECT ?, CAST(COALESCE(MAX(handle_number), 0) + 1 AS INTEGER) FROM market_handles
RETURNING handle_number;

-- name: InsertMarketListing :exec
INSERT INTO market_listings (id, user_id, kind, name, category, body, title_area, request, words, custom_words, created_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);

-- name: InsertMarketListingExample :exec
INSERT INTO market_listing_examples (listing_id, position, before_key, after_key, words)
VALUES (?, ?, ?, ?, ?);

-- name: ListMarketListings :many
SELECT l.id, l.kind, l.name, l.category, l.body, l.title_area, l.request, l.words, l.custom_words,
       l.import_count, l.created_at, h.handle_number
FROM market_listings l
JOIN market_handles h ON h.user_id = l.user_id
WHERE (sqlc.arg(kind) = '' OR l.kind = sqlc.arg(kind))
  AND (sqlc.arg(category) = '' OR l.category = sqlc.arg(category))
  AND instr(l.name, sqlc.arg(query)) > 0
ORDER BY l.created_at DESC, l.id DESC;

-- name: GetMarketListing :one
SELECT l.id, l.kind, l.name, l.category, l.body, l.title_area, l.request, l.words, l.custom_words,
       l.import_count, l.created_at, h.handle_number
FROM market_listings l
JOIN market_handles h ON h.user_id = l.user_id
WHERE l.id = ?;

-- The examples of exactly the listings ListMarketListings returns for the same filter, so a
-- list is two reads however many listings it holds.
-- name: ListMarketListingExamples :many
SELECT e.listing_id, e.position, e.before_key, e.after_key, e.words
FROM market_listing_examples e
JOIN market_listings l ON l.id = e.listing_id
WHERE (sqlc.arg(kind) = '' OR l.kind = sqlc.arg(kind))
  AND (sqlc.arg(category) = '' OR l.category = sqlc.arg(category))
  AND instr(l.name, sqlc.arg(query)) > 0
ORDER BY e.listing_id, e.position;

-- name: ListMarketListingExamplesOf :many
SELECT listing_id, position, before_key, after_key, words
FROM market_listing_examples
WHERE listing_id = ?
ORDER BY position;
