CREATE TABLE mf_3d_sales_workspace (
    project_id uuid PRIMARY KEY REFERENCES mf_3d_projects(project_id),
    revision integer NOT NULL CHECK (revision >= 1),
    document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT now()
);
