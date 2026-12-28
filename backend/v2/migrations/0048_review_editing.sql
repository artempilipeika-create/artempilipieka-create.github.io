-- Transient, assignment-scoped presence. No change to staff permissions.
ALTER TABLE mf_constructor_review_activity ADD COLUMN editing boolean NOT NULL DEFAULT false;
