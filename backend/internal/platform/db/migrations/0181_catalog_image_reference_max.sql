-- +goose Up
-- MODEL-102: the most input images an images-endpoint call accepts, read from the images model
-- list by the catalog refresh. 0 is the unknown limit (a published maximum is at least 1), so
-- existing rows start unknown and a call sends the photo alone until a refresh reads the list.
ALTER TABLE catalog_models ADD COLUMN image_reference_max INTEGER NOT NULL DEFAULT 0 CHECK (image_reference_max >= 0);

-- +goose Down
ALTER TABLE catalog_models DROP COLUMN image_reference_max;
