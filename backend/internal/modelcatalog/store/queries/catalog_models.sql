-- ASCII only: sqlc slices these statements by byte offset but counts in runes, so a
-- multi-byte character anywhere above rotates every generated query text.
--
-- The curated model catalog. The table is global, not per-account: what an installation
-- offers is an operator decision.
--
-- Two groups of columns with different owners. The curation values (the
-- catalog_model_purposes rows and their reasoning_effort) are only ever written by an
-- operator edit. The snapshot
-- columns (label, flags, context, pricing) and the availability columns (listed,
-- last_seen_at) are only ever written from a successful upstream read. updated_at tracks
-- the first group alone, so a refresh does not make every row look freshly curated.
--
-- reasoning_efforts is a JSON array in one column rather than a child table (MODEL-18). It
-- is read whole, written whole, never joined and never queried by element; and the source's
-- descending order is meaningful, which a set of rows would not preserve without an index
-- column. JSON rather than a delimiter because the column's whole claim is that it holds
-- what the source published verbatim. An empty string is UNKNOWN, not "supports nothing" -
-- the same rule an unpublished price already follows.

-- name: ListCatalogModels :many
SELECT model_id, provider_slug, label, vision, structured_output, image_output, video_output,
       video_input, reasons, reasoning_efforts, reasoning_default_effort, reasoning_mandatory,
       reasoning_native_effort, reasoning_max_tokens,
       context_tokens, input_usd_per_million, output_usd_per_million,
       image_output_usd_per_million, image_input_usd, chat_endpoint, images_endpoint, image_reference_max,
       pricing_checked_at,
       listed, last_seen_at, created_at, updated_at
FROM catalog_models
ORDER BY provider_slug, model_id;

-- name: GetCatalogModel :one
SELECT model_id, provider_slug, label, vision, structured_output, image_output, video_output,
       video_input, reasons, reasoning_efforts, reasoning_default_effort, reasoning_mandatory,
       reasoning_native_effort, reasoning_max_tokens,
       context_tokens, input_usd_per_million, output_usd_per_million,
       image_output_usd_per_million, image_input_usd, chat_endpoint, images_endpoint, image_reference_max,
       pricing_checked_at,
       listed, last_seen_at, created_at, updated_at
FROM catalog_models
WHERE model_id = ?;

-- name: ListCatalogModelPurposes :many
SELECT model_id, purpose, reasoning_effort, level
FROM catalog_model_purposes
ORDER BY model_id, purpose;

-- name: GetCatalogModelPurposes :many
SELECT purpose, reasoning_effort, level
FROM catalog_model_purposes
WHERE model_id = ?
ORDER BY purpose;

-- name: UpsertCatalogModel :exec
INSERT INTO catalog_models (
    model_id, provider_slug, label, vision, structured_output, image_output, video_output,
    video_input, reasons, reasoning_efforts, reasoning_default_effort, reasoning_mandatory,
    reasoning_native_effort, reasoning_max_tokens,
    context_tokens, input_usd_per_million, output_usd_per_million,
    image_output_usd_per_million, image_input_usd, chat_endpoint, images_endpoint, image_reference_max,
    pricing_checked_at,
    listed, last_seen_at, created_at, updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(model_id) DO UPDATE SET
    provider_slug = excluded.provider_slug,
    label = excluded.label,
    vision = excluded.vision,
    structured_output = excluded.structured_output,
    image_output = excluded.image_output,
    video_output = excluded.video_output,
    video_input = excluded.video_input,
    reasons = excluded.reasons,
    reasoning_efforts = excluded.reasoning_efforts,
    reasoning_default_effort = excluded.reasoning_default_effort,
    reasoning_mandatory = excluded.reasoning_mandatory,
    reasoning_native_effort = excluded.reasoning_native_effort,
    reasoning_max_tokens = excluded.reasoning_max_tokens,
    context_tokens = excluded.context_tokens,
    input_usd_per_million = excluded.input_usd_per_million,
    output_usd_per_million = excluded.output_usd_per_million,
    image_output_usd_per_million = excluded.image_output_usd_per_million,
    image_input_usd = excluded.image_input_usd,
    chat_endpoint = excluded.chat_endpoint,
    images_endpoint = excluded.images_endpoint,
    image_reference_max = excluded.image_reference_max,
    pricing_checked_at = excluded.pricing_checked_at,
    listed = excluded.listed,
    last_seen_at = excluded.last_seen_at,
    updated_at = excluded.updated_at;
-- created_at is absent from the DO UPDATE list on purpose: the row keeps the moment it
-- entered the catalog, so only the insert may set it.

-- The effort is a property of the REGISTRATION, so it is written on the join row and only
-- for a purpose the model actually serves: the WHERE matching zero rows IS the refusal.
-- name: UpdateCatalogModelPurposeReasoning :execrows
UPDATE catalog_model_purposes
SET reasoning_effort = ?
WHERE model_id = ? AND purpose = ?;

-- The level is a property of the REGISTRATION too (MODEL-57), so it is written the same
-- way and refused the same way: the WHERE matching zero rows IS the refusal. NULL clears.
-- Separate from the reasoning statement because the document sync writes only this half.
-- name: UpdateCatalogModelPurposeLevel :execrows
UPDATE catalog_model_purposes
SET level = ?
WHERE model_id = ? AND purpose = ?;

-- A deregistration is a curation edit, so it stamps updated_at without touching the
-- curation values themselves.
-- name: TouchCatalogModelCuration :exec
UPDATE catalog_models
SET updated_at = ?
WHERE model_id = ?;

-- Registration is idempotent per (model, purpose): re-checking an already-checked box is
-- not an error, and the join row keeps its own created_at.
-- name: AddCatalogModelPurpose :exec
INSERT OR IGNORE INTO catalog_model_purposes (model_id, purpose, created_at)
VALUES (?, ?, ?);

-- name: RemoveCatalogModelPurpose :exec
DELETE FROM catalog_model_purposes
WHERE model_id = ? AND purpose = ?;

-- Availability, step 1: assume nothing is offered any more. Step 2 puts back everything the
-- provider actually listed, in the same transaction, so no reader sees the gap. updated_at
-- is untouched here: an availability sweep is not a curation edit.
-- name: UnlistAllCatalogModels :exec
UPDATE catalog_models SET listed = 0;

-- Availability, step 3 (MODEL-20): a model the source stopped offering loses every
-- registration in the same transaction. Losing a registration IS a curation change, so the
-- rows that had one are stamped first; the row itself survives (the effort lives on the
-- registration and goes with it) so the model comes back as an unregistered candidate when
-- the source offers it again.
-- name: TouchUnlistedRegisteredCatalogModels :exec
UPDATE catalog_models SET updated_at = ?
WHERE listed = 0
  AND EXISTS (SELECT 1 FROM catalog_model_purposes p WHERE p.model_id = catalog_models.model_id);

-- name: DeregisterUnlistedCatalogModels :exec
DELETE FROM catalog_model_purposes
WHERE model_id IN (SELECT model_id FROM catalog_models WHERE listed = 0);

-- name: MarkCatalogModelSeen :exec
UPDATE catalog_models
SET provider_slug = ?, label = ?, vision = ?, structured_output = ?,
    image_output = ?, video_output = ?, video_input = ?,
    reasons = ?, reasoning_efforts = ?, reasoning_default_effort = ?,
    reasoning_mandatory = ?, reasoning_native_effort = ?, reasoning_max_tokens = ?,
    context_tokens = ?, input_usd_per_million = ?, output_usd_per_million = ?,
    image_output_usd_per_million = ?, image_input_usd = ?,
    chat_endpoint = ?, images_endpoint = ?,
    pricing_checked_at = ?, listed = 1, last_seen_at = ?
WHERE model_id = ?;

-- The input-image limit (MODEL-102) is written apart from the snapshot above, and only by a
-- refresh that read the images model list, so a failed read of it keeps every stored limit.
-- name: SetCatalogModelImageReferenceMax :exec
UPDATE catalog_models SET image_reference_max = ? WHERE model_id = ?;

-- Which two models each estimator combo is priced with (QUOTA-39). One row per combo, so an
-- assignment replaces the previous one rather than accumulating.
-- Keep every comment in this file ASCII: sqlc slices the emitted query text by byte offset.
-- name: ListEstimatorCombos :many
SELECT combo, observe_model_id, write_model_id
FROM estimator_combos
ORDER BY combo;

-- name: AssignEstimatorCombo :exec
INSERT INTO estimator_combos (combo, observe_model_id, write_model_id, updated_at)
VALUES (?, ?, ?, ?)
ON CONFLICT(combo) DO UPDATE SET
    observe_model_id = excluded.observe_model_id,
    write_model_id = excluded.write_model_id,
    updated_at = excluded.updated_at;
