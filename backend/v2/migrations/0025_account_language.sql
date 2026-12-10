ALTER TABLE mf_users ADD COLUMN language text NOT NULL DEFAULT 'ru'
    CHECK (language IN ('ru', 'lt', 'en', 'pl'));
