-- +goose Up
-- MODEL-18: which endpoints serve each model. chat_endpoint = chat completions, images_endpoint =
-- the images endpoint. The defaults equal "no endpoints published = chat-only", the call every model
-- took before the source published its endpoints, so existing rows keep today's chat call until the
-- next successful refresh (MODEL-20) rewrites them.
ALTER TABLE catalog_models ADD COLUMN chat_endpoint INTEGER NOT NULL DEFAULT 1 CHECK (chat_endpoint IN (0,1));
ALTER TABLE catalog_models ADD COLUMN images_endpoint INTEGER NOT NULL DEFAULT 0 CHECK (images_endpoint IN (0,1));

-- +goose Down
ALTER TABLE catalog_models DROP COLUMN images_endpoint;
ALTER TABLE catalog_models DROP COLUMN chat_endpoint;
