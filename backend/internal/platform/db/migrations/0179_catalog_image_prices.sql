-- +goose Up
-- MODEL-19: beside the input/output pair every catalog model keeps two image prices. They never
-- replace the pair, which keeps feeding text-stage estimates.
--   image_output_usd_per_million: USD per million OUTPUT image tokens (source `image_output`)
--   image_input_usd:              USD per INPUT image (source `image`)
-- Empty until the next successful refresh writes them (MODEL-20); no backfill.
ALTER TABLE catalog_models ADD COLUMN image_output_usd_per_million TEXT;
ALTER TABLE catalog_models ADD COLUMN image_input_usd TEXT;

-- +goose Down
ALTER TABLE catalog_models DROP COLUMN image_input_usd;
ALTER TABLE catalog_models DROP COLUMN image_output_usd_per_million;
