"""Personal design workspace. Manager order assignments stay scoped to their orders."""
from .rbac import allowed
from .security import error

DESIGN = 'constructor.use'
BAZIS_EXPORT = 'constructor.bazis.export'


def customer_grants(conn, user_id):
    rows = conn.execute('''SELECT permission FROM mf_permission_grants
        WHERE user_id=%s AND permission IN (%s,%s) AND scope_type='own'
        AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>now())''',
        (user_id, DESIGN, BAZIS_EXPORT))
    return {row['permission'] for row in rows}


def manager_grant(conn,user,permission):
    if user['roles']!={'manager'} or user['account_status']!='active':
        return False
    return bool(conn.execute('''SELECT 1 FROM mf_permission_grants WHERE user_id=%s AND permission=%s
        AND scope_type IN ('own','assigned') AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>now())
        LIMIT 1''',(user['user_id'],permission)).fetchone())


def can_design(conn,user):
    if 'client' in user['roles']:
        return (user['roles'] == {'client'} and user['account_status'] == 'active' and bool(user['email_verified_at'])
                and DESIGN in customer_grants(conn, user['user_id']))
    return allowed(conn,user['user_id'],'orders.draft.write') or manager_grant(conn,user,'orders.draft.write')


def can_export(conn, user):
    if 'client' in user['roles']:
        return (user['roles'] == {'client'} and user['account_status'] == 'active' and bool(user['email_verified_at'])
                and {DESIGN, BAZIS_EXPORT} <= customer_grants(conn, user['user_id']))
    return user['roles'] in ({'admin'}, {'manager'}) and can_design(conn, user)


def require_design(conn,user):
    if not can_design(conn,user):
        error(403,'PERMISSION_DENIED')
