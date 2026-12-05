INSERT INTO mf_permissions (permission) VALUES ('commercial_cut.use'), ('constructor.excel.export');

-- Existing customers had commercial cutting through their own-order grant.
INSERT INTO mf_permission_grants (grant_id, user_id, permission, scope_type, granted_by)
SELECT gen_random_uuid(), legacy.user_id, 'commercial_cut.use', 'own', legacy.granted_by
FROM (
    SELECT DISTINCT ON (g.user_id) g.user_id, g.granted_by
    FROM mf_permission_grants g JOIN mf_user_roles r ON r.user_id=g.user_id AND r.role='client'
    WHERE g.permission='orders.draft.write' AND g.scope_type='own' AND g.revoked_at IS NULL
      AND (g.expires_at IS NULL OR g.expires_at > now())
    ORDER BY g.user_id, g.created_at
) legacy;

UPDATE mf_permission_grants SET revoked_at=now()
WHERE permission='constructor.bazis.export' AND revoked_at IS NULL;
