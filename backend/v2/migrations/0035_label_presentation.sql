-- A separate revocable viewing link. Creating it never publishes workshop QRs.
ALTER TABLE mf_label_releases
    ADD COLUMN review_key text UNIQUE CHECK (review_key ~ '^[A-Za-z0-9_-]{32}$'),
    ADD COLUMN view_extras jsonb;
