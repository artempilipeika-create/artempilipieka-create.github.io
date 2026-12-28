-- Definitions only. A task still requires a file assigned by its owner.
INSERT INTO mf_roles(role) VALUES ('surveyor'), ('fabricator'), ('assembler'), ('installer')
ON CONFLICT(role) DO NOTHING;
