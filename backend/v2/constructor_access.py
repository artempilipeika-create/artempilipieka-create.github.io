"""Personal design workspace. Manager order assignments stay scoped to their orders."""
from .rbac import allowed
from .security import error

DESIGN = 'constructor.use'
EXCEL_EXPORT = 'constructor.excel.export'
COMMERCIAL_CUT = 'commercial_cut.use'
ASSEMBLY_PDF = 'constructor.assembly.pdf'
B3D_DOWNLOAD = 'constructor.b3d.download'


def customer_grants(conn, user_id):
    rows = conn.execute('''SELECT permission FROM mf_permission_grants
        WHERE user_id=%s AND permission IN (%s,%s,%s,%s,%s) AND scope_type='own'
        AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>statement_timestamp())''',
        (user_id, DESIGN, EXCEL_EXPORT, COMMERCIAL_CUT, ASSEMBLY_PDF, B3D_DOWNLOAD))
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
    return user['roles'] == {'admin'} and can_design(conn, user)


def can_download_b3d(conn, user):
    """Private downloads require their own grant, even for a manager or another admin."""
    if user.get('account_status') != 'active' or user['roles'] not in ({'client'}, {'manager'}, {'admin'}):
        return False
    own = customer_grants(conn, user['user_id'])
    if B3D_DOWNLOAD not in own:
        return False
    if user['roles'] == {'client'}:
        return bool(user['email_verified_at']) and DESIGN in own
    return can_design(conn, user)


def can_export_excel(conn, user):
    if user['roles'] == {'client'}:
        return (can_design(conn, user) and EXCEL_EXPORT in customer_grants(conn, user['user_id']))
    return can_export(conn, user)


def can_export_assembly(conn, user):
    if user['roles'] == {'client'}:
        return can_design(conn, user) and ASSEMBLY_PDF in customer_grants(conn, user['user_id'])
    return can_export(conn, user)


def require_commercial_cut(conn, user):
    if 'client' in user['roles'] and not can_commercial_cut(conn, user):
        error(403, 'COMMERCIAL_CUT_ACCESS_REQUIRED')


def can_commercial_cut(conn, user):
    if 'client' not in user['roles']:
        return allowed(conn, user['user_id'], 'orders.draft.write')
    return (user['roles'] == {'client'} and user['account_status'] == 'active' and bool(user['email_verified_at'])
            and COMMERCIAL_CUT in customer_grants(conn, user['user_id']))


def require_design(conn,user):
    if not can_design(conn,user):
        error(403,'CONSTRUCTOR_ACCESS_REQUIRED' if user['roles']=={'client'} else 'PERMISSION_DENIED')
