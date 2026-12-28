from tests.stage03.test_api import settings, api, admin_user, login
from tests.test_constructor_orders import create_client

ROOT = '/api/v2/constructor-presets/favourites'


def test_presets_sync_keeps_devices_and_accounts_separate(settings,api,admin_user):
    uid, user = create_client(settings,admin_user['user_id'])
    other_id, other = create_client(settings,admin_user['user_id'])
    denied_id, denied = create_client(settings,admin_user['user_id'],constructor=False)

    def sync(account, add=(), remove=()):
        return api.post(ROOT,json={'account':str(account),'add':list(add),'remove':list(remove)})

    login(api,user)
    profile = {'group':'profile','code':'77','label':'Профиль'}
    material = {'group':'material','code':'77','label':'Плита'}
    assert sync(uid,[profile]).json()['items']==[profile]
    assert sync(uid,[material]).json()['items']==[material,profile]
    assert sync(uid,[material,material]).status_code==422
    assert sync(uid,remove=[{'group':'profile','code':'77'}]).json()['items']==[material]
    assert sync(uid).json()['items']==[material]
    assert sync(uid,[dict(material,group='other-client')]).status_code==422
    login(api,other)
    assert sync(uid).status_code==409
    assert sync(other_id).json()['items']==[]
    login(api,denied)
    assert sync(denied_id).status_code==403
