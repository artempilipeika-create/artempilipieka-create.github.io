-- Existing offers, public tokens, prices and PDFs are immutable. Extend the allowed
-- label without recoding earlier offers. Both constraint changes run atomically.
ALTER TABLE mf_3d_sales_quotes
  ADD CONSTRAINT mf_sales_offer_slots CHECK (variant IN ('A','B','C')) NOT VALID;
ALTER TABLE mf_3d_sales_quotes VALIDATE CONSTRAINT mf_sales_offer_slots;
ALTER TABLE mf_3d_sales_quotes DROP CONSTRAINT mf_3d_sales_quotes_variant_check;

-- Named releases are independent of this append-only history of server saves.
CREATE TABLE mf_project_timeline (
  project_id uuid NOT NULL REFERENCES mf_3d_projects(project_id) ON DELETE CASCADE,
  project_version integer NOT NULL CHECK (project_version > 0),
  version_id uuid NOT NULL UNIQUE,
  name text NOT NULL,
  actor_id uuid REFERENCES mf_users(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL,
  note text NOT NULL,
  complete boolean NOT NULL,
  changes jsonb NOT NULL,
  PRIMARY KEY (project_id, project_version)
);
